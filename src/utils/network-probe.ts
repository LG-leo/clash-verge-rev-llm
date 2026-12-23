import {
  findCurrentGroupMember,
  memberDetails,
  providerNameOf,
  type ProxyGroupView,
  type ProxyViewV1,
} from '@/types/proxy-view'
import { classifyDelay, DEFAULT_DELAY_TIMEOUT } from '@/utils/delay'

export type PrimarySection = 'ai' | 'proxy' | 'settings'

export const PRIMARY_ROUTES = {
  ai: '/ai',
  proxy: '/',
  settings: '/app-settings',
} as const

export const resolvePrimarySection = (pathname: string): PrimarySection => {
  if (pathname === PRIMARY_ROUTES.ai || pathname.startsWith('/ai/')) {
    return 'ai'
  }
  if (
    pathname === PRIMARY_ROUTES.settings ||
    pathname.startsWith('/app-settings/')
  ) {
    return 'settings'
  }
  return 'proxy'
}

export interface ActiveProbeTarget {
  readonly key: string
  readonly groupName: string
  readonly displayName: string
  readonly apiName: string
  readonly providerName?: string
  readonly isDirect: boolean
  readonly historyDelay: number | null
}

export interface ProbeSample {
  readonly delay: number
  readonly ok: boolean
}

export interface ProbeWindowState {
  readonly targetKey: string | null
  readonly samples: readonly ProbeSample[]
}

export interface ProbeSummary {
  readonly pingMs: number | null
  readonly packetLossPct: number | null
  readonly sampleCount: number
}

export interface FormattedProbeMetrics {
  readonly pingText: string
  readonly plText: string
}

export const INITIAL_PROBE_WINDOW_STATE: ProbeWindowState = {
  targetKey: null,
  samples: [],
}

const SELECTABLE_GROUP_TYPES = new Set([
  'Selector',
  'URLTest',
  'Fallback',
  'LoadBalance',
])

const MAX_CHAIN_DEPTH = 16
const MAX_PROBE_SAMPLES = 10

const extractLatestHistoryDelay = (
  history: ReadonlyArray<{ delay: number }> | undefined,
  timeout: number,
): number | null => {
  if (!history || history.length === 0) return null
  const latest = history[history.length - 1]?.delay
  if (typeof latest !== 'number') return null
  return classifyDelay(latest, timeout) === 'measured' ? latest : null
}

const followGroupToLeaf = (
  proxyView: ProxyViewV1,
  startGroup: ProxyGroupView,
  timeout: number,
): ActiveProbeTarget | null => {
  const visited = new Set<string>()
  let currentGroup: ProxyGroupView = startGroup

  for (let depth = 0; depth < MAX_CHAIN_DEPTH; depth += 1) {
    if (visited.has(currentGroup.name)) break
    visited.add(currentGroup.name)

    const resolved = findCurrentGroupMember(proxyView, currentGroup)
    if (!resolved) {
      return {
        key: `${currentGroup.name}::${currentGroup.now ?? currentGroup.name}`,
        groupName: currentGroup.name,
        displayName: currentGroup.now || currentGroup.name,
        apiName: currentGroup.now || currentGroup.name,
        isDirect: currentGroup.now === 'DIRECT',
        historyDelay: extractLatestHistoryDelay(currentGroup.history, timeout),
      }
    }

    const { member } = resolved
    if (member.kind === 'group') {
      currentGroup = member.group
      continue
    }

    const details = memberDetails(member)
    const providerName = providerNameOf(member.node)
    const apiName =
      member.node.source.kind === 'provider'
        ? member.node.source.proxyName
        : member.ref.name

    return {
      key: `${currentGroup.name}::${member.ref.name}`,
      groupName: currentGroup.name,
      displayName: member.ref.name,
      apiName,
      providerName,
      isDirect: member.ref.name === 'DIRECT',
      historyDelay:
        extractLatestHistoryDelay(details?.history, timeout) ??
        extractLatestHistoryDelay(currentGroup.history, timeout),
    }
  }

  return null
}

export const resolveActiveProbeTarget = (
  proxyView: ProxyViewV1 | undefined,
  mode: string | undefined,
  timeout: number = DEFAULT_DELAY_TIMEOUT,
): ActiveProbeTarget | null => {
  if (!proxyView) return null

  const normalizedMode = mode?.toLowerCase()
  if (normalizedMode === 'direct') {
    return {
      key: 'DIRECT::DIRECT',
      groupName: 'DIRECT',
      displayName: 'DIRECT',
      apiName: 'DIRECT',
      isDirect: true,
      historyDelay: 0,
    }
  }

  if (normalizedMode === 'global' && proxyView.global) {
    return followGroupToLeaf(proxyView, proxyView.global, timeout)
  }

  const visibleGroups = proxyView.groups.filter((group) => !group.hidden)
  const startGroup =
    visibleGroups.find((group) => group.name === 'Proxy') ??
    visibleGroups.find((group) => SELECTABLE_GROUP_TYPES.has(group.type)) ??
    visibleGroups[0] ??
    proxyView.global

  if (!startGroup) return null
  return followGroupToLeaf(proxyView, startGroup, timeout)
}

export const recordProbeSample = (
  state: ProbeWindowState,
  targetKey: string,
  delay: number,
  timeout: number = DEFAULT_DELAY_TIMEOUT,
  maxSamples: number = MAX_PROBE_SAMPLES,
): ProbeWindowState => {
  const ok = classifyDelay(delay, timeout) === 'measured'
  const previousSamples = state.targetKey === targetKey ? state.samples : []
  const nextSamples = [...previousSamples, { delay, ok }]
  const trimmed =
    nextSamples.length > maxSamples
      ? nextSamples.slice(nextSamples.length - maxSamples)
      : nextSamples

  return {
    targetKey,
    samples: trimmed,
  }
}

export const summarizeProbeWindow = (
  state: ProbeWindowState,
  target: ActiveProbeTarget | null,
  timeout: number = DEFAULT_DELAY_TIMEOUT,
): ProbeSummary => {
  if (!target) {
    return { pingMs: null, packetLossPct: null, sampleCount: 0 }
  }

  if (target.isDirect) {
    return { pingMs: 0, packetLossPct: 0, sampleCount: 1 }
  }

  const samples = state.targetKey === target.key ? state.samples : []
  if (samples.length === 0) {
    if (target.historyDelay !== null) {
      return {
        pingMs: Math.round(target.historyDelay),
        packetLossPct: 0,
        sampleCount: 0,
      }
    }
    return { pingMs: null, packetLossPct: null, sampleCount: 0 }
  }

  let latestValidPing: number | null = null
  let lostCount = 0
  for (const sample of samples) {
    if (sample.ok && classifyDelay(sample.delay, timeout) === 'measured') {
      latestValidPing = Math.round(sample.delay)
    } else {
      lostCount += 1
    }
  }

  return {
    pingMs: latestValidPing,
    packetLossPct: Math.round((lostCount / samples.length) * 100),
    sampleCount: samples.length,
  }
}

export const formatProbeMetrics = (
  summary: ProbeSummary,
): FormattedProbeMetrics => ({
  pingText: summary.pingMs === null ? '--' : String(summary.pingMs),
  plText: summary.packetLossPct === null ? '--' : String(summary.packetLossPct),
})
