use crate::config::browser_extension::{
    BrowserExtensionChainMode, BrowserExtensionProtocol, BrowserExtensionSettings,
};
use anyhow::{Context as _, Result, anyhow, bail};
use base64::Engine as _;
use clash_verge_logging::{Type, logging};
use std::{
    net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr},
    sync::{Arc, OnceLock},
};
use tokio::{
    io::{AsyncReadExt as _, AsyncWriteExt as _},
    net::{TcpListener, TcpStream},
    sync::{Mutex, oneshot},
    task::JoinHandle,
};

#[derive(Clone, Debug, PartialEq, Eq)]
struct DaemonConfig {
    bind_host: String,
    port: u16,
    protocol: BrowserExtensionProtocol,
    username: Option<String>,
    password: Option<String>,
    chain_mode: BrowserExtensionChainMode,
    upstream_listener_port: u16,
}

impl DaemonConfig {
    fn from_settings(settings: &BrowserExtensionSettings) -> Self {
        let bind_host = settings.server.trim();
        let bind_host = if bind_host.eq_ignore_ascii_case("localhost") || bind_host.is_empty() {
            "127.0.0.1".to_owned()
        } else {
            bind_host.to_owned()
        };
        Self {
            bind_host,
            port: settings.port,
            protocol: settings.protocol,
            username: settings
                .username
                .as_deref()
                .map(str::trim)
                .filter(|v| !v.is_empty())
                .map(ToOwned::to_owned),
            password: settings
                .password
                .as_deref()
                .filter(|v| !v.is_empty())
                .map(ToOwned::to_owned),
            chain_mode: settings.effective_chain_mode(),
            upstream_listener_port: settings.effective_upstream_port(),
        }
    }

    fn requires_auth(&self) -> bool {
        self.username.is_some() || self.password.is_some()
    }

    fn matches_credentials(&self, user: &str, pass: &str) -> bool {
        let expected_user = self.username.as_deref().unwrap_or("");
        let expected_pass = self.password.as_deref().unwrap_or("");
        user == expected_user && pass == expected_pass
    }
}

struct RunningDaemon {
    config: DaemonConfig,
    shutdown: oneshot::Sender<()>,
    task: JoinHandle<()>,
}

#[derive(Default)]
pub struct BrowserExtensionDaemon {
    state: Mutex<Option<RunningDaemon>>,
}

static INSTANCE: OnceLock<BrowserExtensionDaemon> = OnceLock::new();

impl BrowserExtensionDaemon {
    pub fn global() -> &'static Self {
        INSTANCE.get_or_init(Self::default)
    }

    pub async fn reconcile(&self, settings: Option<&BrowserExtensionSettings>) -> Result<()> {
        let Some(settings) = settings.filter(|s| s.enabled && s.daemon_enabled) else {
            self.stop().await;
            return Ok(());
        };
        settings.validate()?;
        let next_config = DaemonConfig::from_settings(settings);

        let mut guard = self.state.lock().await;
        if let Some(current) = guard.as_ref()
            && current.config == next_config
            && !current.task.is_finished()
        {
            return Ok(());
        }

        if let Some(previous) = guard.take() {
            let _ = previous.shutdown.send(());
            let _ = previous.task.await;
        }

        let listener = bind_daemon_listener(&next_config.bind_host, next_config.port).await?;
        let local_addr = listener.local_addr()?;
        logging!(
            info,
            Type::Network,
            "Browser extension bridge daemon listening on {} ({:?})",
            local_addr,
            next_config.chain_mode
        );

        let config = Arc::new(next_config.clone());
        let (shutdown_tx, mut shutdown_rx) = oneshot::channel::<()>();
        let task = tokio::spawn(async move {
            loop {
                tokio::select! {
                    _ = &mut shutdown_rx => break,
                    accepted = listener.accept() => {
                        match accepted {
                            Ok((stream, _peer)) => {
                                let conn_cfg = Arc::clone(&config);
                                tokio::spawn(async move {
                                    if let Err(err) = handle_client(stream, conn_cfg).await {
                                        logging!(debug, Type::Network, "Browser extension bridge connection ended: {err:#}");
                                    }
                                });
                            }
                            Err(err) => {
                                logging!(warn, Type::Network, "Browser extension bridge accept error: {err:#}");
                                break;
                            }
                        }
                    }
                }
            }
        });

        *guard = Some(RunningDaemon {
            config: next_config,
            shutdown: shutdown_tx,
            task,
        });
        Ok(())
    }

    pub async fn stop(&self) {
        let running = self.state.lock().await.take();
        if let Some(running) = running {
            let _ = running.shutdown.send(());
            let _ = running.task.await;
            logging!(info, Type::Network, "Browser extension bridge daemon stopped");
        }
    }
}

