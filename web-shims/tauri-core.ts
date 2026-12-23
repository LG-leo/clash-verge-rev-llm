import { emit } from './tauri-event'

export type InvokeArgs = Record<string, unknown> | undefined
export type InvokeOptions = Record<string, unknown> | undefined

export class Channel<T = unknown> {
  public onmessage: (response: T) => void

  constructor(onmessage?: (response: T) => void) {
    this.onmessage = onmessage ?? (() => {})
  }
}

export function convertFileSrc(filePath: string): string {
  return filePath
}

const STORAGE_KEY = 'clash-verge-web-preview-state-v1'
const APP_STARTED_AT = Date.now()

const CAPABILITIES = {
  udp: true,
  xudp: false,
  tfo: false,
  mptcp: false,
  smux: false,
}

type VergeConfigState = Record<string, unknown> & {
  language: string
  theme_mode: string
  traffic_graph: boolean
  enable_memory_usage: boolean
  enable_group_icon: boolean
  collapse_navbar: boolean
  enable_system_proxy: boolean
  enable_tun_mode: boolean
  enable_proxy_guard: boolean
  enable_bypass_check: boolean
  enable_dns_settings: boolean
  use_default_bypass: boolean
  proxy_auto_config: boolean
  proxy_host: string
  proxy_layout_column: number
  default_latency_timeout: number
  default_latency_test: string
  verge_mixed_port: number
  verge_socks_port: number
  verge_socks_enabled: boolean
  verge_port: number
  verge_http_enabled: boolean
  verge_redir_port: number
  verge_redir_enabled: boolean
  verge_tproxy_port: number
  verge_tproxy_enabled: boolean
  enable_hover_jump_navigator: boolean
  hover_jump_navigator_delay: number
  pause_render_traffic_stats_on_blur: boolean
  auto_close_connection: boolean
  auto_switch_selector_group: boolean
  auto_check_update: boolean
  enable_builtin_enhanced: boolean
  enable_external_controller: boolean
  clash_core: string
  start_page: string
  notice_position: string
  theme_setting: Record<string, string | null>
  home_cards: Record<string, boolean>
  test_list: Array<{ uid: string; name: string; icon: string; url: string }>
  browser_extension: {
    enabled: boolean
    name: string
    protocol: 'socks5' | 'http'
    server: string
    port: number
    username?: string
    password?: string
    udp: boolean
    tls: boolean
    terminal_only: boolean
  }
}

type ProfileEntry = {
  uid: string
  type: string
  name: string
  file: string
  desc: string
  url: string
  selected: Array<{ name: string; now: string }>
  proxy_chains: Record<string, { name: string; nodes: string[]; previous: string | null }>
  extra?: { upload: number; download: number; total: number; expire: number }
  updated: number
  option: {
    user_agent?: string
    with_proxy?: boolean
    self_proxy?: boolean
    update_interval?: number
    timeout_seconds?: number
    danger_accept_invalid_certs?: boolean
    allow_auto_update?: boolean
    merge: string | null
    script: string | null
    rules: string | null
    proxies: string | null
    groups: string | null
  }
}

type ProxyGroupState = {
  name: string
  type: string
  now: string
  fixed?: string
  hidden: boolean
  history: Array<{ time: string; delay: number }>
  memberRefs: Array<
    | { kind: 'group'; name: string }
    | { kind: 'node'; name: string; recordId: string }
  >
}

type ProxyNodeRecord = {
  recordId: string
  name: string
  type: string
  history: Array<{ time: string; delay: number }>
  source: { kind: 'core'; proxyName: string }
  udp: boolean
  xudp: boolean
  tfo: boolean
  mptcp: boolean
  smux: boolean
  dialerProxy?: string
}

type WebConnection = {
  id: string
  upload: number
  download: number
  start: string
  chains: string[]
  rule: string
  rulePayload: string
  metadata: {
    host: string
    sourceIP: string
    sourcePort: string
    destinationPort: string
    network: string
    type: string
    destinationIP: string
    process: string
    processPath: string
  }
}

type PreviewState = {
  verge: VergeConfigState
  clashMode: 'rule' | 'global' | 'direct'
  allowLan: boolean
  ipv6: boolean
  logLevel: 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'SILENT'
  unifiedDelay: boolean
  sniffing: boolean
  tcpConcurrent: boolean
  currentProfileUid: string | null
  profiles: ProfileEntry[]
  profileFiles: Record<string, string>
  groupSelection: Record<string, string>
  unlockItems: Array<{
    name: string
    status: string
    region: string | null
    check_time: string | null
  }>
  localBackups: Array<{
    filename: string
    path: string
    last_modified: string
    content_length: number
  }>
  webdavConfig: { url: string; username: string } | null
}

const DEFAULT_YAML = `mixed-port: 7897
allow-lan: false
mode: rule
log-level: info
proxies:
  - name: "Tokyo-01"
    type: ss
    server: jp.example.com
    port: 443
    cipher: aes-256-gcm
  - name: "Singapore-01"
    type: vmess
    server: sg.example.com
    port: 443
  - name: "Frankfurt-01"
    type: trojan
    server: de.example.com
    port: 443
proxy-groups:
  - name: "Proxy"
    type: select
    proxies:
      - "Auto"
      - "Tokyo-01"
      - "Singapore-01"
      - "Frankfurt-01"
      - "DIRECT"
  - name: "Auto"
    type: url-test
    url: http://cp.cloudflare.com/generate_204
    interval: 300
    proxies:
      - "Tokyo-01"
      - "Singapore-01"
      - "Frankfurt-01"
rules:
  - DOMAIN-SUFFIX,github.com,Proxy
  - DOMAIN-SUFFIX,google.com,Proxy
  - DOMAIN-SUFFIX,apple.com,DIRECT
  - GEOIP,CN,DIRECT
  - MATCH,Proxy
`

