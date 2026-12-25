import assert from 'node:assert/strict'
import test from 'node:test'

import { createIpcRouter, SidecarSupervisor } from './main/router.mjs'
import {
  isAllowedCommand,
  isAllowedEvent,
  isAllowedSenderOrigin,
} from './shared/contract.mjs'

test('allowlist accepts known commands and rejects arbitrary names', () => {
  assert.equal(isAllowedCommand('get_runtime_state'), true)
  assert.equal(isAllowedCommand('switch_proxy_node'), true)
  assert.equal(isAllowedCommand('shell_exec_forbidden'), false)
  assert.equal(isAllowedCommand(''), false)
})

test('event allowlist accepts VergeEventPayloads entries only', () => {
  assert.equal(isAllowedEvent('verge://refresh-verge-config'), true)
  assert.equal(isAllowedEvent('profile-changed'), true)
  assert.equal(isAllowedEvent('evil://arbitrary'), false)
})

test('sender origin validator blocks untrusted URLs', () => {
  assert.equal(isAllowedSenderOrigin('app://cvr-electron-demo/index.html'), true)
  assert.equal(isAllowedSenderOrigin('http://127.0.0.1:3000/ai'), true)
  assert.equal(isAllowedSenderOrigin('https://attacker.example/evil'), false)
  assert.equal(isAllowedSenderOrigin(''), false)
})

test('IPC router enforces origin, allowlist, state updates, and event emission', async () => {
  const supervisor = new SidecarSupervisor()
  supervisor.start()
  const events = []
  const router = createIpcRouter(supervisor, (event, payload) => {
    events.push({ event, payload })
  })

  const untrusted = await router.handleInvoke('https://evil.example', {
    command: 'get_runtime_state',
  })
  assert.equal(untrusted.ok, false)
  assert.equal(untrusted.error.code, 'UNTRUSTED_ORIGIN')

  const forbidden = await router.handleInvoke('app://cvr-electron-demo/index.html', {
    command: 'exec_shell',
  })
  assert.equal(forbidden.ok, false)
  assert.equal(forbidden.error.code, 'COMMAND_NOT_ALLOWED')

  const stateRes = await router.handleInvoke('app://cvr-electron-demo/index.html', {
    command: 'get_runtime_state',
  })
  assert.equal(stateRes.ok, true)
  assert.equal(stateRes.data.service, 'ready')

  const switchRes = await router.handleInvoke('app://cvr-electron-demo/index.html', {
    command: 'switch_proxy_node',
    payload: { groupName: 'Proxy', proxyName: 'Singapore-01' },
  })
  assert.equal(switchRes.ok, true)
  assert.equal(switchRes.data.proxyName, 'Singapore-01')
  assert.deepEqual(events, [
    { event: 'verge://refresh-proxy-config', payload: null },
  ])

  const viewRes = await router.handleInvoke('app://cvr-electron-demo/index.html', {
    command: 'get_proxy_view',
  })
  assert.equal(viewRes.ok, true)
  assert.equal(viewRes.data.groups[0].now, 'Singapore-01')

  const stopped = supervisor.stop()
  assert.equal(stopped.mode, 'NotRunning')
})
