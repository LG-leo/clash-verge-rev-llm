use crate::config::browser_extension::{BrowserExtensionProtocol, BrowserExtensionSettings};
use anyhow::{Result, ensure};
use serde_yaml_ng::{Mapping, Value};

fn take_list(config: &mut Mapping, key: &str) -> Result<Vec<Value>> {
    match config.remove(key) {
        None | Some(Value::Null) => Ok(Vec::new()),
        Some(Value::Sequence(list)) => Ok(list),
        _ => anyhow::bail!("Expected a list for {key}"),
    }
}

fn escape_regex_literal(literal: &str) -> String {
    let mut escaped = String::with_capacity(literal.len());
    for ch in literal.chars() {
        if matches!(
            ch,
            '\\' | '.' | '+' | '*' | '?' | '(' | ')' | '|' | '[' | ']' | '{' | '}' | '^' | '$' | '`'
        ) {
            escaped.push('\\');
        }
        escaped.push(ch);
    }
    escaped
}

pub(super) fn apply(config: &mut Mapping, settings: &BrowserExtensionSettings) -> Result<()> {
    settings.validate()?;
    let name = settings.effective_name();
    let mut proxies = take_list(config, "proxies")?;
    let mut groups = take_list(config, "proxy-groups")?;
    ensure!(
        !proxies
            .iter()
            .chain(&groups)
            .filter_map(|item| item.get("name").and_then(Value::as_str))
            .any(|existing| existing == name),
        "The profile already defines a proxy or group named {name}"
    );
    super::proxy_chain::isolate_generated(&proxies, &mut groups, &format!("{}$", escape_regex_literal(name)));

    let mut proxy = Mapping::new();
    proxy.insert("name".into(), name.into());
    proxy.insert("type".into(), settings.protocol.as_mihomo_type().into());
    proxy.insert("server".into(), settings.server.trim().into());
    proxy.insert("port".into(), Value::from(settings.port));
    if let Some(username) = settings.username.as_deref().filter(|value| !value.trim().is_empty()) {
        proxy.insert("username".into(), username.trim().into());
    }
    if let Some(password) = settings.password.as_deref().filter(|value| !value.is_empty()) {
        proxy.insert("password".into(), password.into());
    }
    if settings.protocol == BrowserExtensionProtocol::Socks5 {
        proxy.insert("udp".into(), settings.udp.into());
    }
    if settings.tls {
        proxy.insert("tls".into(), true.into());
    }

    proxies.push(Value::Mapping(proxy));
    config.insert("proxies".into(), proxies.into());
    config.insert("proxy-groups".into(), groups.into());
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::PrfItem;
    use clash_verge_profile::ProxyChain;

    fn sample_config() -> Mapping {
        serde_yaml_ng::from_str(
            r#"
proxies:
  - name: Tokyo-01
    type: ss
    server: jp.example.com
    port: 443
    cipher: aes-256-gcm
    password: pass
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - Tokyo-01
  - name: AutoAll
    type: url-test
    include-all-proxies: true
    filter: "Tokyo"
"#,
        )
        .unwrap()
    }

    #[test]
    fn injects_browser_extension_and_chains_as_terminal_hop() {
        let mut config = sample_config();
        let settings = BrowserExtensionSettings {
            enabled: true,
            name: "Browser-Extension".into(),
            protocol: BrowserExtensionProtocol::Socks5,
            server: "127.0.0.1".into(),
            port: 10808,
            username: Some("ext".into()),
            password: Some("pw".into()),
            udp: true,
            tls: false,
            terminal_only: true,
        };
        apply(&mut config, &settings).unwrap();

        let auto_filter = config["proxy-groups"][1]["filter"].as_str().unwrap();
        assert_eq!(auto_filter, "^(?!Browser\\-Extension$).*(?:Tokyo)");

        let mut profile = PrfItem::default();
        let chain_name = format!("{}Tokyo-01 → Browser-Extension 〔Proxy〕", super::super::proxy_chain::PREFIX);
        profile.proxy_chains.insert(
            "Proxy".into(),
            ProxyChain {
                name: chain_name.clone().into(),
                nodes: vec!["Tokyo-01".into(), "Browser-Extension".into()],
                previous: Some("Tokyo-01".into()),
            },
        );
        profile.selected = Some(vec![crate::config::PrfSelected {
            name: Some("Proxy".into()),
            now: Some(chain_name.clone().into()),
        }]);

        super::super::proxy_chain::apply(&mut config, &profile, Some(&settings));

        let chained = config["proxies"]
            .as_sequence()
            .unwrap()
            .iter()
            .find(|p| p.get("name").and_then(Value::as_str) == Some(chain_name.as_str()))
            .unwrap();
        assert_eq!(chained["type"], "socks5");
        assert_eq!(chained["server"], "127.0.0.1");
        assert_eq!(chained["port"], 10808);
        assert_eq!(chained["username"], "ext");
        assert_eq!(chained["password"], "pw");
        assert_eq!(chained["udp"], true);
        assert_eq!(chained["dialer-proxy"], "Tokyo-01");
    }

    #[test]
    fn rejects_non_terminal_browser_extension_when_terminal_only() {
        let mut config = sample_config();
        let settings = BrowserExtensionSettings {
            enabled: true,
            terminal_only: true,
            ..Default::default()
        };
        apply(&mut config, &settings).unwrap();

        let mut profile = PrfItem::default();
        let chain_name = format!("{}Browser-Extension → Tokyo-01 〔Proxy〕", super::super::proxy_chain::PREFIX);
        profile.proxy_chains.insert(
            "Proxy".into(),
            ProxyChain {
                name: chain_name.clone().into(),
                nodes: vec!["Browser-Extension".into(), "Tokyo-01".into()],
                previous: Some("Tokyo-01".into()),
            },
        );
        profile.selected = Some(vec![crate::config::PrfSelected {
            name: Some("Proxy".into()),
            now: Some(chain_name.clone().into()),
        }]);

        super::super::proxy_chain::apply(&mut config, &profile, Some(&settings));

        let chained = config["proxies"]
            .as_sequence()
            .unwrap()
            .iter()
            .find(|p| p.get("name").and_then(Value::as_str) == Some(chain_name.as_str()))
            .unwrap();
        assert_eq!(chained["type"], "reject");
    }
}