const createDefaultState = (): PreviewState => ({
  verge: {
    app_log_level: 'info',
    app_log_max_size: 128,
    app_log_max_count: 8,
    language: 'zh',
    theme_mode: 'system',
    tray_event: 'main_window',
    env_type: 'bash',
    start_page: '/',
    startup_script: null,
    traffic_graph: true,
    enable_memory_usage: true,
    enable_group_icon: true,
    pause_render_traffic_stats_on_blur: false,
    common_tray_icon: false,
    menu_icon: 'monochrome',
    notice_position: 'top-right',
    collapse_navbar: false,
    sysproxy_tray_icon: false,
    tun_tray_icon: false,
    enable_tun_mode: false,
    enable_auto_launch: false,
    enable_silent_start: false,
    enable_system_proxy: false,
    enable_proxy_guard: false,
    enable_bypass_check: true,
    enable_dns_settings: false,
    profile_dns_settings: {},
    use_default_bypass: true,
    system_proxy_bypass: 'localhost,127.0.0.1,::1',
    proxy_guard_duration: 30,
    proxy_auto_config: false,
    pac_file_content: null,
    proxy_host: '127.0.0.1',
    theme_setting: {
      primary_color: null,
      secondary_color: null,
      primary_text: null,
      secondary_text: null,
      info_color: null,
      error_color: null,
      warning_color: null,
      success_color: null,
      font_family: null,
      css_injection: null,
    },
    web_ui_list: ['https://metacubex.github.io/metacubexd'],
    clash_core: 'verge-mihomo',
    hotkeys: [],
    enable_global_hotkey: true,
    home_cards: {
      info: false,
      profile: true,
      proxy: true,
      network: true,
      mode: true,
      traffic: true,
      clashinfo: true,
      systeminfo: true,
      test: true,
      ip: true,
    },
    auto_close_connection: true,
    auto_switch_selector_group: true,
    auto_check_update: false,
    default_latency_test: 'http://cp.cloudflare.com/generate_204',
    default_latency_timeout: 5000,
    enable_auto_delay_detection: false,
    auto_delay_detection_interval_minutes: 5,
    enable_builtin_enhanced: true,
    proxy_layout_column: 2,
    test_list: [
      {
        uid: 'test-apple',
        name: 'Apple',
        icon: '',
        url: 'https://www.apple.com',
      },
      {
        uid: 'test-github',
        name: 'GitHub',
        icon: '',
        url: 'https://github.com',
      },
      {
        uid: 'test-google',
        name: 'Google',
        icon: '',
        url: 'https://www.google.com',
      },
      {
        uid: 'test-youtube',
        name: 'YouTube',
        icon: '',
        url: 'https://www.youtube.com',
      },
    ],
    auto_log_clean: 2,
    enable_auto_backup_schedule: false,
    auto_backup_interval_hours: 24,
    auto_backup_on_change: false,
    verge_mixed_port: 7897,
    verge_socks_port: 7898,
    verge_socks_enabled: false,
    verge_port: 7899,
    verge_http_enabled: false,
    verge_redir_port: 7895,
    verge_redir_enabled: false,
    verge_tproxy_port: 7896,
    verge_tproxy_enabled: false,
    tray_proxy_groups_display_mode: 'default',
    tray_inline_outbound_modes: false,
    enable_auto_light_weight_mode: false,
    auto_light_weight_minutes: 10,
    enable_hover_jump_navigator: true,
    hover_jump_navigator_delay: 200,
    enable_external_controller: true,
    enable_tray_speed: false,
    browser_extension: {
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
    },
  },
  clashMode: 'rule',
  allowLan: false,
  ipv6: false,
  logLevel: 'INFO',
  unifiedDelay: true,
  sniffing: true,
  tcpConcurrent: true,
  currentProfileUid: 'web-profile-default',
  profiles: [
    {
      uid: 'web-profile-default',
      type: 'local',
      name: 'Default Preview Profile',
      file: 'web-profile-default.yaml',
      desc: 'Local preview configuration (browser sandbox)',
      url: '',
      selected: [
        { name: 'Proxy', now: 'Tokyo-01' },
        { name: 'Streaming', now: 'Singapore-01' },
      ],
      proxy_chains: {},
      extra: {
        upload: 12 * 1024 * 1024 * 1024,
        download: 48 * 1024 * 1024 * 1024,
        total: 200 * 1024 * 1024 * 1024,
        expire: Math.floor(Date.now() / 1000) + 30 * 24 * 3600,
      },
      updated: Math.floor(Date.now() / 1000),
      option: {
        update_interval: 0,
        allow_auto_update: false,
        merge: null,
        script: null,
        rules: null,
        proxies: null,
        groups: null,
      },
    },
    {
      uid: 'web-profile-minimal',
      type: 'local',
      name: 'Minimal Direct',
      file: 'web-profile-minimal.yaml',
      desc: 'Lightweight direct-routing template',
      url: '',
      selected: [{ name: 'Proxy', now: 'DIRECT' }],
      proxy_chains: {},
      updated: Math.floor(Date.now() / 1000) - 86400,
      option: {
        update_interval: 0,
        allow_auto_update: false,
        merge: null,
        script: null,
        rules: null,
        proxies: null,
        groups: null,
      },
    },
  ],
  profileFiles: {
    'web-profile-default': DEFAULT_YAML,
    'web-profile-minimal': `mixed-port: 7897\nmode: direct\nrules:\n  - MATCH,DIRECT\n`,
  },
  groupSelection: {
    GLOBAL: 'Proxy',
    Proxy: 'Tokyo-01',
    Auto: 'Tokyo-01',
    Streaming: 'Singapore-01',
  },
  unlockItems: [
    { name: 'Netflix', status: 'Pending', region: null, check_time: null },
    { name: 'Disney+', status: 'Pending', region: null, check_time: null },
    { name: 'YouTube', status: 'Pending', region: null, check_time: null },
    { name: 'Spotify', status: 'Pending', region: null, check_time: null },
    { name: 'Prime Video', status: 'Pending', region: null, check_time: null },
    { name: 'ChatGPT', status: 'Pending', region: null, check_time: null },
    { name: 'Gemini', status: 'Pending', region: null, check_time: null },
    { name: 'TikTok', status: 'Pending', region: null, check_time: null },
    { name: 'Bilibili', status: 'Pending', region: null, check_time: null },
    { name: 'Bahamut', status: 'Pending', region: null, check_time: null },
  ],
  localBackups: [],
  webdavConfig: null,
})

