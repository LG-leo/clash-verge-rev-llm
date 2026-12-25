export type SidecarState =
  | 'stopped'
  | 'starting'
  | 'ready'
  | 'degraded'
  | 'stopping'

export type ElectronAllowedCommand =
  | 'get_runtime_state'
  | 'get_verge_config'
  | 'patch_verge_config'
  | 'get_profiles'
  | 'get_proxy_view'
  | 'switch_proxy_node'
  | 'get_clash_info'
  | 'test_delay'
  | 'get_electron_demo_meta'

export type ElectronEventChannel =
  | 'verge://refresh-clash-config'
  | 'verge://refresh-verge-config'
  | 'verge://refresh-profiles'
  | 'verge://refresh-proxy-config'
  | 'verge://notice-message'
  | 'profile-changed'
  | 'verge://timer-updated'
  | 'profile-update-started'
  | 'profile-update-completed'
  | 'verge://run-state-changed'
  | 'verge://pending-failures-changed'

export type IpcEnvelope<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } }

export interface ElectronSecurityBaseline {
  readonly contextIsolation: true
  readonly nodeIntegration: false
  readonly sandbox: true
  readonly webSecurity: true
  readonly allowRunningInsecureContent: false
}

export interface ArchitectureMatrixEntry {
  readonly id: string
  readonly dimension: string
  readonly tauri: string
  readonly electron: string
  readonly status: 'compatible' | 'adapted' | 'gap' | 'advantage' | 'tradeoff' | 'verified'
  readonly risk: 'low' | 'medium' | 'high'
  readonly note: string
}

export interface CvrElectronBridge {
  readonly runtime: 'electron-demo'
  readonly security: ElectronSecurityBaseline
  invoke<T = unknown>(
    command: ElectronAllowedCommand,
    payload?: Record<string, unknown>,
  ): Promise<IpcEnvelope<T>>
  subscribe(
    event: ElectronEventChannel,
    listener: (payload: unknown) => void,
  ): () => void
  openStream(
    channel: string,
    payload: Record<string, unknown>,
    onData: (chunk: unknown) => void,
  ): () => void
}

export const ELECTRON_BRIDGE_GLOBAL: 'cvrElectron'
export const ELECTRON_SECURITY_BASELINE: ElectronSecurityBaseline
export const ALLOWED_IPC_ORIGINS: readonly string[]
export const ELECTRON_IPC_CHANNELS: {
  readonly invoke: 'cvr:invoke'
  readonly event: 'cvr:event'
  readonly streamOpen: 'cvr:stream:open'
  readonly streamData: 'cvr:stream:data'
  readonly streamClose: 'cvr:stream:close'
}
export const ELECTRON_ALLOWLIST_COMMANDS: readonly ElectronAllowedCommand[]
export const ELECTRON_EVENT_CHANNELS: readonly ElectronEventChannel[]
export const SIDECAR_LIFECYCLE_STATES: readonly SidecarState[]
export const ARCHITECTURE_MATRIX: readonly ArchitectureMatrixEntry[]

export function isAllowedCommand(command: string): command is ElectronAllowedCommand
export function isAllowedEvent(event: string): event is ElectronEventChannel
export function isAllowedSenderOrigin(senderUrl: string): boolean
export function createErrorEnvelope(code: string, message: string): IpcEnvelope<never>
export function createSuccessEnvelope<T>(data: T): IpcEnvelope<T>
