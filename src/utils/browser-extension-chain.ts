export type BrowserExtensionProtocol = 'socks5' | 'http'

export type BrowserExtensionChainMode = 'entry' | 'dual_listener'

export interface BrowserExtensionSettings {
  enabled: boolean
  name: string
  protocol: BrowserExtensionProtocol
  server: string
  port: number
  username?: string
  password?: string
  udp: boolean
  tls: boolean
  chain_mode: BrowserExtensionChainMode
  upstream_listener_port: number
  prevent_dns_leak: boolean
  daemon_enabled: boolean
  daemon_process_name?: string
  terminal_only: boolean
}

export const CHAIN_NODE_PREFIX = '🔗\u2009'
export const UPSTREAM_LISTENER_NAME = 'ext-up-in'

export const DEFAULT_BROWSER_EXTENSION_SETTINGS: BrowserExtensionSettings = {
  enabled: false,
  name: 'Browser-Extension',
  protocol: 'socks5',
  server: '127.0.0.1',
  port: 10808,
  username: '',
  password: '',
  udp: true,
  tls: false,
  chain_mode: 'entry',
  upstream_listener_port: 10809,
  prevent_dns_leak: true,
  daemon_enabled: true,
  daemon_process_name: '',
  terminal_only: false,
}

const RESERVED_NODE_NAMES = new Set([
  'DIRECT',
  'REJECT',
  'REJECT-DROP',
  'PASS',
  'GLOBAL',
  'COMPATIBLE',
])

const DNS_RESOLVING_RULE_TYPES = new Set([
  'IP-CIDR',
  'IP-CIDR6',
  'GEOIP',
  'IP-ASN',
  'SRC-IP-CIDR',
])

export function normalizeBrowserExtensionSettings(
  raw?: Partial<BrowserExtensionSettings> | null,
): BrowserExtensionSettings {
  const protocol: BrowserExtensionProtocol =
    raw?.protocol === 'http' ? 'http' : 'socks5'
  const chain_mode: BrowserExtensionChainMode =
    raw?.chain_mode === 'dual_listener' ? 'dual_listener' : 'entry'
  const name = (raw?.name ?? DEFAULT_BROWSER_EXTENSION_SETTINGS.name).trim()
  const server = (
    raw?.server ?? DEFAULT_BROWSER_EXTENSION_SETTINGS.server
  ).trim()
  const rawPort = Number(raw?.port)
  const port =
    Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535
      ? rawPort
      : DEFAULT_BROWSER_EXTENSION_SETTINGS.port
  const rawUpstreamPort = Number(raw?.upstream_listener_port)
  const upstream_listener_port =
    Number.isInteger(rawUpstreamPort) &&
    rawUpstreamPort >= 1 &&
    rawUpstreamPort <= 65535
      ? rawUpstreamPort
      : DEFAULT_BROWSER_EXTENSION_SETTINGS.upstream_listener_port

  return {
    enabled: Boolean(raw?.enabled),
    name: name || DEFAULT_BROWSER_EXTENSION_SETTINGS.name,
    protocol,
    server: server || DEFAULT_BROWSER_EXTENSION_SETTINGS.server,
    port,
    username: raw?.username?.trim() || '',
    password: raw?.password ?? '',
    udp: raw?.udp ?? DEFAULT_BROWSER_EXTENSION_SETTINGS.udp,
    tls: Boolean(raw?.tls),
    chain_mode,
    upstream_listener_port,
    prevent_dns_leak:
      raw?.prevent_dns_leak ??
      DEFAULT_BROWSER_EXTENSION_SETTINGS.prevent_dns_leak,
    daemon_enabled:
      raw?.daemon_enabled ?? DEFAULT_BROWSER_EXTENSION_SETTINGS.daemon_enabled,
    daemon_process_name: raw?.daemon_process_name?.trim() || '',
    terminal_only: chain_mode === 'dual_listener',
  }
}

export function validateBrowserExtensionSettings(
  settings: BrowserExtensionSettings,
): string | null {
  const name = settings.name.trim()
  if (!name) return 'proxies.page.browserExtension.errors.emptyName'
  if (name.startsWith(CHAIN_NODE_PREFIX)) {
    return 'proxies.page.browserExtension.errors.reservedPrefix'
  }
  if (RESERVED_NODE_NAMES.has(name.toUpperCase())) {
    return 'proxies.page.browserExtension.errors.reservedName'
  }

  const server = settings.server.trim()
  if (!server || /\s/.test(server) || server.includes('://')) {
    return 'proxies.page.browserExtension.errors.invalidServer'
  }

  if (
    !Number.isInteger(settings.port) ||
    settings.port < 1 ||
    settings.port > 65535
  ) {
    return 'proxies.page.browserExtension.errors.invalidPort'
  }

  if (settings.chain_mode === 'dual_listener') {
    if (
      !Number.isInteger(settings.upstream_listener_port) ||
      settings.upstream_listener_port < 1 ||
      settings.upstream_listener_port > 65535
    ) {
      return 'proxies.page.browserExtension.errors.invalidUpstreamPort'
    }
    if (settings.upstream_listener_port === settings.port) {
      return 'proxies.page.browserExtension.errors.portConflict'
    }
  }

  const processName = settings.daemon_process_name?.trim() ?? ''
  if (processName && /[\r\n,]/.test(processName)) {
    return 'proxies.page.browserExtension.errors.invalidProcessName'
  }

  return null
}