const loadState = (): PreviewState => {
  const defaults = createDefaultState()
  if (typeof window === 'undefined') return defaults
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<PreviewState>
    return {
      ...defaults,
      ...parsed,
      verge: {
        ...defaults.verge,
        ...(parsed.verge ?? {}),
      },
      groupSelection: {
        ...defaults.groupSelection,
        ...(parsed.groupSelection ?? {}),
      },
      profileFiles: {
        ...defaults.profileFiles,
        ...(parsed.profileFiles ?? {}),
      },
    }
  } catch {
    return defaults
  }
}

const state: PreviewState = loadState()

const saveState = () => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota or private browsing failures.
  }
}

const nodeDelays = new Map<string, number>([
  ['DIRECT', 0],
  ['REJECT', 0],
  ['Tokyo-01', 42],
  ['Tokyo-02', 58],
  ['Singapore-01', 76],
  ['HongKong-01', 35],
  ['Frankfurt-01', 164],
  ['Seattle-01', 138],
])

const NODE_META: Array<{ id: string; name: string; type: string }> = [
  { id: 'rec-direct', name: 'DIRECT', type: 'Direct' },
  { id: 'rec-reject', name: 'REJECT', type: 'Reject' },
  { id: 'rec-jp1', name: 'Tokyo-01', type: 'Shadowsocks' },
  { id: 'rec-jp2', name: 'Tokyo-02', type: 'Trojan' },
  { id: 'rec-sg1', name: 'Singapore-01', type: 'Vmess' },
  { id: 'rec-hk1', name: 'HongKong-01', type: 'Hysteria2' },
  { id: 'rec-de1', name: 'Frankfurt-01', type: 'Vless' },
  { id: 'rec-us1', name: 'Seattle-01', type: 'WireGuard' },
]

const buildProxyView = () => {
  const nowIso = new Date().toISOString()
  const records: Record<string, ProxyNodeRecord> = {}
  const idByName = new Map<string, string>()
  const standalone: string[] = []

  for (const meta of NODE_META) {
    const delay = nodeDelays.get(meta.name) ?? 0
    records[meta.id] = {
      recordId: meta.id,
      name: meta.name,
      type: meta.type,
      history: delay > 0 ? [{ time: nowIso, delay }] : [],
      source: { kind: 'core', proxyName: meta.name },
      ...CAPABILITIES,
    }
    idByName.set(meta.name, meta.id)
    standalone.push(meta.id)
  }

  const browserExt = state.verge.browser_extension
  if (browserExt?.enabled) {
    const extId = `rec-browser-ext:${browserExt.name}`
    records[extId] = {
      recordId: extId,
      name: browserExt.name,
      type: browserExt.protocol === 'socks5' ? 'Socks5' : 'Http',
      history: [],
      source: { kind: 'core', proxyName: browserExt.name },
      ...CAPABILITIES,
      udp: browserExt.protocol === 'socks5' && browserExt.udp,
    }
    idByName.set(browserExt.name, extId)
    standalone.push(extId)
  }

  const nodeRef = (name: string) => ({
    kind: 'node' as const,
    name,
    recordId: idByName.get(name) ?? 'rec-direct',
  })

  const activeProfile = state.profiles.find(
    (entry) => entry.uid === state.currentProfileUid,
  )
  const savedChains = activeProfile?.proxy_chains ?? {}

  const rawGroups: ProxyGroupState[] = [
    {
      name: 'Proxy',
      type: 'Selector',
      now: state.groupSelection.Proxy ?? 'Tokyo-01',
      hidden: false,
      history: [
        {
          time: nowIso,
          delay: nodeDelays.get(state.groupSelection.Proxy ?? 'Tokyo-01') ?? 42,
        },
      ],
      memberRefs: [
        { kind: 'group', name: 'Auto' },
        nodeRef('HongKong-01'),
        nodeRef('Tokyo-01'),
        nodeRef('Tokyo-02'),
        nodeRef('Singapore-01'),
        nodeRef('Seattle-01'),
        nodeRef('Frankfurt-01'),
        nodeRef('DIRECT'),
      ],
    },
    {
      name: 'Auto',
      type: 'URLTest',
      now: state.groupSelection.Auto ?? 'HongKong-01',
      hidden: false,
      history: [{ time: nowIso, delay: 35 }],
      memberRefs: [
        nodeRef('HongKong-01'),
        nodeRef('Tokyo-01'),
        nodeRef('Tokyo-02'),
        nodeRef('Singapore-01'),
      ],
    },
    {
      name: 'Streaming',
      type: 'Selector',
      now: state.groupSelection.Streaming ?? 'Singapore-01',
      hidden: false,
      history: [{ time: nowIso, delay: 76 }],
      memberRefs: [
        nodeRef('Singapore-01'),
        nodeRef('Tokyo-01'),
        nodeRef('Seattle-01'),
        nodeRef('DIRECT'),
      ],
    },
  ]

  for (const group of rawGroups) {
    const chain = savedChains[group.name]
    if (!chain) continue
    const chainId = `rec-chain:${group.name}`
    const active = group.now === chain.name
    let previous = chain.nodes[0]
    if (active && chain.nodes.length > 2) {
      for (let index = 1; index < chain.nodes.length - 1; index += 1) {
        const hopName = `${chain.name} · ${index}`
        const hopId = `rec-chain-hop:${group.name}:${index}`
        records[hopId] = {
          recordId: hopId,
          name: hopName,
          type: 'Relay',
          history: [],
          source: { kind: 'core', proxyName: hopName },
          dialerProxy: previous,
          ...CAPABILITIES,
        }
        standalone.push(hopId)
        previous = hopName
      }
    }
    records[chainId] = {
      recordId: chainId,
      name: chain.name,
      type: active ? 'ChainActive' : 'Chain',
      history: active ? [{ time: nowIso, delay: 56 }] : [],
      source: { kind: 'core', proxyName: chain.name },
      ...(active && previous ? { dialerProxy: previous } : {}),
      ...CAPABILITIES,
    }
    idByName.set(chain.name, chainId)
    group.memberRefs.unshift({
      kind: 'node',
      name: chain.name,
      recordId: chainId,
    })
  }

  return {
    schemaVersion: 1,
    orderSource: 'runtime',
    providerState: 'ready',
    global: {
      name: 'GLOBAL',
      type: 'Selector',
      now: state.groupSelection.GLOBAL ?? 'Proxy',
      hidden: true,
      history: [],
      members: [
        ...rawGroups.map((g) => ({ kind: 'group' as const, name: g.name })),
        nodeRef('DIRECT'),
        nodeRef('REJECT'),
      ],
      ...CAPABILITIES,
    },
    direct: 'DIRECT',
    groups: rawGroups.map(({ memberRefs, ...group }) => ({
      ...group,
      members: memberRefs,
      ...CAPABILITIES,
    })),
    records,
    standalone,
    providers: [],
  }
}

