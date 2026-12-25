export const ELECTRON_BRIDGE_GLOBAL = 'cvrElectron'

export const ELECTRON_SECURITY_BASELINE = Object.freeze({
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  webSecurity: true,
  allowRunningInsecureContent: false,
})

export const ALLOWED_IPC_ORIGINS = Object.freeze([
  'app://cvr-electron-demo',
  'file://',
  'http://127.0.0.1:3000',
  'http://localhost:3000',
])

export const ELECTRON_IPC_CHANNELS = Object.freeze({
  invoke: 'cvr:invoke',
  event: 'cvr:event',
  streamOpen: 'cvr:stream:open',
  streamData: 'cvr:stream:data',
  streamClose: 'cvr:stream:close',
})

export const ELECTRON_ALLOWLIST_COMMANDS = Object.freeze([
  'get_runtime_state',
  'get_verge_config',
  'patch_verge_config',
  'get_profiles',
  'get_proxy_view',
  'switch_proxy_node',
  'get_clash_info',
  'test_delay',
  'get_electron_demo_meta',
])

export const ELECTRON_EVENT_CHANNELS = Object.freeze([
  'verge://refresh-clash-config',
  'verge://refresh-verge-config',
  'verge://refresh-profiles',
  'verge://refresh-proxy-config',
  'verge://notice-message',
  'profile-changed',
  'verge://timer-updated',
  'profile-update-started',
  'profile-update-completed',
  'verge://run-state-changed',
  'verge://pending-failures-changed',
])

export const SIDECAR_LIFECYCLE_STATES = Object.freeze([
  'stopped',
  'starting',
  'ready',
  'degraded',
  'stopping',
])

const ALLOWED_COMMAND_SET = new Set(ELECTRON_ALLOWLIST_COMMANDS)
const ALLOWED_EVENT_SET = new Set(ELECTRON_EVENT_CHANNELS)

export const isAllowedCommand = (command) =>
  typeof command === 'string' && ALLOWED_COMMAND_SET.has(command)

export const isAllowedEvent = (event) =>
  typeof event === 'string' && ALLOWED_EVENT_SET.has(event)

export const isAllowedSenderOrigin = (senderUrl) => {
  if (typeof senderUrl !== 'string' || !senderUrl.trim()) return false
  return ALLOWED_IPC_ORIGINS.some((prefix) => senderUrl.startsWith(prefix))
}

export const createErrorEnvelope = (code, message) => ({
  ok: false,
  error: {
    code,
    message,
  },
})

export const createSuccessEnvelope = (data) => ({
  ok: true,
  data,
})

export const ARCHITECTURE_MATRIX = Object.freeze([
  {
    id: 'ipc-contract',
    dimension: 'IPC 契约与类型安全',
    tauri: 'tauri-specta 自动生成 bindings.ts（94 命令 / 11 事件 / 3 Channel）',
    electron: 'contextBridge + ipcMain.handle + 显式 allowlist 与共享 schema',
    status: 'compatible',
    risk: 'medium',
    note: '需在 Electron 侧自建命令白名单与契约校验器，防止裸 ipcRenderer 泄漏。',
  },
  {
    id: 'streaming',
    dimension: '流式通道 (Channel / WS)',
    tauri: '原生 Channel<T> 支撑下载进度与解锁检测流',
    electron: 'MessagePort / ipcRenderer 流事件包装，需自行维护背压与释放',
    status: 'adapted',
    risk: 'medium',
    note: 'install_update、download_clash_core、check_media_unlock 均依赖 Channel 流。',
  },
  {
    id: 'transport-boundary',
    dimension: '前端传输层解耦',
    tauri: '部分页面与 hooks 直接引入 @tauri-apps/* 与 tauri-plugin-mihomo-api',
    electron: '需统一收敛至 services 层 adapter，才能零改动切换运行时',
    status: 'gap',
    risk: 'high',
    note: '实际迁移工作量主要集中在收敛 services/ 之外的直接导入。',
  },
  {
    id: 'sidecar-core',
    dimension: 'Mihomo 内核与系统权限',
    tauri: 'Rust src-tauri 管理 Sidecar/Service/TUN 提权与 17 个领域 crate',
    electron: '主进程 spawn Sidecar，或保留 Rust Helper Service 通过本机 IPC 通信',
    status: 'gap',
    risk: 'high',
    note: '若完全重写 Rust 领域层成本极高；更务实的是保留核心服务仅验证 UI 宿主。',
  },
  {
    id: 'dsh-runtime',
    dimension: 'DeepSeek Harness 扩展宿主',
    tauri: '需跨进程拉起 Node/MCP 工具进程并处理多平台 stdio',
    electron: '主进程原生拥有 Node.js 运行时，MCP / Harness Hook 集成链路更短',
    status: 'advantage',
    risk: 'low',
    note: 'Electron 在本地 Node 子进程、stdio 桥接与插件调试体验上具有天然优势。',
  },
  {
    id: 'footprint',
    dimension: '包体积与常驻内存',
    tauri: '复用系统 WebView，安装包小、空载内存低',
    electron: '内置 Chromium，包体积与双进程内存基线显著上升',
    status: 'tradeoff',
    risk: 'medium',
    note: '常驻托盘类代理工具对后台内存与冷启动敏感，需纳入实测基准。',
  },
  {
    id: 'security',
    dimension: '渲染进程安全隔离',
    tauri: 'Capability ACL 精细控制每个窗口的命令与文件权限',
    electron: '强制 contextIsolation + sandbox + nodeIntegration:false + sender 校验',
    status: 'verified',
    risk: 'low',
    note: '已在本 demo 的 main/preload 中通过静态安全不变量校验。',
  },
])
