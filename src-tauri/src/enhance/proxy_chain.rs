use crate::config::{
    PrfItem,
    browser_extension::{BrowserExtensionChainMode, BrowserExtensionSettings, UPSTREAM_LISTENER_NAME},
};
use clash_verge_profile::ProxyChain;
use serde_yaml_ng::{Mapping, Value};
use std::collections::HashMap;
use tristr::alias::String;

pub(crate) const PREFIX: &str = "🔗\u{2009}";

fn names(nodes: &[Value]) -> impl Iterator<Item = &str> {
    nodes.iter().filter_map(|node| node.get("name")?.as_str())
}

struct ChainBuildOutput {
    copies: Vec<Value>,
    upstream_listener: Option<Mapping>,
}

fn build_linear_chain(
    nodes: &[String],
    final_name: &str,
    intermediate_prefix: &str,
    originals: &HashMap<&str, &Value>,
) -> Option<Vec<Value>> {
    let (entry, hops) = nodes.split_first()?;
    originals.get(entry.as_str())?;
    let mut previous = entry.to_string();
    let mut copies = Vec::new();
    for (index, hop) in hops.iter().enumerate() {
        let mut copy = originals.get(hop.as_str())?.as_mapping()?.clone();
        let name = if index + 1 == hops.len() {
            final_name.to_owned()
        } else {
            format!("{intermediate_prefix} · {}", index + 1)
        };
        copy.insert("name".into(), name.clone().into());
        copy.insert("dialer-proxy".into(), previous.into());
        copies.push(Value::Mapping(copy));
        previous = name;
    }
    Some(copies)
}

fn build_dual_listener_chain(
    chain: &ProxyChain,
    originals: &HashMap<&str, &Value>,
    settings: &BrowserExtensionSettings,
    ext_name: &str,
) -> Option<ChainBuildOutput> {
    if chain.nodes.len() < 2 || chain.nodes.last().map(|s| s.as_str()) != Some(ext_name) {
        return None;
    }
    let pre_hops = &chain.nodes[..chain.nodes.len() - 1];
    let mut copies = Vec::new();
    let upstream_target = if pre_hops.len() == 1 {
        let single = pre_hops[0].as_str();
        originals.get(single)?;
        single.to_owned()
    } else {
        let target_name = format!("{} · Upstream", chain.name);
        let upstream_copies = build_linear_chain(pre_hops, &target_name, &target_name, originals)?;
        copies.extend(upstream_copies);
        target_name
    };

    let mut ext_copy = originals.get(ext_name)?.as_mapping()?.clone();
    ext_copy.insert("name".into(), chain.name.as_str().into());
    ext_copy.remove("dialer-proxy");
    copies.push(Value::Mapping(ext_copy));

    let mut listener = Mapping::new();
    listener.insert("name".into(), UPSTREAM_LISTENER_NAME.into());
    listener.insert("type".into(), "socks".into());
    listener.insert("listen".into(), "127.0.0.1".into());
    listener.insert("port".into(), Value::from(settings.effective_upstream_port()));
    listener.insert("udp".into(), settings.udp.into());
    listener.insert("proxy".into(), upstream_target.into());

    Some(ChainBuildOutput {
        copies,
        upstream_listener: Some(listener),
    })
}

fn build_chain(
    chain: &ProxyChain,
    originals: &HashMap<&str, &Value>,
    browser_extension: Option<&BrowserExtensionSettings>,
) -> Option<ChainBuildOutput> {
    if let Some(settings) = browser_extension
        && settings.enabled
    {
        let ext_name = settings.effective_name();
        if let Some(index) = chain.nodes.iter().position(|node| node.as_str() == ext_name) {
            return match settings.effective_chain_mode() {
                BrowserExtensionChainMode::Entry => {
                    if index != 0 {
                        return None;
                    }
                    let copies = build_linear_chain(
                        chain.nodes.as_slice(),
                        chain.name.as_str(),
                        chain.name.as_str(),
                        originals,
                    )?;
                    Some(ChainBuildOutput {
                        copies,
                        upstream_listener: None,
                    })
                }
                BrowserExtensionChainMode::DualListener => {
                    build_dual_listener_chain(chain, originals, settings, ext_name)
                }
            };
        }
    }

    let copies = build_linear_chain(
        chain.nodes.as_slice(),
        chain.name.as_str(),
        chain.name.as_str(),
        originals,
    )?;
    Some(ChainBuildOutput {
        copies,
        upstream_listener: None,
    })
}

