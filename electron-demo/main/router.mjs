import {
  createErrorEnvelope,
  createSuccessEnvelope,
  ELECTRON_SECURITY_BASELINE,
  isAllowedCommand,
  isAllowedSenderOrigin,
} from '../shared/contract.mjs'

export class SidecarSupervisor {
  constructor() {
    this.state = 'stopped'
    this.startedAt = Date.now()
    this.selectedGroupNodes = {
      Proxy: 'Tokyo-01',
      Streaming: 'Singapore-01',
    }
    this.vergeConfig = {
      language: 'zh',
      theme_mode: 'system',
      verge_mixed_port: 7897,
      enable_system_proxy: false,
      enable_tun_mode: false,
    }
  }

  start() {
    this.state = 'starting'
    this.state = 'ready'
    return this.getSnapshot()
  }

  stop() {
    this.state = 'stopping'
    this.state = 'stopped'
    return this.getSnapshot()
  }

  getSnapshot() {
    return {
      mode: this.state === 'ready' ? 'Sidecar' : 'NotRunning',
      service: this.state,
      serviceUnavailableReason: null,
      pendingAction: null,
      sidecarAllowed: true,
      isAdmin: false,
      opInFlight: false,
      serviceUsable: this.state === 'ready',
      tunCapable: false,
      serviceNeedsAttention: false,
      uptimeMs: Date.now() - this.startedAt,
    }
  }
}

export const createIpcRouter = (supervisor, emitEvent) => {
  const handleInvoke = async (senderUrl, request) => {
    if (!isAllowedSenderOrigin(senderUrl)) {
      return createErrorEnvelope(
        'UNTRUSTED_ORIGIN',
        `Rejected IPC call from untrusted origin: ${String(senderUrl)}`,
      )
    }

    const command = request?.command
    const payload =
      request?.payload && typeof request.payload === 'object'
        ? request.payload
        : {}

    if (!isAllowedCommand(command)) {
      return createErrorEnvelope(
        'COMMAND_NOT_ALLOWED',
        `Command is not in the Electron demo allowlist: ${String(command)}`,
      )
    }

    switch (command) {
      case 'get_runtime_state':
        return createSuccessEnvelope(supervisor.getSnapshot())
      case 'get_verge_config':
        return createSuccessEnvelope({ ...supervisor.vergeConfig })
      case 'patch_verge_config': {
        supervisor.vergeConfig = {
          ...supervisor.vergeConfig,
          ...payload,
        }
        emitEvent?.('verge://refresh-verge-config', null)
        return createSuccessEnvelope({ ...supervisor.vergeConfig })
      }
      case 'get_profiles':
        return createSuccessEnvelope({
          current: 'electron-demo-default',
          items: [
            {
              uid: 'electron-demo-default',
              name: 'Electron Architecture Verification Profile',
              type: 'local',
            },
          ],
        })
      case 'get_proxy_view':
        return createSuccessEnvelope({
          schemaVersion: 1,
          orderSource: 'runtime',
          providerState: 'ready',
          direct: 'DIRECT',
          groups: [
            {
              name: 'Proxy',
              type: 'Selector',
              now: supervisor.selectedGroupNodes.Proxy,
              members: ['Tokyo-01', 'Singapore-01', 'DIRECT'],
            },
          ],
        })
      case 'switch_proxy_node': {
        const groupName =
          typeof payload.groupName === 'string' ? payload.groupName : ''
        const proxyName =
          typeof payload.proxyName === 'string' ? payload.proxyName : ''
        if (!groupName || !proxyName) {
          return createErrorEnvelope(
            'INVALID_PAYLOAD',
            'groupName and proxyName are required strings',
          )
        }
        supervisor.selectedGroupNodes[groupName] = proxyName
        emitEvent?.('verge://refresh-proxy-config', null)
        return createSuccessEnvelope({ groupName, proxyName })
      }
      case 'get_clash_info':
        return createSuccessEnvelope({
          mixed_port: supervisor.vergeConfig.verge_mixed_port,
          socks_port: 0,
          port: 0,
          server: '127.0.0.1:9097',
          secret: null,
        })
      case 'test_delay':
        return createSuccessEnvelope({
          url: typeof payload.url === 'string' ? payload.url : '',
          delayMs: 42,
        })
      case 'get_electron_demo_meta':
        return createSuccessEnvelope({
          host: 'electron-main-demo',
          security: ELECTRON_SECURITY_BASELINE,
          supervisorState: supervisor.state,
        })
      default:
        return createErrorEnvelope('UNHANDLED_COMMAND', String(command))
    }
  }

  return { handleInvoke }
}
