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

fn is_dns_resolving_rule(kind: &str) -> bool {
    matches!(
        kind.trim().to_ascii_uppercase().as_str(),
        "IP-CIDR" | "IP-CIDR6" | "GEOIP" | "IP-ASN" | "SRC-IP-CIDR"
    )
}

pub(crate) fn append_no_resolve_to_rule(rule: &str) -> String {
    let trimmed = rule.trim();
    if trimmed.is_empty() {
        return rule.to_owned();
    }
    let parts: Vec<&str> = trimmed.split(',').map(str::trim).collect();
    if parts.len() < 3 || !is_dns_resolving_rule(parts[0]) {
        return rule.to_owned();
    }
    if parts[2..]
        .iter()
        .any(|part| part.eq_ignore_ascii_case("no-resolve"))
    {
        return rule.to_owned();
    }
    format!("{trimmed},no-resolve")
}

fn apply_rule_guards(config: &mut Mapping, settings: &BrowserExtensionSettings) -> Result<()> {
    let process_bypass = settings
        .daemon_process_name
        .as_deref()
        .map(str::trim)
        .filter(|name| !name.is_empty())
        .map(|name| format!("PROCESS-NAME,{name},DIRECT"));
    if process_bypass.is_none() && !settings.prevent_dns_leak {
        return Ok(());
    }

    let mut rules = take_list(config, "rules")?;
    if settings.prevent_dns_leak {
        for rule in &mut rules {
            if let Some(line) = rule.as_str() {
                let updated = append_no_resolve_to_rule(line);
                if updated != line {
                    *rule = Value::String(updated);
                }
            }
        }
    }
    if let Some(bypass_rule) = process_bypass
        && !rules
            .iter()
            .filter_map(Value::as_str)
            .any(|existing| existing.eq_ignore_ascii_case(&bypass_rule))
    {
        rules.insert(0, Value::String(bypass_rule));
    }
    config.insert("rules".into(), rules.into());
    Ok(())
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
    apply_rule_guards(config, settings)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::{PrfItem, browser_extension::BrowserExtensionChainMode};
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
rules:
  - IP-CIDR,1.2.3.4/32,Proxy
  - GEOIP,CN,DIRECT,no-resolve
  - DOMAIN-SUFFIX,example.com,Proxy
  - MATCH,Proxy
"#,
        )
        .unwrap()
    }

    #[test]
    fn injects_browser_extension_in_entry_mode_and_rewrites_ip_rules() {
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
            chain_mode: BrowserExtensionChainMode::Entry,
            prevent_dns_leak: true,
            daemon_process_name: Some("ext-bridge-host".into()),
            ..Default::default()
        };
        apply(&mut config, &settings).unwrap();

        let auto_filter = config["proxy-groups"][1]["filter"].as_str().unwrap();
        assert_eq!(auto_filter, "^(?!Browser\\-Extension$).*(?:Tokyo)");

        let rules = config["rules"].as_sequence().unwrap();
        assert_eq!(rules[0], "PROCESS-NAME,ext-bridge-host,DIRECT");
        assert_eq!(rules[1], "IP-CIDR,1.2.3.4/32,Proxy,no-resolve");
        assert_eq!(rules[2], "GEOIP,CN,DIRECT,no-resolve");
        assert_eq!(rules[3], "DOMAIN-SUFFIX,example.com,Proxy");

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
        assert_eq!(chained["name"], chain_name);
        assert_eq!(chained["type"], "ss");
        assert_eq!(chained["dialer-proxy"], "Browser-Extension");
    }

    #[test]
    fn injects_dual_listener_loop_without_localhost_dialer_proxy() {
        let mut config = sample_config();
        let settings = BrowserExtensionSettings {
            enabled: true,
            chain_mode: BrowserExtensionChainMode::DualListener,
            upstream_listener_port: 10809,
            ..Default::default()
        };
        apply(&mut config, &settings).unwrap();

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
        assert!(chained.get("dialer-proxy").is_none());

        let listeners = config["listeners"].as_sequence().unwrap();
        assert_eq!(listeners[0]["name"], "ext-up-in");
        assert_eq!(listeners[0]["type"], "socks");
        assert_eq!(listeners[0]["port"], 10809);
        assert_eq!(listeners[0]["listen"], "127.0.0.1");
        assert_eq!(listeners[0]["proxy"], "Tokyo-01");
    }

    #[test]
    fn rejects_misplaced_browser_extension_in_entry_mode() {
        let mut config = sample_config();
        let settings = BrowserExtensionSettings {
            enabled: true,
            chain_mode: BrowserExtensionChainMode::Entry,
            ..Default::default()
        };
        apply(&mut config, &settings).unwrap();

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
        assert_eq!(chained["type"], "reject");
    }
}