const buildBaseConfig = () => ({
  port: state.verge.verge_http_enabled ? state.verge.verge_port : 0,
  socksPort: state.verge.verge_socks_enabled ? state.verge.verge_socks_port : 0,
  redirPort: state.verge.verge_redir_enabled ? state.verge.verge_redir_port : 0,
  tproxyPort: state.verge.verge_tproxy_enabled
    ? state.verge.verge_tproxy_port
    : 0,
  mixedPort: state.verge.verge_mixed_port,
  tun: {
    enable: Boolean(state.verge.enable_tun_mode),
    device: 'utun0',
    stack: 'mixed',
    dnsHijack: ['any:53'],
    autoRoute: true,
    autoDetectInterface: true,
    fileDescriptor: 0,
  },
  tuicServer: {
    enable: false,
    listen: '',
    certificate: '',
    privateKey: '',
    echKey: '',
  },
  ssConfig: '',
  vmessConfig: '',
  authentication: null,
  skipAuthPrefixes: null,
  lanAllowedIps: null,
  lanDisallowedIps: null,
  allowLan: state.allowLan,
  bindAddress: state.allowLan ? '*' : '127.0.0.1',
  inboundTfo: false,
  inboundMptcp: false,
  mode: state.clashMode,
  unifiedDelay: state.unifiedDelay,
  logLevel: state.logLevel,
  ipv6: state.ipv6,
  interfaceName: '',
  routingMark: 0,
  geoxUrl: {
    geoIp: '',
    mmdb: '',
    asn: '',
    geoSite: '',
  },
  geoAutoUpdate: false,
  geoUpdateInterval: 24,
  geodataMode: false,
  geodataLoader: 'memconservative',
  geositeMatcher: 'succinct',
  tcpConcurrent: state.tcpConcurrent,
  findProcessMode: 'Strict',
  sniffing: state.sniffing,
  globalUa: 'clash.meta',
  etagSupport: true,
  keepAliveInterval: 15,
  keepAliveIdle: 600,
  disableKeepAlive: false,
})

const SAMPLE_RULES = [
  { type: 'DomainSuffix', index: 0, payload: 'github.com', proxy: 'Proxy', size: 1 },
  { type: 'DomainSuffix', index: 1, payload: 'google.com', proxy: 'Proxy', size: 1 },
  { type: 'DomainSuffix', index: 2, payload: 'youtube.com', proxy: 'Streaming', size: 1 },
  { type: 'DomainSuffix', index: 3, payload: 'apple.com', proxy: 'DIRECT', size: 1 },
  { type: 'DomainSuffix', index: 4, payload: 'cloudflare.com', proxy: 'Auto', size: 1 },
  { type: 'GeoIP', index: 5, payload: 'CN', proxy: 'DIRECT', size: -1 },
  { type: 'Match', index: 6, payload: '', proxy: 'Proxy', size: -1 },
]

let activeConnections: WebConnection[] = [
  {
    id: 'conn-1',
    upload: 12450,
    download: 284120,
    start: new Date(Date.now() - 45_000).toISOString(),
    chains: ['Tokyo-01', 'Proxy'],
    rule: 'DomainSuffix',
    rulePayload: 'github.com',
    metadata: {
      host: 'github.com',
      sourceIP: '127.0.0.1',
      sourcePort: '52410',
      destinationPort: '443',
      network: 'tcp',
      type: 'HTTPS',
      destinationIP: '140.82.121.4',
      process: 'browser',
      processPath: '/usr/bin/browser',
    },
  },
  {
    id: 'conn-2',
    upload: 5210,
    download: 91840,
    start: new Date(Date.now() - 18_000).toISOString(),
    chains: ['DIRECT'],
    rule: 'DomainSuffix',
    rulePayload: 'apple.com',
    metadata: {
      host: 'apple.com',
      sourceIP: '127.0.0.1',
      sourcePort: '52428',
      destinationPort: '443',
      network: 'tcp',
      type: 'HTTPS',
      destinationIP: '17.253.144.10',
      process: 'browser',
      processPath: '/usr/bin/browser',
    },
  },
]

