use crate::enhance::proxy_chain::PREFIX as CHAIN_PREFIX;
use anyhow::{Result, ensure};
use serde::{Deserialize, Serialize};

pub(crate) const DEFAULT_NODE_NAME: &str = "Browser-Extension";
pub(crate) const DEFAULT_SERVER: &str = "127.0.0.1";
pub(crate) const DEFAULT_PORT: u16 = 10808;
pub(crate) const DEFAULT_UPSTREAM_LISTENER_PORT: u16 = 10809;
pub(crate) const UPSTREAM_LISTENER_NAME: &str = "ext-up-in";

const RESERVED_NAMES: [&str; 6] = [
    "DIRECT",
    "REJECT",
    "REJECT-DROP",
    "PASS",
    "GLOBAL",
    "COMPATIBLE",
];

#[derive(Clone, Copy, Default, Debug, Deserialize, Serialize, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "lowercase")]
pub enum BrowserExtensionProtocol {
    #[default]
    Socks5,
    Http,
}

impl BrowserExtensionProtocol {
    pub(crate) fn as_mihomo_type(self) -> &'static str {
        match self {
            Self::Socks5 => "socks5",
            Self::Http => "http",
        }
    }
}

#[derive(Clone, Copy, Default, Debug, Deserialize, Serialize, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "snake_case")]
pub enum BrowserExtensionChainMode {
    #[default]
    Entry,
    DualListener,
}

const fn default_true() -> bool {
    true
}

const fn default_port() -> u16 {
    DEFAULT_PORT
}

const fn default_upstream_listener_port() -> u16 {
    DEFAULT_UPSTREAM_LISTENER_PORT
}

fn default_name() -> String {
    DEFAULT_NODE_NAME.to_owned()
}

fn default_server() -> String {
    DEFAULT_SERVER.to_owned()
}

#[derive(Clone, Deserialize, Serialize, PartialEq, Eq, specta::Type)]
#[serde(default)]
pub struct BrowserExtensionSettings {
    pub enabled: bool,
    #[serde(default = "default_name")]
    pub name: String,
    pub protocol: BrowserExtensionProtocol,
    #[serde(default = "default_server")]
    pub server: String,
    #[serde(default = "default_port")]
    pub port: u16,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub password: Option<String>,
    #[serde(default = "default_true")]
    pub udp: bool,
    pub tls: bool,
    pub chain_mode: BrowserExtensionChainMode,
    #[serde(default = "default_upstream_listener_port")]
    pub upstream_listener_port: u16,
    #[serde(default = "default_true")]
    pub prevent_dns_leak: bool,
    #[serde(default = "default_true")]
    pub daemon_enabled: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub daemon_process_name: Option<String>,
    pub terminal_only: bool,
}

impl Default for BrowserExtensionSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            name: default_name(),
            protocol: BrowserExtensionProtocol::default(),
            server: default_server(),
            port: default_port(),
            username: None,
            password: None,
            udp: true,
            tls: false,
            chain_mode: BrowserExtensionChainMode::Entry,
            upstream_listener_port: default_upstream_listener_port(),
            prevent_dns_leak: true,
            daemon_enabled: true,
            daemon_process_name: None,
            terminal_only: false,
        }
    }
}

impl std::fmt::Debug for BrowserExtensionSettings {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("BrowserExtensionSettings")
            .field("enabled", &self.enabled)
            .field("name", &self.name)
            .field("protocol", &self.protocol)
            .field("server", &self.server)
            .field("port", &self.port)
            .field("chain_mode", &self.chain_mode)
            .field("upstream_listener_port", &self.upstream_listener_port)
            .field("prevent_dns_leak", &self.prevent_dns_leak)
            .field("daemon_enabled", &self.daemon_enabled)
            .finish_non_exhaustive()
    }
}

impl BrowserExtensionSettings {
    pub(crate) fn effective_name(&self) -> &str {
        let trimmed = self.name.trim();
        if trimmed.is_empty() {
            DEFAULT_NODE_NAME
        } else {
            trimmed
        }
    }

    pub(crate) fn effective_chain_mode(&self) -> BrowserExtensionChainMode {
        self.chain_mode
    }

    pub(crate) fn effective_upstream_port(&self) -> u16 {
        if self.upstream_listener_port == 0 {
            DEFAULT_UPSTREAM_LISTENER_PORT
        } else {
            self.upstream_listener_port
        }
    }

    pub(crate) fn validate(&self) -> Result<()> {
        let name = self.name.trim();
        ensure!(!name.is_empty(), "Browser extension node name cannot be empty");
        ensure!(
            !name.starts_with(CHAIN_PREFIX),
            "Browser extension node name uses a reserved chain prefix"
        );
        ensure!(
            !RESERVED_NAMES
                .iter()
                .any(|reserved| name.eq_ignore_ascii_case(reserved)),
            "Browser extension node name is reserved: {name}"
        );
        let server = self.server.trim();
        ensure!(
            !server.is_empty()
                && !server.contains("://")
                && !server.chars().any(char::is_whitespace),
            "Invalid browser extension bridge host"
        );
        ensure!(self.port > 0, "Browser extension bridge port must be between 1 and 65535");
        if self.chain_mode == BrowserExtensionChainMode::DualListener {
            let upstream_port = self.effective_upstream_port();
            ensure!(
                upstream_port > 0,
                "Browser extension upstream listener port must be between 1 and 65535"
            );
            ensure!(
                upstream_port != self.port,
                "Browser extension upstream listener port cannot match bridge port"
            );
        }
        if let Some(process) = self.daemon_process_name.as_deref() {
            let trimmed = process.trim();
            ensure!(
                !trimmed.contains(',') && !trimmed.contains('\n') && !trimmed.contains('\r'),
                "Browser extension process bypass name cannot contain commas or newlines"
            );
        }
        Ok(())
    }
}
