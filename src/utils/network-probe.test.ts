import assert from 'node:assert/strict'
import test from 'node:test'

import type { ProxyViewV1 } from '@/types/proxy-view'

import {
  formatProbeMetrics,
  INITIAL_PROBE_WINDOW_STATE,
  recordProbeSample,
  resolveActiveProbeTarget,
  resolvePrimarySection,
  summarizeProbeWindow,
} from './network-probe'

const CAPS = {
  udp: true,
  xudp: false,
  tfo: false,
  mptcp: false,
  smux: false,
}

const createMockProxyView = (): ProxyViewV1 => ({
  schemaVersion: 1,
  orderSource: 'runtime',
  providerState: 'ready',
  direct: 'DIRECT',
  standalone: [],
  providers: [],
  records: {
    'rec-hk': {
      recordId: 'rec-hk',
      name: 'HongKong-01',
      type: 'Hysteria2',
      history: [{ time: '2026-12-23T00:00:00Z', delay: 38 }],
      source: { kind: 'core', proxyName: 'HongKong-01' },
      ...CAPS,
    },
    'rec-jp': {
      recordId: 'rec-jp',
      name: 'Tokyo-01',
      type: 'Shadowsocks',
      history: [{ time: '2026-12-23T00:00:00Z', delay: 42 }],
      source: { kind: 'provider', providerName: 'airport', proxyName: 'JP-01' },
      ...CAPS,
    },
  },
  global: {
    name: 'GLOBAL',
    type: 'Selector',
    now: 'Proxy',
    hidden: true,
    history: [],
    members: [{ kind: 'group', name: 'Proxy' }],
    ...CAPS,
  },
  groups: [
    {
      name: 'Proxy',
      type: 'Selector',
      now: 'Auto',
      hidden: false,
      history: [],
      members: [
        { kind: 'group', name: 'Auto' },
        { kind: 'node', name: 'Tokyo-01', recordId: 'rec-jp' },
      ],
      ...CAPS,
    },
    {
      name: 'Auto',
      type: 'URLTest',
      now: 'HongKong-01',
      hidden: false,
      history: [],
      members: [{ kind: 'node', name: 'HongKong-01', recordId: 'rec-hk' }],
      ...CAPS,
    },
  ],
})

test('resolvePrimarySection maps routes to primary sidebar sections', () => {
  assert.equal(resolvePrimarySection('/ai'), 'ai')
  assert.equal(resolvePrimarySection('/ai/session'), 'ai')
  assert.equal(resolvePrimarySection('/app-settings'), 'settings')
  assert.equal(resolvePrimarySection('/'), 'proxy')
  assert.equal(resolvePrimarySection('/proxies'), 'proxy')
  assert.equal(resolvePrimarySection('/profile'), 'proxy')
  assert.equal(resolvePrimarySection('/connections'), 'proxy')
  assert.equal(resolvePrimarySection('/rules'), 'proxy')
  assert.equal(resolvePrimarySection('/logs'), 'proxy')
  assert.equal(resolvePrimarySection('/unlock'), 'proxy')
  assert.equal(resolvePrimarySection('/settings'), 'proxy')
})

test('resolveActiveProbeTarget follows nested group chain to leaf node', () => {
  const view = createMockProxyView()
  const target = resolveActiveProbeTarget(view, 'rule', 5000)
  assert.ok(target)
  assert.equal(target.groupName, 'Auto')
  assert.equal(target.displayName, 'HongKong-01')
  assert.equal(target.apiName, 'HongKong-01')
  assert.equal(target.providerName, undefined)
  assert.equal(target.historyDelay, 38)
  assert.equal(target.isDirect, false)
})

test('resolveActiveProbeTarget preserves provider metadata and direct mode', () => {
  const view = createMockProxyView()
  view.groups[0].now = 'Tokyo-01'

  const providerTarget = resolveActiveProbeTarget(view, 'global', 5000)
  assert.ok(providerTarget)
  assert.equal(providerTarget.providerName, 'airport')
  assert.equal(providerTarget.apiName, 'JP-01')
  assert.equal(providerTarget.historyDelay, 42)

  const directTarget = resolveActiveProbeTarget(view, 'direct', 5000)
  assert.ok(directTarget)
  assert.equal(directTarget.displayName, 'DIRECT')
  assert.equal(directTarget.isDirect, true)
})

test('recordProbeSample and summarizeProbeWindow calculate latency and packet loss accurately', () => {
  const target = resolveActiveProbeTarget(createMockProxyView(), 'rule', 5000)
  assert.ok(target)

  const initialSummary = summarizeProbeWindow(
    INITIAL_PROBE_WINDOW_STATE,
    target,
    5000,
  )
  assert.deepEqual(formatProbeMetrics(initialSummary), {
    pingText: '38',
    plText: '0',
  })

  let state = INITIAL_PROBE_WINDOW_STATE
  state = recordProbeSample(state, target.key, 40, 5000, 4)
  state = recordProbeSample(state, target.key, 0, 5000, 4)
  state = recordProbeSample(state, target.key, 52, 5000, 4)
  state = recordProbeSample(state, target.key, 1e6, 5000, 4)

  const summary = summarizeProbeWindow(state, target, 5000)
  assert.equal(summary.pingMs, 52)
  assert.equal(summary.packetLossPct, 50)
  assert.equal(summary.sampleCount, 4)
  assert.deepEqual(formatProbeMetrics(summary), { pingText: '52', plText: '50' })

  state = recordProbeSample(state, 'Other::Node', 25, 5000, 4)
  assert.equal(state.samples.length, 1)
  assert.equal(state.targetKey, 'Other::Node')
})

test('summarizeProbeWindow returns dashes when target or valid latency is missing', () => {
  assert.deepEqual(
    formatProbeMetrics(
      summarizeProbeWindow(INITIAL_PROBE_WINDOW_STATE, null, 5000),
    ),
    { pingText: '--', plText: '--' },
  )

  const target = resolveActiveProbeTarget(createMockProxyView(), 'rule', 5000)
  assert.ok(target)
  const failedState = recordProbeSample(
    INITIAL_PROBE_WINDOW_STATE,
    target.key,
    0,
    5000,
  )
  assert.deepEqual(
    formatProbeMetrics(summarizeProbeWindow(failedState, target, 5000)),
    { pingText: '--', plText: '100' },
  )
})