pub(super) fn isolate_generated(proxies: &[Value], groups: &mut Vec<Value>, pattern_to_hide: &str) {
    // Snapshot GLOBAL before inserting application-managed outbounds.
    if !names(groups).any(|name| name == "GLOBAL") {
        let members = ["DIRECT", "REJECT"]
            .into_iter()
            .chain(names(proxies))
            .chain(names(groups))
            .map(Value::from)
            .collect();
        let mut global = Mapping::new();
        global.insert("name".into(), "GLOBAL".into());
        global.insert("type".into(), "select".into());
        global.insert("proxies".into(), Value::Sequence(members));
        groups.push(Value::Mapping(global));
    }

    for group in groups.iter_mut().filter_map(Value::as_mapping_mut) {
        if ["include-all", "include-all-proxies"]
            .iter()
            .any(|key| group.get(*key).and_then(Value::as_bool) == Some(true))
        {
            // Mihomo applies filter to collected nodes, leaving explicit members intact.
            let filter = group
                .get("filter")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .split('`')
                .map(|pattern| format!("^(?!{pattern_to_hide}).*(?:{pattern})"))
                .collect::<Vec<_>>()
                .join("`");
            group.insert("filter".into(), filter.into());
        }
    }
}

pub(super) fn apply(
    config: &mut Mapping,
    profile: &PrfItem,
    browser_extension: Option<&BrowserExtensionSettings>,
) {
    if profile.proxy_chains.is_empty() {
        return;
    }
    let selected: HashMap<_, _> = profile.selected_chains().collect();
    if selected.is_empty() {
        return;
    }
    let proxies = config
        .get("proxies")
        .and_then(Value::as_sequence)
        .map_or(&[][..], Vec::as_slice);
    let originals = proxies
        .iter()
        .filter_map(|p| Some((p.get("name")?.as_str()?, p)))
        .collect::<HashMap<_, _>>();
    let mut groups = config
        .get("proxy-groups")
        .and_then(Value::as_sequence)
        .cloned()
        .unwrap_or_default();
    isolate_generated(proxies, &mut groups, PREFIX);
    let mut generated = Vec::new();
    let mut upstream_listener: Option<Mapping> = None;
    for group in groups.iter_mut().filter_map(Value::as_mapping_mut) {
        let Some(name) = group.get("name").and_then(Value::as_str) else {
            continue;
        };
        let Some(chain) = selected.get(name) else {
            continue;
        };
        // A fixed url-test can still fall back to a bare node when a hop fails.
        // Pin the group only in the active runtime. Disconnect renders its original policy again.
        if group.get("type").and_then(Value::as_str) != Some("select") {
            group.insert("type".into(), "select".into());
        }
        if let Some(output) = build_chain(chain, &originals, browser_extension) {
            generated.extend(output.copies);
            if output.upstream_listener.is_some() {
                upstream_listener = output.upstream_listener;
            }
        } else {
            // Keep a selected but incomplete chain on a rejecting adapter, never the bare exit.
            let mut unavailable = Mapping::new();
            unavailable.insert("name".into(), chain.name.as_str().into());
            unavailable.insert("type".into(), "reject".into());
            generated.push(Value::Mapping(unavailable));
        }
        let members = group
            .entry("proxies".into())
            .or_insert_with(|| Value::Sequence(Vec::new()));
        if let Some(members) = members.as_sequence_mut() {
            // With store-selected disabled the first member takes traffic immediately on reload.
            members.insert(0, chain.name.as_str().into());
        }
    }
    if !generated.is_empty() {
        config.insert("proxy-groups".into(), Value::Sequence(groups));
        if let Some(proxies) = config
            .entry("proxies".into())
            .or_insert_with(|| Value::Sequence(Vec::new()))
            .as_sequence_mut()
        {
            proxies.extend(generated);
        }
    }
    if let Some(listener) = upstream_listener {
        let mut listeners = config
            .get("listeners")
            .and_then(Value::as_sequence)
            .cloned()
            .unwrap_or_default();
        listeners.retain(|item| item.get("name").and_then(Value::as_str) != Some(UPSTREAM_LISTENER_NAME));
        listeners.push(Value::Mapping(listener));
        config.insert("listeners".into(), Value::Sequence(listeners));
    }
}