async fn bind_daemon_listener(host: &str, port: u16) -> Result<TcpListener> {
    if let Ok(ip) = host.parse::<IpAddr>() {
        return TcpListener::bind(SocketAddr::new(ip, port))
            .await
            .with_context(|| format!("failed to bind browser extension daemon at {host}:{port}"));
    }
    TcpListener::bind((host, port))
        .await
        .with_context(|| format!("failed to bind browser extension daemon at {host}:{port}"))
}

#[derive(Clone, Debug, PartialEq, Eq)]
enum TargetAddress {
    V4(Ipv4Addr),
    Domain(String),
    V6(Ipv6Addr),
}

impl TargetAddress {
    fn to_connect_host(&self) -> String {
        match self {
            Self::V4(ip) => ip.to_string(),
            Self::Domain(domain) => domain.clone(),
            Self::V6(ip) => ip.to_string(),
        }
    }
}

async fn handle_client(mut client: TcpStream, config: Arc<DaemonConfig>) -> Result<()> {
    let mut first = [0u8; 1];
    client.read_exact(&mut first).await?;
    if first[0] == 0x05 {
        handle_socks5_client(&mut client, &config).await
    } else {
        handle_http_connect_client(&mut client, first[0], &config).await
    }
}

async fn handle_socks5_client(client: &mut TcpStream, config: &DaemonConfig) -> Result<()> {
    let mut nmethods_buf = [0u8; 1];
    client.read_exact(&mut nmethods_buf).await?;
    let mut methods = vec![0u8; nmethods_buf[0] as usize];
    client.read_exact(&mut methods).await?;

    if config.requires_auth() {
        if !methods.contains(&0x02) {
            let _ = client.write_all(&[0x05, 0xff]).await;
            bail!("SOCKS5 client omitted username/password auth method");
        }
        client.write_all(&[0x05, 0x02]).await?;

        let mut auth_head = [0u8; 2];
        client.read_exact(&mut auth_head).await?;
        let mut user_buf = vec![0u8; auth_head[1] as usize];
        client.read_exact(&mut user_buf).await?;
        let mut plen_buf = [0u8; 1];
        client.read_exact(&mut plen_buf).await?;
        let mut pass_buf = vec![0u8; plen_buf[0] as usize];
        client.read_exact(&mut pass_buf).await?;

        let user = std::str::from_utf8(&user_buf).unwrap_or("");
        let pass = std::str::from_utf8(&pass_buf).unwrap_or("");
        if !config.matches_credentials(user, pass) {
            let _ = client.write_all(&[0x01, 0x01]).await;
            bail!("SOCKS5 authentication failed");
        }
        client.write_all(&[0x01, 0x00]).await?;
    } else {
        if !methods.contains(&0x00) {
            let _ = client.write_all(&[0x05, 0xff]).await;
            bail!("SOCKS5 client rejected no-auth method");
        }
        client.write_all(&[0x05, 0x00]).await?;
    }

    let mut req_head = [0u8; 4];
    client.read_exact(&mut req_head).await?;
    if req_head[0] != 0x05 || req_head[1] != 0x01 {
        let _ = client
            .write_all(&[0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
            .await;
        bail!("Unsupported SOCKS5 command {}", req_head[1]);
    }

    let target = match req_head[3] {
        0x01 => {
            let mut octets = [0u8; 4];
            client.read_exact(&mut octets).await?;
            TargetAddress::V4(Ipv4Addr::from(octets))
        }
        0x03 => {
            let mut len = [0u8; 1];
            client.read_exact(&mut len).await?;
            let mut domain = vec![0u8; len[0] as usize];
            client.read_exact(&mut domain).await?;
            TargetAddress::Domain(String::from_utf8(domain).context("invalid UTF-8 domain in SOCKS5")?)
        }
        0x04 => {
            let mut octets = [0u8; 16];
            client.read_exact(&mut octets).await?;
            TargetAddress::V6(Ipv6Addr::from(octets))
        }
        other => {
            let _ = client
                .write_all(&[0x05, 0x08, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await;
            bail!("Unsupported SOCKS5 address type {other}");
        }
    };
    let mut port_buf = [0u8; 2];
    client.read_exact(&mut port_buf).await?;
    let port = u16::from_be_bytes(port_buf);

    let mut upstream = match dial_upstream(config, &target, port).await {
        Ok(stream) => stream,
        Err(err) => {
            let _ = client
                .write_all(&[0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await;
            return Err(err);
        }
    };

    client
        .write_all(&[0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
        .await?;
    let _ = tokio::io::copy_bidirectional(client, &mut upstream).await;
    Ok(())
}

async fn handle_http_connect_client(client: &mut TcpStream, first_byte: u8, config: &DaemonConfig) -> Result<()> {
    let mut header_bytes = vec![first_byte];
    let mut chunk = [0u8; 1024];
    loop {
        if let Some(pos) = header_bytes.windows(4).position(|w| w == b"\r\n\r\n") {
            let _extra_len = header_bytes.len() - (pos + 4);
            break;
        }
        if header_bytes.len() > 16 * 1024 {
            bail!("HTTP CONNECT request header too large");
        }
        let read = client.read(&mut chunk).await?;
        if read == 0 {
            bail!("Unexpected EOF while reading HTTP CONNECT request");
        }
        header_bytes.extend_from_slice(&chunk[..read]);
    }

    let header_str = String::from_utf8_lossy(&header_bytes);
    let mut lines = header_str.split("\r\n");
    let request_line = lines.next().unwrap_or("");
    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let authority = parts.next().unwrap_or("");
    if !method.eq_ignore_ascii_case("CONNECT") || authority.is_empty() {
        let _ = client
            .write_all(b"HTTP/1.1 405 Method Not Allowed\r\nConnection: close\r\n\r\n")
            .await;
        bail!("Unsupported HTTP proxy method {method}");
    }

    if config.requires_auth() {
        let authorized = lines.any(|line| {
            let Some((key, value)) = line.split_once(':') else {
                return false;
            };
            if !key.trim().eq_ignore_ascii_case("proxy-authorization") {
                return false;
            }
            let Some(encoded) = value.trim().strip_prefix("Basic ") else {
                return false;
            };
            let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(encoded.trim()) else {
                return false;
            };
            let Ok(creds) = std::str::from_utf8(&decoded) else {
                return false;
            };
            let Some((user, pass)) = creds.split_once(':') else {
                return false;
            };
            config.matches_credentials(user, pass)
        });
        if !authorized {
            let _ = client
                .write_all(b"HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm=\"CVR\"\r\nConnection: close\r\n\r\n")
                .await;
            bail!("HTTP CONNECT authentication failed");
        }
    }

    let (host, port) = parse_authority(authority)?;
    let target = if let Ok(ip) = host.parse::<Ipv4Addr>() {
        TargetAddress::V4(ip)
    } else if let Ok(ip) = host.parse::<Ipv6Addr>() {
        TargetAddress::V6(ip)
    } else {
        TargetAddress::Domain(host)
    };

    let mut upstream = match dial_upstream(config, &target, port).await {
        Ok(stream) => stream,
        Err(err) => {
            let _ = client
                .write_all(b"HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n")
                .await;
            return Err(err);
        }
    };

    client
        .write_all(b"HTTP/1.1 200 Connection Established\r\n\r\n")
        .await?;
    let _ = tokio::io::copy_bidirectional(client, &mut upstream).await;
    Ok(())
}

fn parse_authority(authority: &str) -> Result<(String, u16)> {
    if let Some(rest) = authority.strip_prefix('[') {
        let (host, port_part) = rest
            .split_once("]:")
            .ok_or_else(|| anyhow!("Invalid IPv6 CONNECT authority: {authority}"))?;
        let port = port_part.parse::<u16>()?;
        return Ok((host.to_owned(), port));
    }
    let (host, port_part) = authority
        .rsplit_once(':')
        .ok_or_else(|| anyhow!("Missing port in CONNECT authority: {authority}"))?;
    Ok((host.to_owned(), port_part.parse::<u16>()?))
}

async fn dial_upstream(config: &DaemonConfig, target: &TargetAddress, port: u16) -> Result<TcpStream> {
    match config.chain_mode {
        BrowserExtensionChainMode::Entry => {
            let host = target.to_connect_host();
            TcpStream::connect((host.as_str(), port))
                .await
                .with_context(|| format!("failed to dial {host}:{port} directly in entry mode"))
        }
        BrowserExtensionChainMode::DualListener => {
            let upstream_addr = SocketAddr::new(IpAddr::V4(Ipv4Addr::LOCALHOST), config.upstream_listener_port);
            let mut stream = TcpStream::connect(upstream_addr)
                .await
                .with_context(|| format!("failed to reach Mihomo upstream listener at {upstream_addr}"))?;
            socks5_client_handshake(&mut stream, target, port).await?;
            Ok(stream)
        }
    }
}

async fn socks5_client_handshake(stream: &mut TcpStream, target: &TargetAddress, port: u16) -> Result<()> {
    stream.write_all(&[0x05, 0x01, 0x00]).await?;
    let mut method_reply = [0u8; 2];
    stream.read_exact(&mut method_reply).await?;
    if method_reply != [0x05, 0x00] {
        bail!("Upstream SOCKS5 listener rejected no-auth greeting");
    }

    let mut req = Vec::with_capacity(64);
    req.extend_from_slice(&[0x05, 0x01, 0x00]);
    match target {
        TargetAddress::V4(ip) => {
            req.push(0x01);
            req.extend_from_slice(&ip.octets());
        }
        TargetAddress::Domain(domain) => {
            let bytes = domain.as_bytes();
            if bytes.len() > 255 {
                bail!("Domain length exceeds SOCKS5 limit");
            }
            req.push(0x03);
            req.push(bytes.len() as u8);
            req.extend_from_slice(bytes);
        }
        TargetAddress::V6(ip) => {
            req.push(0x04);
            req.extend_from_slice(&ip.octets());
        }
    }
    req.extend_from_slice(&port.to_be_bytes());
    stream.write_all(&req).await?;

    let mut resp_head = [0u8; 4];
    stream.read_exact(&mut resp_head).await?;
    if resp_head[0] != 0x05 || resp_head[1] != 0x00 {
        bail!("Upstream SOCKS5 listener failed connect with code {}", resp_head[1]);
    }
    match resp_head[3] {
        0x01 => {
            let mut rest = [0u8; 6];
            stream.read_exact(&mut rest).await?;
        }
        0x03 => {
            let mut len = [0u8; 1];
            stream.read_exact(&mut len).await?;
            let mut rest = vec![0u8; len[0] as usize + 2];
            stream.read_exact(&mut rest).await?;
        }
        0x04 => {
            let mut rest = [0u8; 18];
            stream.read_exact(&mut rest).await?;
        }
        other => bail!("Invalid SOCKS5 reply ATYP {other}"),
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn dual_listener_mode_forwards_socks5_domain_to_upstream_listener() -> Result<()> {
        let echo_listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await?;
        let echo_port = echo_listener.local_addr()?.port();
        let echo_task = tokio::spawn(async move {
            if let Ok((mut s, _)) = echo_listener.accept().await {
                let mut buf = [0u8; 16];
                let n = s.read(&mut buf).await.unwrap_or(0);
                let _ = s.write_all(&buf[..n]).await;
            }
        });

        let upstream_listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await?;
        let upstream_port = upstream_listener.local_addr()?.port();
        let upstream_task = tokio::spawn(async move {
            let (mut s, _) = upstream_listener.accept().await.unwrap();
            let mut greet = [0u8; 3];
            s.read_exact(&mut greet).await.unwrap();
            s.write_all(&[0x05, 0x00]).await.unwrap();
            let mut head = [0u8; 4];
            s.read_exact(&mut head).await.unwrap();
            assert_eq!(head[3], 0x03);
            let mut len = [0u8; 1];
            s.read_exact(&mut len).await.unwrap();
            let mut host = vec![0u8; len[0] as usize];
            s.read_exact(&mut host).await.unwrap();
            assert_eq!(String::from_utf8_lossy(&host), "example.test");
            let mut port_buf = [0u8; 2];
            s.read_exact(&mut port_buf).await.unwrap();
            assert_eq!(u16::from_be_bytes(port_buf), echo_port);
            s.write_all(&[0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await
                .unwrap();
            let mut target = TcpStream::connect((Ipv4Addr::LOCALHOST, echo_port)).await.unwrap();
            let _ = tokio::io::copy_bidirectional(&mut s, &mut target).await;
        });

        let probe = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await?;
        let daemon_port = probe.local_addr()?.port();
        drop(probe);

        let daemon = BrowserExtensionDaemon::default();
        let settings = BrowserExtensionSettings {
            enabled: true,
            daemon_enabled: true,
            port: daemon_port,
            chain_mode: BrowserExtensionChainMode::DualListener,
            upstream_listener_port: upstream_port,
            ..Default::default()
        };
        daemon.reconcile(Some(&settings)).await?;

        let mut client = TcpStream::connect((Ipv4Addr::LOCALHOST, daemon_port)).await?;
        socks5_client_handshake(&mut client, &TargetAddress::Domain("example.test".into()), echo_port).await?;
        client.write_all(b"ping").await?;
        let mut reply = [0u8; 4];
        client.read_exact(&mut reply).await?;
        assert_eq!(&reply, b"ping");

        daemon.stop().await;
        let _ = echo_task.await;
        let _ = upstream_task.await;
        Ok(())
    }
}