const SAMPLE_LOG_LINES = [
  '2026-12-23 10:00:01 info Start initial compatible provider Proxy',
  '2026-12-23 10:00:02 info Mixed(http+socks) proxy listening at: 127.0.0.1:7897',
  '2026-12-23 10:00:03 info RESTful API listening at: 127.0.0.1:9097',
  '2026-12-23 10:00:05 info [TCP] 127.0.0.1:52410 --> github.com:443 match DomainSuffix(github.com) using Proxy[Tokyo-01]',
]

let nextWsId = 1
const activeWsTimers = new Map<string, ReturnType<typeof setInterval>>()
let upTotal = 184200
let downTotal = 942100

const startWsStream = (command: string, onMessage?: Channel<unknown>) => {
  const id = `web-ws-${nextWsId++}`
  if (!onMessage) return id

  const pushTraffic = () => {
    const up = 2400 + Math.floor(Math.random() * 6400)
    const down = 8500 + Math.floor(Math.random() * 24000)
    upTotal += up
    downTotal += down
    onMessage.onmessage({ up, down, upTotal, downTotal })
  }

  const pushMemory = () => {
    onMessage.onmessage({
      inuse: 38 * 1024 * 1024 + Math.floor(Math.random() * 2 * 1024 * 1024),
      oslimit: 0,
    })
  }

  const pushConnections = () => {
    onMessage.onmessage({
      downloadTotal: downTotal,
      uploadTotal: upTotal,
      connections: activeConnections,
    })
  }

  const pushConnectionsCount = () => {
    onMessage.onmessage({ count: activeConnections.length })
  }

  const pushLog = () => {
    onMessage.onmessage({
      type: 'info',
      payload: `[TCP] 127.0.0.1:52410 --> github.com:443 using ${state.groupSelection.Proxy ?? 'Tokyo-01'}`,
    })
  }

  if (command === 'ws_traffic') {
    queueMicrotask(pushTraffic)
    activeWsTimers.set(id, setInterval(pushTraffic, 1000))
  } else if (command === 'ws_memory') {
    queueMicrotask(pushMemory)
    activeWsTimers.set(id, setInterval(pushMemory, 2000))
  } else if (command === 'ws_connections') {
    queueMicrotask(pushConnections)
    activeWsTimers.set(id, setInterval(pushConnections, 2000))
  } else if (command === 'ws_connections_count') {
    queueMicrotask(pushConnectionsCount)
    activeWsTimers.set(id, setInterval(pushConnectionsCount, 2000))
  } else if (command === 'ws_logs') {
    queueMicrotask(pushLog)
  }

  return id
}

const stopWsStream = (id?: string) => {
  if (!id) return
  const timer = activeWsTimers.get(id)
  if (timer) {
    clearInterval(timer)
    activeWsTimers.delete(id)
  }
}

const clearAllWsStreams = () => {
  for (const timer of activeWsTimers.values()) clearInterval(timer)
  activeWsTimers.clear()
}

const getStringArg = (args: InvokeArgs, key: string): string =>
  typeof args?.[key] === 'string' ? (args[key] as string) : ''

