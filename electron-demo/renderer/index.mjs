const bridge = window.cvrElectron
const statusEl = document.getElementById('bridge-status')
const outputEl = document.getElementById('output')

const print = (label, data) => {
  if (outputEl) {
    outputEl.textContent = `${label}\n${JSON.stringify(data, null, 2)}`
  }
}

if (statusEl) {
  statusEl.textContent = bridge
    ? `Connected to ${bridge.runtime} (contextIsolation=${bridge.security.contextIsolation}, sandbox=${bridge.security.sandbox})`
    : 'Preload bridge unavailable (opened outside Electron context).'
}

const bind = (id, handler) => {
  document.getElementById(id)?.addEventListener('click', () => {
    if (!bridge) {
      print('NO_BRIDGE', { message: 'window.cvrElectron is not exposed.' })
      return
    }
    void handler(bridge)
  })
}

bind('btn-runtime', async (api) => {
  print('get_runtime_state', await api.invoke('get_runtime_state'))
})

bind('btn-meta', async (api) => {
  print('get_electron_demo_meta', await api.invoke('get_electron_demo_meta'))
})

bind('btn-blocked', async (api) => {
  print(
    'blocked_command_probe',
    await api.invoke('shell_exec_forbidden', { cmd: 'whoami' }),
  )
})

bind('btn-stream', (api) => {
  const chunks = []
  const close = api.openStream('heartbeat', {}, (data) => {
    chunks.push(data)
    print('stream_probe', chunks)
    if (chunks.length >= 3) close()
  })
})