export function isBrowserExtensionNode(
  name: string,
  settings?: Partial<BrowserExtensionSettings> | null,
): boolean {
  if (!settings?.enabled) return false
  const target = (
    settings.name ?? DEFAULT_BROWSER_EXTENSION_SETTINGS.name
  ).trim()
  return Boolean(target) && name === target
}

export function enforceExtensionHopPlacement(
  nodes: readonly string[],
  settings?: Partial<BrowserExtensionSettings> | null,
): string[] {
  const normalized = normalizeBrowserExtensionSettings(settings)
  if (!normalized.enabled) return [...nodes]
  const index = nodes.indexOf(normalized.name)
  if (index === -1) return [...nodes]
  if (normalized.chain_mode === 'entry') {
    if (index === 0) return [...nodes]
    return [normalized.name, ...nodes.slice(0, index), ...nodes.slice(index + 1)]
  }
  if (index === nodes.length - 1) return [...nodes]
  return [...nodes.slice(0, index), ...nodes.slice(index + 1), normalized.name]
}

export function canPlaceInChain(
  nodes: readonly string[],
  name: string,
  targetIndex: number,
  settings?: Partial<BrowserExtensionSettings> | null,
): boolean {
  const normalized = normalizeBrowserExtensionSettings(settings)
  if (!normalized.enabled) return true
  if (name !== normalized.name) return true
  if (normalized.chain_mode === 'entry') return targetIndex === 0
  return targetIndex === nodes.length - 1
}

export function appendNoResolveToRule(rule: string): string {
  const trimmed = rule.trim()
  if (!trimmed) return rule
  const parts = trimmed.split(',').map((part) => part.trim())
  if (parts.length < 3) return rule
  if (!DNS_RESOLVING_RULE_TYPES.has(parts[0].toUpperCase())) return rule
  if (parts.slice(2).some((part) => part.toLowerCase() === 'no-resolve')) {
    return rule
  }
  return `${trimmed},no-resolve`
}

export function buildBrowserExtensionOutbound(
  settings: BrowserExtensionSettings,
  dialerProxy?: string,
): Record<string, unknown> {
  const normalized = normalizeBrowserExtensionSettings(settings)
  const outbound: Record<string, unknown> = {
    name: normalized.name,
    type: normalized.protocol,
    server: normalized.server,
    port: normalized.port,
  }
  if (normalized.username) outbound.username = normalized.username
  if (normalized.password) outbound.password = normalized.password
  if (normalized.protocol === 'socks5') outbound.udp = normalized.udp
  if (normalized.tls) outbound.tls = true
  if (dialerProxy) outbound['dialer-proxy'] = dialerProxy
  return outbound
}

const yamlScalar = (value: string | number | boolean): string => {
  if (typeof value !== 'string') return String(value)
  if (/^[A-Za-z0-9._-]+$/.test(value)) return value
  return JSON.stringify(value)
}

export function buildBrowserExtensionYaml(
  settings: BrowserExtensionSettings,
  upstreamNodeName?: string,
): string {
  const normalized = normalizeBrowserExtensionSettings(settings)
  const outbound = buildBrowserExtensionOutbound(normalized)
  const proxyLines = Object.entries(outbound).map(([key, value], index) => {
    const prefix = index === 0 ? '  - ' : '    '
    return `${prefix}${key}: ${yamlScalar(value as string | number | boolean)}`
  })

  const sections: string[] = []
  if (normalized.chain_mode === 'dual_listener') {
    const target = upstreamNodeName?.trim() || 'Proxy-Upstream'
    sections.push(
      'listeners:',
      `  - name: ${UPSTREAM_LISTENER_NAME}`,
      '    type: socks',
      '    listen: 127.0.0.1',
      `    port: ${normalized.upstream_listener_port}`,
      '    udp: true',
      `    proxy: ${yamlScalar(target)}`,
    )
  }

  sections.push('proxies:', ...proxyLines)

  if (normalized.chain_mode === 'entry' && upstreamNodeName?.trim()) {
    sections.push(
      `  - name: ${yamlScalar(upstreamNodeName.trim())}`,
      `    dialer-proxy: ${yamlScalar(normalized.name)}`,
    )
  }

  const ruleLines: string[] = []
  const processName = normalized.daemon_process_name?.trim()
  if (processName) {
    ruleLines.push(`  - ${yamlScalar(`PROCESS-NAME,${processName},DIRECT`)}`)
  }
  if (normalized.prevent_dns_leak) {
    ruleLines.push('  - IP-CIDR,1.2.3.4/32,Proxy,no-resolve')
  }
  if (ruleLines.length > 0) {
    sections.push('rules:', ...ruleLines)
  }

  return sections.join('\n')
}

export function buildBrowserExtensionChainPreview(
  settings: BrowserExtensionSettings,
  nodes: readonly string[],
): string[] {
  const normalized = normalizeBrowserExtensionSettings(settings)
  if (!normalized.enabled) return [...nodes]
  if (nodes.includes(normalized.name)) {
    return enforceExtensionHopPlacement(nodes, normalized)
  }
  return normalized.chain_mode === 'entry'
    ? [normalized.name, ...nodes]
    : [...nodes, normalized.name]
}