const handleCommand = async (cmd: string, args?: InvokeArgs): Promise<unknown> => {
  switch (cmd) {
    case 'get_verge_config':
      return { ...state.verge }
    case 'patch_verge_config': {
      const payload = (args?.payload ?? {}) as Record<string, unknown>
      state.verge = { ...state.verge, ...payload }
      saveState()
      void emit('verge://refresh-verge-config', null)
      return null
    }
    case 'get_profiles':
      return { current: state.currentProfileUid, items: [...state.profiles] }
    case 'patch_profiles_config': {
      const profiles = args?.profiles as { current?: string | null } | undefined
      if (profiles?.current !== undefined) {
        state.currentProfileUid = profiles.current
        saveState()
        void emit('verge://refresh-profiles', null)
      }
      return { status: 'valid' }
    }
    case 'create_profile': {
      const item = (args?.item ?? {}) as Record<string, unknown>
      const uid = `web-profile-${Date.now()}`
      const fileData =
        typeof args?.fileData === 'string' ? args.fileData : DEFAULT_YAML
      const entry: ProfileEntry = {
        uid,
        type: typeof item.type === 'string' ? item.type : 'local',
        name: typeof item.name === 'string' && item.name.trim() ? item.name : 'New Profile',
        file: `${uid}.yaml`,
        desc: typeof item.desc === 'string' ? item.desc : '',
        url: typeof item.url === 'string' ? item.url : '',
        selected: [],
        proxy_chains: {},
        updated: Math.floor(Date.now() / 1000),
        option: {
          update_interval: 0,
          allow_auto_update: false,
          merge: null,
          script: null,
          rules: null,
          proxies: null,
          groups: null,
          ...((item.option as Record<string, unknown> | undefined) ?? {}),
        },
      }
      state.profiles.push(entry)
      state.profileFiles[uid] = fileData
      saveState()
      void emit('verge://refresh-profiles', null)
      return null
    }
    case 'import_profile': {
      const url = getStringArg(args, 'url')
      const uid = `web-profile-${Date.now()}`
      state.profiles.push({
        uid,
        type: 'remote',
        name: url ? new URL(url).hostname : 'Imported Profile',
        file: `${uid}.yaml`,
        desc: 'Imported in browser preview',
        url,
        selected: [],
        proxy_chains: {},
        updated: Math.floor(Date.now() / 1000),
        option: {
          update_interval: 0,
          allow_auto_update: false,
          merge: null,
          script: null,
          rules: null,
          proxies: null,
          groups: null,
        },
      })
      state.profileFiles[uid] = DEFAULT_YAML
      saveState()
      void emit('verge://refresh-profiles', null)
      return null
    }
    case 'patch_profile': {
      const index = getStringArg(args, 'index')
      const patch = (args?.profile ?? {}) as Partial<ProfileEntry>
      state.profiles = state.profiles.map((entry) =>
        entry.uid === index
          ? {
              ...entry,
              name: patch.name ?? entry.name,
              desc: patch.desc ?? entry.desc,
              url: patch.url ?? entry.url,
              updated: Math.floor(Date.now() / 1000),
              option: patch.option ? { ...entry.option, ...patch.option } : entry.option,
            }
          : entry,
      )
      saveState()
      void emit('verge://refresh-profiles', null)
      return null
    }
    case 'delete_profile': {
      const index = getStringArg(args, 'index')
      state.profiles = state.profiles.filter((entry) => entry.uid !== index)
      delete state.profileFiles[index]
      if (state.currentProfileUid === index) {
        state.currentProfileUid = state.profiles[0]?.uid ?? null
      }
      saveState()
      void emit('verge://refresh-profiles', null)
      return null
    }
    case 'reorder_profile': {
      const activeId = getStringArg(args, 'activeId')
      const overId = getStringArg(args, 'overId')
      const fromIndex = state.profiles.findIndex((p) => p.uid === activeId)
      const toIndex = state.profiles.findIndex((p) => p.uid === overId)
      if (fromIndex !== -1 && toIndex !== -1) {
        const [moved] = state.profiles.splice(fromIndex, 1)
        state.profiles.splice(toIndex, 0, moved)
        saveState()
        void emit('verge://refresh-profiles', null)
      }
      return null
    }
    case 'update_profile':
    case 'view_profile':
      return null
    case 'enhance_profiles':
      return { status: 'valid' }
    case 'read_profile_file': {
      const index = getStringArg(args, 'index')
      return state.profileFiles[index] ?? DEFAULT_YAML
    }
    case 'save_profile_file': {
      const index = getStringArg(args, 'index')
      const fileData = args?.fileData
      if (typeof fileData === 'string') {
        state.profileFiles[index] = fileData
        saveState()
      }
      return { status: 'valid' }
    }
    case 'get_next_update_time':
      return null
    case 'get_proxy_view':
      return buildProxyView()
    case 'switch_proxy_node': {
      const groupName = getStringArg(args, 'groupName')
      const proxyName = getStringArg(args, 'proxyName')
      if (groupName && proxyName) {
        state.groupSelection[groupName] = proxyName
        saveState()
        void emit('verge://refresh-proxy-config', null)
      }
      return null
    }
    case 'set_proxy_chain': {
      const profileUid = getStringArg(args, 'profileUid')
      const groupNames = Array.isArray(args?.groupNames)
        ? (args.groupNames as string[])
        : []
      const action = args?.action as
        | { connect: string[] }
        | 'disconnect'
        | 'delete'
        | 'clearUnused'
        | undefined
      const profile = state.profiles.find((entry) => entry.uid === profileUid)
      const deleted: string[] = []
      if (profile && action) {
        const browserExt = state.verge.browser_extension
        for (const groupName of groupNames) {
          const saved = profile.proxy_chains[groupName]
          const current = state.groupSelection[groupName] ?? null
          const active = !!saved && current === saved.name
          const previous = active ? saved.previous : current
          if (typeof action === 'object' && Array.isArray(action.connect)) {
            const nodes = action.connect
            if (nodes.length < 2) {
              throw new Error('A chain needs at least two nodes')
            }
            if (browserExt?.enabled && browserExt.terminal_only) {
              const extIndex = nodes.indexOf(browserExt.name)
              if (extIndex !== -1 && extIndex + 1 !== nodes.length) {
                throw new Error('Browser extension node must be the terminal hop')
              }
            }
            const name = `🔗\u2009${nodes.join(' → ')} 〔${groupName}〕`
            profile.proxy_chains[groupName] = {
              name,
              nodes: [...nodes],
              previous,
            }
            state.groupSelection[groupName] = name
          } else if (action === 'disconnect') {
            if (saved && active) {
              state.groupSelection[groupName] = previous ?? 'DIRECT'
            }
          } else if (action === 'delete') {
            if (saved) {
              delete profile.proxy_chains[groupName]
              deleted.push(groupName)
              if (active) {
                state.groupSelection[groupName] = previous ?? 'DIRECT'
              }
            }
          } else if (action === 'clearUnused') {
            if (saved && !active) {
              delete profile.proxy_chains[groupName]
              deleted.push(groupName)
            }
          }
        }
        saveState()
        void emit('verge://refresh-profiles', null)
        void emit('verge://refresh-proxy-config', null)
      }
      return deleted
    }
    case 'get_clash_info':
      return {
        mixed_port: state.verge.verge_mixed_port,
        socks_port: state.verge.verge_socks_enabled
          ? state.verge.verge_socks_port
          : 0,
        port: state.verge.verge_http_enabled ? state.verge.verge_port : 0,
        server: '127.0.0.1:9097',
        secret: null,
      }
    case 'get_clash_mode':
      return state.clashMode
    case 'patch_clash_mode': {
      const mode = getStringArg(args, 'payload')
      if (mode === 'rule' || mode === 'global' || mode === 'direct') {
        state.clashMode = mode
        saveState()
        void emit('verge://refresh-clash-config', null)
      }
      return null
    }
    case 'patch_clash_config': {
      const payload = (args?.payload ?? {}) as Record<string, unknown>
      if (typeof payload['allow-lan'] === 'boolean') state.allowLan = payload['allow-lan']
      if (typeof payload.ipv6 === 'boolean') state.ipv6 = payload.ipv6
      if (typeof payload['unified-delay'] === 'boolean')
        state.unifiedDelay = payload['unified-delay']
      if (typeof payload['tcp-concurrent'] === 'boolean')
        state.tcpConcurrent = payload['tcp-concurrent']
      if (typeof payload.mode === 'string') {
        const lower = payload.mode.toLowerCase()
        if (lower === 'rule' || lower === 'global' || lower === 'direct') {
          state.clashMode = lower
        }
      }
      if (typeof payload['mixed-port'] === 'number') {
        state.verge.verge_mixed_port = payload['mixed-port']
      }
      saveState()
      void emit('verge://refresh-clash-config', null)
      return null
    }
    case 'get_runtime_config': {
      const proxies: Array<Record<string, unknown>> = NODE_META.map((meta) => ({
        name: meta.name,
        type: meta.type.toLowerCase(),
      }))
      const browserExt = state.verge.browser_extension
      if (browserExt?.enabled) {
        proxies.push({
          name: browserExt.name,
          type: browserExt.protocol,
          server: browserExt.server,
          port: browserExt.port,
          ...(browserExt.protocol === 'socks5' ? { udp: browserExt.udp } : {}),
          ...(browserExt.tls ? { tls: true } : {}),
        })
      }
      return {
        'mixed-port': state.verge.verge_mixed_port,
        mode: state.clashMode,
        'allow-lan': state.allowLan,
        ipv6: state.ipv6,
        'log-level': state.logLevel.toLowerCase(),
        proxies,
      }
    }
    case 'get_runtime_yaml':
      return (
        state.profileFiles[state.currentProfileUid ?? 'web-profile-default'] ??
        DEFAULT_YAML
      )
    case 'get_runtime_logs':
      return {}
    case 'get_clash_logs':
      return SAMPLE_LOG_LINES
    case 'get_runtime_state':
      return {
        mode: 'Sidecar',
        service: 'ready',
        serviceUnavailableReason: null,
        pendingAction: null,
        sidecarAllowed: true,
        isAdmin: false,
        opInFlight: false,
        serviceUsable: true,
        tunCapable: false,
        serviceNeedsAttention: false,
      }
    case 'get_pending_failures':
      return []
    case 'get_sidecar_failure':
      return { revision: 0, detail: null }
    case 'get_core_startup_error':
      return null
    case 'take_dns_override_notice':
    case 'take_service_repair_notice':
    case 'take_core_fallback_notice':
      return false
    case 'take_service_fallback_notice':
    case 'take_service_owner_notice':
    case 'take_discarded_keys_notice':
      return null
    case 'get_sys_proxy':
      return {
        enable: Boolean(state.verge.enable_system_proxy),
        server: `${state.verge.proxy_host}:${state.verge.verge_mixed_port}`,
        bypass: String(state.verge.system_proxy_bypass ?? ''),
      }
    case 'get_auto_proxy':
      return { enable: Boolean(state.verge.proxy_auto_config), url: '' }
    case 'get_embedded_server_port':
      return 3000
    case 'get_system_info':
      return { system_name: 'Web Preview', system_version: 'Browser Sandbox' }
    case 'get_app_uptime':
      return Date.now() - APP_STARTED_AT
    case 'get_app_dir':
      return '/web-preview'
    case 'get_network_interfaces':
      return ['eth0', 'lo']
    case 'get_network_interfaces_info':
      return [
        {
          name: 'eth0',
          addr: [{ V4: { ip: '192.168.1.10' } }],
          mac_addr: '00:00:00:00:00:00',
        },
      ]
    case 'get_system_hostname':
      return 'browser-preview'
    case 'tailscale_route_conflicts':
      return []
    case 'probe_listener':
      return { status: 'available' }
    case 'save_proxy_ports': {
      const settings = args?.settings as
        | {
            mixedPort: number
            socks: { enabled: boolean; port: number }
            http: { enabled: boolean; port: number }
            redir: { enabled: boolean; port: number }
            tproxy: { enabled: boolean; port: number }
          }
        | undefined
      if (settings) {
        state.verge.verge_mixed_port = settings.mixedPort
        state.verge.verge_socks_enabled = settings.socks.enabled
        state.verge.verge_socks_port = settings.socks.port
        state.verge.verge_http_enabled = settings.http.enabled
        state.verge.verge_port = settings.http.port
        state.verge.verge_redir_enabled = settings.redir.enabled
        state.verge.verge_redir_port = settings.redir.port
        state.verge.verge_tproxy_enabled = settings.tproxy.enabled
        state.verge.verge_tproxy_port = settings.tproxy.port
        saveState()
        void emit('verge://refresh-verge-config', null)
      }
      return { status: 'saved' }
    }
    case 'is_clash_core_installed':
      return true
    case 'change_clash_core':
      return null
    case 'upgrade_clash_core':
      return { upgraded: false }
    case 'download_clash_core':
      return false
    case 'install_service':
    case 'reinstall_service':
    case 'repair_service':
      return { status: 'installed' }
    case 'test_delay':
      return 38 + Math.floor(Math.random() * 85)
    case 'get_dns_config_content':
      return null
    case 'validate_dns_config':
      return { status: 'valid' }
    case 'set_dns_override':
      return { status: 'applied' }
    case 'list_local_backup':
      return [...state.localBackups]
    case 'create_local_backup':
      state.localBackups.unshift({
        filename: `backup-${Date.now()}.zip`,
        path: '/web-preview/backups',
        last_modified: new Date().toISOString(),
        content_length: 1024,
      })
      saveState()
      return null
    case 'delete_local_backup': {
      const filename = getStringArg(args, 'filename')
      state.localBackups = state.localBackups.filter(
        (b) => b.filename !== filename,
      )
      saveState()
      return null
    }
    case 'list_webdav_backup':
      return []
    case 'save_webdav_config':
      state.webdavConfig = {
        url: getStringArg(args, 'url'),
        username: getStringArg(args, 'username'),
      }
      saveState()
      return null
    case 'get_unlock_items':
      return state.unlockItems.map((item) => ({ ...item }))
    case 'check_media_unlock': {
      const channel = args?.onComplete as Channel<unknown> | undefined
      const now = new Date().toLocaleTimeString()
      state.unlockItems = state.unlockItems.map((item) => {
        const updated = {
          ...item,
          status: item.name === 'Bahamut' ? 'No' : 'Yes',
          region: item.name === 'Bahamut' ? null : 'US',
          check_time: now,
        }
        channel?.onmessage(updated)
        return updated
      })
      saveState()
      return state.unlockItems.map((item) => ({ ...item }))
    }
    case 'check_media_unlock_item': {
      const name = getStringArg(args, 'name')
      const updated = {
        name,
        status: name === 'Bahamut' ? 'No' : 'Yes',
        region: name === 'Bahamut' ? null : 'US',
        check_time: new Date().toLocaleTimeString(),
      }
      state.unlockItems = state.unlockItems.map((item) =>
        item.name === name ? updated : item,
      )
      saveState()
      return updated
    }
    case 'install_update':
      return 'cancelled'
    case 'copy_icon_file':
    case 'download_icon_cache':
      return ''
    case 'plugin:mihomo|get_version':
      return { meta: true, version: 'v1.19.10 (web preview)' }
    case 'plugin:mihomo|get_base_config':
      return buildBaseConfig()
    case 'plugin:mihomo|patch_base_config': {
      const data = (args?.data ?? {}) as Record<string, unknown>
      if (typeof data.mode === 'string') {
        const lower = data.mode.toLowerCase()
        if (lower === 'rule' || lower === 'global' || lower === 'direct') {
          state.clashMode = lower
        }
      }
      if (typeof data['allow-lan'] === 'boolean') state.allowLan = data['allow-lan']
      if (typeof data['log-level'] === 'string') {
        state.logLevel = data['log-level'].toUpperCase() as PreviewState['logLevel']
      }
      saveState()
      void emit('verge://refresh-clash-config', null)
      return null
    }
    case 'plugin:mihomo|get_rules':
      return { rules: SAMPLE_RULES }
    case 'plugin:mihomo|get_rule_providers':
      return { providers: {} }
    case 'plugin:mihomo|get_proxy_providers':
      return { providers: {} }
    case 'plugin:mihomo|get_proxies':
      return { proxies: {} }
    case 'plugin:mihomo|get_groups':
      return { groups: [] }
    case 'plugin:mihomo|get_connections':
      return {
        downloadTotal: downTotal,
        uploadTotal: upTotal,
        connections: activeConnections,
      }
    case 'plugin:mihomo|close_connection': {
      const connectionId = getStringArg(args, 'connectionId')
      activeConnections = activeConnections.filter((c) => c.id !== connectionId)
      return null
    }
    case 'plugin:mihomo|close_all_connections':
      activeConnections = []
      return null
    case 'plugin:mihomo|delay_proxy_by_name':
    case 'plugin:mihomo|healthcheck_node_in_provider': {
      const proxyName = getStringArg(args, 'proxyName')
      const delay = 25 + Math.floor(Math.random() * 140)
      if (proxyName) nodeDelays.set(proxyName, delay)
      return { delay }
    }
    case 'plugin:mihomo|delay_group': {
      const result: Record<string, number> = {}
      for (const [name, delay] of nodeDelays.entries()) {
        if (delay > 0) result[name] = delay
      }
      return result
    }
    case 'plugin:mihomo|select_node_for_group': {
      const groupName = getStringArg(args, 'groupName')
      const node = getStringArg(args, 'node')
      if (groupName && node) {
        state.groupSelection[groupName] = node
        saveState()
      }
      return null
    }
    case 'plugin:mihomo|ws_traffic':
      return startWsStream('ws_traffic', args?.onMessage as Channel<unknown>)
    case 'plugin:mihomo|ws_memory':
      return startWsStream('ws_memory', args?.onMessage as Channel<unknown>)
    case 'plugin:mihomo|ws_connections':
      return startWsStream('ws_connections', args?.onMessage as Channel<unknown>)
    case 'plugin:mihomo|ws_connections_count':
      return startWsStream(
        'ws_connections_count',
        args?.onMessage as Channel<unknown>,
      )
    case 'plugin:mihomo|ws_logs':
      return startWsStream('ws_logs', args?.onMessage as Channel<unknown>)
    case 'plugin:mihomo|ws_disconnect':
      stopWsStream(getStringArg(args, 'id'))
      return null
    case 'plugin:mihomo|clear_all_ws_connections':
      clearAllWsStreams()
      return null
    default:
      return null
  }
}

export async function invoke<T>(
  cmd: string,
  args?: InvokeArgs,
  _options?: InvokeOptions,
): Promise<T> {
  return (await handleCommand(cmd, args)) as T
}
