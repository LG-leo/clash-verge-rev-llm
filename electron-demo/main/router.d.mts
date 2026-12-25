import type { IpcEnvelope, SidecarState } from '../shared/contract.mjs'

export interface SidecarSnapshot {
  mode: 'Sidecar' | 'NotRunning'
  service: SidecarState
  serviceUnavailableReason: string | null
  pendingAction: null
  sidecarAllowed: boolean
  isAdmin: boolean
  opInFlight: boolean
  serviceUsable: boolean
  tunCapable: boolean
  serviceNeedsAttention: boolean
  uptimeMs: number
}

export class SidecarSupervisor {
  state: SidecarState
  startedAt: number
  selectedGroupNodes: Record<string, string>
  vergeConfig: Record<string, unknown>
  constructor()
  start(): SidecarSnapshot
  stop(): SidecarSnapshot
  getSnapshot(): SidecarSnapshot
}

export interface IpcRequest {
  command: string
  payload?: Record<string, unknown>
}

export function createIpcRouter(
  supervisor: SidecarSupervisor,
  emitEvent?: (event: string, payload: unknown) => void,
): {
  handleInvoke(
    senderUrl: string,
    request: IpcRequest,
  ): Promise<IpcEnvelope<unknown>>
}
