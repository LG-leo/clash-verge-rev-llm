import assert from 'node:assert/strict'
import test from 'node:test'

import {
  AI_PROVIDERS,
  clampTemperature,
  filterAiProviders,
  findAiProviderById,
  formatDurationMs,
  formatTokenCount,
  getThinkingEffortOptions,
  getThinkingEffortSegmentTheme,
  getThinkingEffortSliderMetrics,
  normalizeThinkingEffort,
} from './ai-providers'

test('AI_PROVIDERS includes all 4 categories and key endpoints', () => {
  const categories = new Set(AI_PROVIDERS.map((p) => p.category))
  assert.deepEqual(
    [...categories].sort(),
    ['cloudflare', 'gateway', 'global', 'token-plan'],
  )
  assert.equal(findAiProviderById('openai').baseUrl, 'https://api.openai.com/v1')
  assert.equal(
    findAiProviderById('huggingface').baseUrl,
    'https://router.huggingface.co/v1',
  )
  assert.equal(
    findAiProviderById('xiaomi-token-plan-ch').status,
    'unverified',
  )
  assert.equal(
    findAiProviderById('radius').baseUrl,
    'https://radius.pi.dev/v1',
  )
  assert.equal(findAiProviderById('qwen-token-plan').baseUrl, findAiProviderById('qwen-token-plan-individual').baseUrl)
})

test('thinking effort levels adapt per vendor family', () => {
  const openaiLevels = getThinkingEffortOptions('openai').map((o) => o.value)
  assert.deepEqual(openaiLevels, ['minimal', 'low', 'medium', 'high', 'xhigh'])

  const anthropicLevels = getThinkingEffortOptions('anthropic').map((o) => o.value)
  assert.deepEqual(anthropicLevels, ['off', 'low', 'medium', 'high', 'max'])

  const deepseekLevels = getThinkingEffortOptions('deepseek').map((o) => o.value)
  assert.deepEqual(deepseekLevels, ['off', 'auto', 'high'])

  assert.equal(normalizeThinkingEffort('deepseek', 'xhigh'), 'auto')
  assert.equal(normalizeThinkingEffort('openai', 'xhigh'), 'xhigh')
  assert.equal(normalizeThinkingEffort('grok', 'max'), 'medium')
})

test('thinking effort segment theme transitions from blue to purple', () => {
  const low = getThinkingEffortSegmentTheme(0, 5)
  const mid = getThinkingEffortSegmentTheme(2, 5)
  const high = getThinkingEffortSegmentTheme(4, 5)

  assert.equal(low.role, 'lowest')
  assert.equal(low.startHex, '#2563eb')
  assert.equal(mid.role, 'middle')
  assert.equal(mid.midHex, '#5b4be7')
  assert.notEqual(mid.startHex, mid.endHex)
  assert.equal(high.role, 'highest')
  assert.equal(high.midHex, '#9333ea')

  const threeMid = getThinkingEffortSegmentTheme(1, 3)
  assert.equal(threeMid.role, 'middle')
  assert.equal(getThinkingEffortSegmentTheme(2, 3).role, 'highest')
})

test('thinking effort slider metrics compute percentage, thumb color, and gradients', () => {
  const min = getThinkingEffortSliderMetrics(0, 5)
  const med = getThinkingEffortSliderMetrics(2, 5)
  const max = getThinkingEffortSliderMetrics(4, 5)

  assert.equal(min.role, 'lowest')
  assert.equal(min.percent, 0)
  assert.equal(min.thumbHex, '#2563eb')

  assert.equal(med.role, 'middle')
  assert.equal(med.percent, 50)
  assert.equal(med.thumbHex, '#5b4be7')
  assert.ok(med.fillGradient.includes('#2563eb'))
  assert.ok(med.fillGradient.includes('#5b4be7'))

  assert.equal(max.role, 'highest')
  assert.equal(max.percent, 100)
  assert.equal(max.thumbHex, '#9333ea')
  assert.ok(max.fillGradient.includes('#a855f7'))
})

test('filterAiProviders matches category, id, url, and note', () => {
  assert.equal(filterAiProviders('', 'cloudflare').length, 2)
  assert.equal(filterAiProviders('', 'gateway').length, 3)
  assert.ok(filterAiProviders('qwencloudapi', 'token-plan').length >= 2)
  assert.ok(filterAiProviders('OAuth').some((p) => p.id === 'openai-codex'))
})

test('clampTemperature and formatting helpers behave cleanly', () => {
  assert.equal(clampTemperature(-1), 0)
  assert.equal(clampTemperature(2.8), 2)
  assert.equal(clampTemperature(0.756), 0.76)
  assert.equal(clampTemperature(Number.NaN), 0.7)
  assert.equal(formatDurationMs(0), '0.0s')
  assert.equal(formatDurationMs(420), '420ms')
  assert.equal(formatDurationMs(2450), '2.5s')
  assert.equal(formatTokenCount(850), '850')
  assert.equal(formatTokenCount(12460), '12.5k')
})
