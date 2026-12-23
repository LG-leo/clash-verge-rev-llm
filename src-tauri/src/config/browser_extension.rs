use crate::enhance::proxy_chain::PREFIX as CHAIN_PREFIX;
use anyhow::{Result, ensure};
use serde::{Deserialize, Serialize};

pub(crate) const DEFAULT_NODE_NAME: &str = "Browser-Extension";
pub(crate) const DEFAULT_SERVER: &str = "127.0.0.1";
pub(crate) const DEFAULT_PORT: u16 = 10808;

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

const fn default_true() -> bool {
    true
}

const fn default_port() -> u16 {
    DEFAULT_PORT
}

fn default_name() -> String {
    DEFAULT_NODE_NAME.to_owned()
}

fn default_server() -> String {
    DEFAULT_SERVER.to_owned()
}

#[derive(Clone, Deserialize, Serialize, specta::Type)]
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
    #[serde(default = "default_true")]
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
            terminal_only: true,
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
            .field("terminal_only", &self.terminal_only)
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
        Ok(())
    }
}
