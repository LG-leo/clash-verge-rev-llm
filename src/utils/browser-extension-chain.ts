export type BrowserExtensionProtocol = 'socks5' | 'http'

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
  terminal_only: boolean
}

export const CHAIN_NODE_PREFIX = '🔗\u2009'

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
  terminal_only: true,
}

const RESERVED_NODE_NAMES = new Set([
  'DIRECT',
  'REJECT',
  'REJECT-DROP',
  'PASS',
  'GLOBAL',
  'COMPATIBLE',
])

export function normalizeBrowserExtensionSettings(
  raw?: Partial<BrowserExtensionSettings> | null,
): BrowserExtensionSettings {
  const protocol: BrowserExtensionProtocol =
    raw?.protocol === 'http' ? 'http' : 'socks5'
  const name = (raw?.name ?? DEFAULT_BROWSER_EXTENSION_SETTINGS.name).trim()
  const server = (
    raw?.server ?? DEFAULT_BROWSER_EXTENSION_SETTINGS.server
  ).trim()
  const rawPort = Number(raw?.port)
  const port =
    Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535
      ? rawPort
      : DEFAULT_BROWSER_EXTENSION_SETTINGS.port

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
    terminal_only:
      raw?.terminal_only ?? DEFAULT_BROWSER_EXTENSION_SETTINGS.terminal_only,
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

export function enforceTerminalPlacement(
  nodes: readonly string[],
  settings?: Partial<BrowserExtensionSettings> | null,
): string[] {
  const normalized = normalizeBrowserExtensionSettings(settings)
  if (!normalized.enabled || !normalized.terminal_only) return [...nodes]
  const index = nodes.indexOf(normalized.name)
  if (index === -1 || index === nodes.length - 1) return [...nodes]
  return [...nodes.slice(0, index), ...nodes.slice(index + 1), normalized.name]
}

export function canPlaceInChain(
  nodes: readonly string[],
  name: string,
  targetIndex: number,
  settings?: Partial<BrowserExtensionSettings> | null,
): boolean {
  const normalized = normalizeBrowserExtensionSettings(settings)
  if (!normalized.enabled || !normalized.terminal_only) return true
  if (name === normalized.name) return targetIndex === nodes.length - 1
  return true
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
  dialerProxy?: string,
): string {
  const outbound = buildBrowserExtensionOutbound(settings, dialerProxy)
  const lines = Object.entries(outbound).map(([key, value], index) => {
    const prefix = index === 0 ? '  - ' : '    '
    return `${prefix}${key}: ${yamlScalar(value as string | number | boolean)}`
  })
  return ['proxies:', ...lines].join('\n')
}

export function buildBrowserExtensionChainPreview(
  settings: BrowserExtensionSettings,
  nodes: readonly string[],
): string[] {
  const normalized = normalizeBrowserExtensionSettings(settings)
  if (!normalized.enabled) return [...nodes]
  if (nodes.includes(normalized.name)) {
    return enforceTerminalPlacement(nodes, normalized)
  }
  return [...nodes, normalized.name]
}
