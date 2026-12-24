export type AiProviderCategory =
  | 'global'
  | 'cloudflare'
  | 'token-plan'
  | 'gateway'

export type AiProviderStatus = 'verified' | 'warning' | 'unverified'

export type ThinkingEffortFamily =
  | 'openai-reasoning'
  | 'anthropic-thinking'
  | 'cn-reasoning'
  | 'grok-reasoning'
  | 'standard'

export interface ThinkingEffortOption {
  readonly value: string
  readonly label: string
}

export interface AiProviderDefinition {
  readonly id: string
  readonly category: AiProviderCategory
  readonly baseUrl: string
  readonly secondaryUrl?: string
  readonly protocol: 'openai-compatible' | 'anthropic-compatible' | 'custom'
  readonly note: string
  readonly status: AiProviderStatus
  readonly thinkingFamily: ThinkingEffortFamily
  readonly defaultModel: string
  readonly modelSuggestions: readonly string[]
}

export const AI_PROVIDER_CATEGORIES: ReadonlyArray<{
  readonly id: AiProviderCategory
  readonly titleZh: string
  readonly titleEn: string
}> = [
  { id: 'global', titleZh: '一、国际主流 / 直连厂商', titleEn: 'Global / Direct Providers' },
  { id: 'cloudflare', titleZh: '二、Cloudflare', titleEn: 'Cloudflare' },
  {
    id: 'token-plan',
    titleZh: '三、订阅型 / Token Plan 集群',
    titleEn: 'Subscription / Token Plan Clusters',
  },
  { id: 'gateway', titleZh: '四、聚合网关', titleEn: 'Aggregator Gateways' },
]

export const THINKING_EFFORT_PRESETS: Record<
  ThinkingEffortFamily,
  readonly ThinkingEffortOption[]
> = {
  'openai-reasoning': [
    { value: 'minimal', label: 'min' },
    { value: 'low', label: 'low' },
    { value: 'medium', label: 'med' },
    { value: 'high', label: 'high' },
    { value: 'xhigh', label: 'xhigh' },
  ],
  'anthropic-thinking': [
    { value: 'off', label: 'off' },
    { value: 'low', label: 'low' },
    { value: 'medium', label: 'med' },
    { value: 'high', label: 'high' },
    { value: 'max', label: 'max' },
  ],
  'cn-reasoning': [
    { value: 'off', label: 'off' },
    { value: 'auto', label: 'auto' },
    { value: 'high', label: 'high' },
  ],
  'grok-reasoning': [
    { value: 'low', label: 'low' },
    { value: 'medium', label: 'med' },
    { value: 'high', label: 'high' },
  ],
  standard: [
    { value: 'off', label: 'off' },
    { value: 'low', label: 'low' },
    { value: 'medium', label: 'med' },
    { value: 'high', label: 'high' },
  ],
}

export const AI_PROVIDERS: readonly AiProviderDefinition[] = [
  {
    id: 'amazon-bedrock',
    category: 'global',
    baseUrl: 'https://bedrock-runtime.{region}.amazonaws.com',
    secondaryUrl: '/openai/v1',
    protocol: 'openai-compatible',
    note: '无统一域名，按 region；OpenAI 兼容路径 /openai/v1',
    status: 'verified',
    thinkingFamily: 'anthropic-thinking',
    defaultModel: 'anthropic.claude-sonnet-4',
    modelSuggestions: ['anthropic.claude-sonnet-4', 'amazon.nova-pro-v1:0'],
  },
  {
    id: 'anthropic',
    category: 'global',
    baseUrl: 'https://api.anthropic.com',
    secondaryUrl: '/v1/messages',
    protocol: 'anthropic-compatible',
    note: '路径 /v1/messages',
    status: 'verified',
    thinkingFamily: 'anthropic-thinking',
    defaultModel: 'claude-sonnet-4-5',
    modelSuggestions: ['claude-sonnet-4-5', 'claude-opus-4-1', 'claude-haiku-4-5'],
  },
  {
    id: 'azure',
    category: 'global',
    baseUrl: 'https://{resource}.openai.azure.com/openai/v1',
    secondaryUrl: 'https://{resource}.openai.azure.com/openai/deployments/{dep}',
    protocol: 'openai-compatible',
    note: '新路径 /openai/v1；旧 deployments 路径需带 ?api-version=',
    status: 'verified',
    thinkingFamily: 'openai-reasoning',
    defaultModel: 'gpt-5',
    modelSuggestions: ['gpt-5', 'gpt-4.1', 'o4-mini'],
  },
  {
    id: 'baseten',
    category: 'global',
    baseUrl: 'https://inference.baseten.co/v1',
    protocol: 'openai-compatible',
    note: 'OpenAI 兼容接口',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'deepseek-ai/DeepSeek-R1',
    modelSuggestions: ['deepseek-ai/DeepSeek-R1', 'meta-llama/Llama-3.3-70B-Instruct'],
  },
  {
    id: 'cerebras',
    category: 'global',
    baseUrl: 'https://api.cerebras.ai/v1',
    protocol: 'openai-compatible',
    note: '高速推理兼容接口',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'llama-3.3-70b',
    modelSuggestions: ['llama-3.3-70b', 'qwen-3-32b'],
  },
  {
    id: 'deepseek',
    category: 'global',
    baseUrl: 'https://api.deepseek.com',
    secondaryUrl: 'https://api.deepseek.com/anthropic',
    protocol: 'openai-compatible',
    note: '/v1 同效；Anthropic 协议为 https://api.deepseek.com/anthropic',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'deepseek-reasoner',
    modelSuggestions: ['deepseek-reasoner', 'deepseek-chat'],
  },
  {
    id: 'fireworks',
    category: 'global',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    protocol: 'openai-compatible',
    note: 'models.dev 中 id 为 fireworks-ai',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'accounts/fireworks/models/deepseek-r1',
    modelSuggestions: ['accounts/fireworks/models/deepseek-r1'],
  },
  {
    id: 'github-copilot',
    category: 'global',
    baseUrl: 'https://api.githubcopilot.com',
    protocol: 'openai-compatible',
    note: '需 Copilot token（服务端/运行时注入）',
    status: 'verified',
    thinkingFamily: 'openai-reasoning',
    defaultModel: 'gpt-4.1',
    modelSuggestions: ['gpt-4.1', 'claude-sonnet-4', 'o4-mini'],
  },
  {
    id: 'google-vertex',
    category: 'global',
    baseUrl:
      'https://{location}-aiplatform.googleapis.com/v1/projects/{p}/locations/{l}/endpoints/openapi',
    secondaryUrl: '.../publishers/google/models/{m}:generateContent',
    protocol: 'openai-compatible',
    note: '原生路径 .../publishers/google/models/{m}:generateContent',
    status: 'verified',
    thinkingFamily: 'anthropic-thinking',
    defaultModel: 'google/gemini-2.5-pro',
    modelSuggestions: ['google/gemini-2.5-pro', 'google/gemini-2.5-flash'],
  },
  {
    id: 'grok',
    category: 'global',
    baseUrl: 'https://api.x.ai/v1',
    protocol: 'openai-compatible',
    note: '若指「Grok Build / Coding 订阅」则不是此域名，需核对订阅页',
    status: 'warning',
    thinkingFamily: 'grok-reasoning',
    defaultModel: 'grok-3-mini',
    modelSuggestions: ['grok-3-mini', 'grok-3', 'grok-4'],
  },
  {
    id: 'huggingface',
    category: 'global',
    baseUrl: 'https://router.huggingface.co/v1',
    protocol: 'openai-compatible',
    note: '正确拼写为 huggingface（非 huggingtace）',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'Qwen/Qwen3-235B-A22B',
    modelSuggestions: ['Qwen/Qwen3-235B-A22B', 'deepseek-ai/DeepSeek-R1'],
  },
  {
    id: 'meta',
    category: 'global',
    baseUrl: 'https://api.meta.ai/v1',
    protocol: 'openai-compatible',
    note: '来自 models.dev（未另找官方文档互证）',
    status: 'warning',
    thinkingFamily: 'standard',
    defaultModel: 'Llama-4-Maverick-17B-128E-Instruct-FP8',
    modelSuggestions: ['Llama-4-Maverick-17B-128E-Instruct-FP8'],
  },
  {
    id: 'nvidia',
    category: 'global',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    protocol: 'openai-compatible',
    note: 'NVIDIA NIM OpenAI 兼容端点',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'deepseek-ai/deepseek-r1',
    modelSuggestions: ['deepseek-ai/deepseek-r1', 'nvidia/llama-3.1-nemotron-ultra-253b-v1'],
  },
  {
    id: 'openai',
    category: 'global',
    baseUrl: 'https://api.openai.com/v1',
    protocol: 'openai-compatible',
    note: 'OpenAI 官方接口',
    status: 'verified',
    thinkingFamily: 'openai-reasoning',
    defaultModel: 'gpt-5',
    modelSuggestions: ['gpt-5', 'gpt-4.1', 'o4-mini', 'o3'],
  },
  {
    id: 'openai-codex',
    category: 'global',
    baseUrl: 'https://chatgpt.com/backend-api/codex',
    secondaryUrl: 'https://chatgpt.com/backend-api/codex/responses',
    protocol: 'custom',
    note: 'ChatGPT OAuth 专用，非 API Key；Responses 为 .../codex/responses',
    status: 'verified',
    thinkingFamily: 'openai-reasoning',
    defaultModel: 'gpt-5-codex',
    modelSuggestions: ['gpt-5-codex', 'o4-mini'],
  },
  {
    id: 'openrouter',
    category: 'global',
    baseUrl: 'https://openrouter.ai/api/v1',
    protocol: 'openai-compatible',
    note: '多厂商聚合兼容接口',
    status: 'verified',
    thinkingFamily: 'openai-reasoning',
    defaultModel: 'openai/gpt-5',
    modelSuggestions: ['openai/gpt-5', 'anthropic/claude-sonnet-4.5', 'deepseek/deepseek-r1'],
  },
  {
    id: 'together',
    category: 'global',
    baseUrl: 'https://api.together.xyz/v1',
    protocol: 'openai-compatible',
    note: 'models.dev 中 id 为 togetherai',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'deepseek-ai/DeepSeek-R1',
    modelSuggestions: ['deepseek-ai/DeepSeek-R1'],
  },
  {
    id: 'vercel-ai-gateway',
    category: 'global',
    baseUrl: 'https://ai-gateway.vercel.sh/v1',
    protocol: 'openai-compatible',
    note: 'models.dev id 为 vercel；具体路径以控制台为准',
    status: 'warning',
    thinkingFamily: 'standard',
    defaultModel: 'openai/gpt-5',
    modelSuggestions: ['openai/gpt-5', 'anthropic/claude-sonnet-4'],
  },
  {
    id: 'xai',
    category: 'global',
    baseUrl: 'https://api.x.ai/v1',
    protocol: 'openai-compatible',
    note: 'xAI 官方接口',
    status: 'verified',
    thinkingFamily: 'grok-reasoning',
    defaultModel: 'grok-4',
    modelSuggestions: ['grok-4', 'grok-3', 'grok-3-mini'],
  },
  {
    id: 'cloudflare-ai-gateway',
    category: 'cloudflare',
    baseUrl: 'https://gateway.ai.cloudflare.com/v1/{account_id}/{gateway_id}/',
    secondaryUrl: '.../compat | .../anthropic',
    protocol: 'openai-compatible',
    note: '兼容子路径 /compat（OpenAI）、/anthropic',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'openai/gpt-4.1',
    modelSuggestions: ['openai/gpt-4.1', 'anthropic/claude-sonnet-4'],
  },
  {
    id: 'cloudflare-workers-ai',
    category: 'cloudflare',
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1',
    protocol: 'openai-compatible',
    note: 'Workers AI OpenAI 兼容路径',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    modelSuggestions: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
  },
  {
    id: 'minimax',
    category: 'token-plan',
    baseUrl: 'https://api.minimax.io/v1',
    secondaryUrl: 'https://api.minimax.io/anthropic/v1',
    protocol: 'openai-compatible',
    note: 'OpenAI 与 Anthropic 双协议入口',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'MiniMax-M1',
    modelSuggestions: ['MiniMax-M1', 'MiniMax-Text-01'],
  },
  {
    id: 'minimax-cn',
    category: 'token-plan',
    baseUrl: 'https://api.minimax.cn/anthropic/v1',
    secondaryUrl: 'https://api.minimaxi.com/v1',
    protocol: 'anthropic-compatible',
    note: 'models.dev 地址；国内控制台历史域名为 api.minimaxi.com/v1，请核对',
    status: 'warning',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'MiniMax-M1',
    modelSuggestions: ['MiniMax-M1'],
  },
  {
    id: 'moonshotai',
    category: 'token-plan',
    baseUrl: 'https://api.moonshot.ai/v1',
    protocol: 'openai-compatible',
    note: 'Moonshot 海外集群',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'kimi-k2',
    modelSuggestions: ['kimi-k2', 'moonshot-v1-128k'],
  },
  {
    id: 'moonshotai-cn',
    category: 'token-plan',
    baseUrl: 'https://api.moonshot.cn/v1',
    protocol: 'openai-compatible',
    note: 'Moonshot 国内集群',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'kimi-k2',
    modelSuggestions: ['kimi-k2', 'moonshot-v1-128k'],
  },
  {
    id: 'kimi-coding',
    category: 'token-plan',
    baseUrl: 'https://api.kimi.com/coding/v1',
    secondaryUrl: 'https://api.kimi.ai/coding/v1',
    protocol: 'openai-compatible',
    note: '国内 api.kimi.com/coding/v1，海外 api.kimi.ai/coding/v1（兼容 OpenAI/Anthropic）',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'kimi-for-coding',
    modelSuggestions: ['kimi-for-coding', 'kimi-k2'],
  },
  {
    id: 'zai',
    category: 'token-plan',
    baseUrl: 'https://api.z.ai/api/paas/v4',
    secondaryUrl: 'https://api.z.ai/api/coding/paas/v4',
    protocol: 'openai-compatible',
    note: '编码套餐路径为 /api/coding/paas/v4',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'glm-4.5',
    modelSuggestions: ['glm-4.5', 'glm-4.5-air'],
  },
  {
    id: 'zai-coding-cn',
    category: 'token-plan',
    baseUrl: 'https://open.bigmodel.cn/api/coding/paas/v4',
    protocol: 'openai-compatible',
    note: '智谱国内编码套餐（按 models.dev zhipuai-coding-plan 推断）',
    status: 'warning',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'glm-4.5',
    modelSuggestions: ['glm-4.5', 'glm-4-plus'],
  },
  {
    id: 'xiaomi',
    category: 'token-plan',
    baseUrl: 'https://api.xiaomimimo.com/v1',
    protocol: 'openai-compatible',
    note: '小米 MiMo 官方接口',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'mimo-v2',
    modelSuggestions: ['mimo-v2'],
  },
  {
    id: 'xiaomi-token-plan-ams',
    category: 'token-plan',
    baseUrl: 'https://token-plan-ams.xiaomimimo.com/v1',
    protocol: 'openai-compatible',
    note: '欧洲集群',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'mimo-v2',
    modelSuggestions: ['mimo-v2'],
  },
  {
    id: 'xiaomi-token-plan-sgp',
    category: 'token-plan',
    baseUrl: 'https://token-plan-sgp.xiaomimimo.com/v1',
    secondaryUrl: 'https://token-plan-sgp.xiaomimimo.com/anthropic',
    protocol: 'openai-compatible',
    note: '新加坡集群，Anthropic 为 /anthropic',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'mimo-v2',
    modelSuggestions: ['mimo-v2'],
  },
  {
    id: 'xiaomi-token-plan-ch',
    category: 'token-plan',
    baseUrl: 'https://token-plan-cn.xiaomimimo.com/v1',
    protocol: 'openai-compatible',
    note: '未查到 ch 集群；官方只有 cn / sgp / ams 三套，ch 可能是 cn 笔误',
    status: 'unverified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'mimo-v2',
    modelSuggestions: ['mimo-v2'],
  },
  {
    id: 'qwen-token-plan',
    category: 'token-plan',
    baseUrl: 'https://token-plan.maas.qwencloudapi.com/compatible-mode/v1',
    secondaryUrl: 'https://token-plan.maas.qwencloudapi.com/apps/anthropic',
    protocol: 'openai-compatible',
    note: 'Team 套餐；Anthropic 路径为 .../apps/anthropic，密钥为 sk-sp- 前缀',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'qwen3-coder-plus',
    modelSuggestions: ['qwen3-coder-plus', 'qwen3-max'],
  },
  {
    id: 'qwen-token-plan-individual',
    category: 'token-plan',
    baseUrl: 'https://token-plan.maas.qwencloudapi.com/compatible-mode/v1',
    secondaryUrl: 'https://token-plan.maas.qwencloudapi.com/apps/anthropic',
    protocol: 'openai-compatible',
    note: 'Individual 与 Team 共用同一域名，仅 API Key（sk-sp-）类型不同',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'qwen3-coder-plus',
    modelSuggestions: ['qwen3-coder-plus', 'qwen3-max'],
  },
  {
    id: 'qwen-token-plan-cn',
    category: 'token-plan',
    baseUrl: 'https://token-plan.maas.qianwenaiapi.com/compatible-mode/v1',
    protocol: 'openai-compatible',
    note: '千问 AI 平台 · 中国（Team）',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'qwen3-coder-plus',
    modelSuggestions: ['qwen3-coder-plus', 'qwen3-max'],
  },
  {
    id: 'qwen-token-plan-individual-cn',
    category: 'token-plan',
    baseUrl: 'https://token-plan.maas.qianwenaiapi.com/compatible-mode/v1',
    protocol: 'openai-compatible',
    note: '千问 AI 平台 · 中国（Individual）',
    status: 'verified',
    thinkingFamily: 'cn-reasoning',
    defaultModel: 'qwen3-coder-plus',
    modelSuggestions: ['qwen3-coder-plus', 'qwen3-max'],
  },
  {
    id: 'opencode',
    category: 'gateway',
    baseUrl: 'https://opencode.ai/inference/openai/v1',
    protocol: 'openai-compatible',
    note: 'OpenCode 聚合推理网关',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'gpt-5',
    modelSuggestions: ['gpt-5', 'claude-sonnet-4.5'],
  },
  {
    id: 'opencode-go',
    category: 'gateway',
    baseUrl: 'https://opencode.ai/inference/go/openai/v1',
    protocol: 'openai-compatible',
    note: 'OpenCode Go 推理网关',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'gpt-5',
    modelSuggestions: ['gpt-5', 'claude-sonnet-4.5'],
  },
  {
    id: 'radius',
    category: 'gateway',
    baseUrl: 'https://radius.pi.dev/v1',
    protocol: 'custom',
    note: 'Earendil Pi 网关（原生 Pi 协议；/chat/completions 提供 OpenAI 兼容转码）',
    status: 'verified',
    thinkingFamily: 'standard',
    defaultModel: 'pi-default',
    modelSuggestions: ['pi-default'],
  },
]

export const findAiProviderById = (
  id: string | undefined,
): AiProviderDefinition => {
  const match = AI_PROVIDERS.find((provider) => provider.id === id)
  return match ?? AI_PROVIDERS.find((provider) => provider.id === 'openai')!
}

export const getThinkingEffortOptions = (
  providerId: string | undefined,
): readonly ThinkingEffortOption[] => {
  const provider = findAiProviderById(providerId)
  return THINKING_EFFORT_PRESETS[provider.thinkingFamily]
}

export const normalizeThinkingEffort = (
  providerId: string | undefined,
  currentValue: string | undefined,
): string => {
  const options = getThinkingEffortOptions(providerId)
  if (currentValue && options.some((opt) => opt.value === currentValue)) {
    return currentValue
  }
  const preferred = options.find((opt) => opt.value === 'medium' || opt.value === 'auto')
  return preferred?.value ?? options[Math.floor(options.length / 2)].value
}

export const filterAiProviders = (
  query: string,
  category: AiProviderCategory | 'all' = 'all',
): AiProviderDefinition[] => {
  const normalized = query.trim().toLowerCase()
  return AI_PROVIDERS.filter((provider) => {
    if (category !== 'all' && provider.category !== category) return false
    if (!normalized) return true
    return (
      provider.id.toLowerCase().includes(normalized) ||
      provider.baseUrl.toLowerCase().includes(normalized) ||
      (provider.secondaryUrl?.toLowerCase().includes(normalized) ?? false) ||
      provider.note.toLowerCase().includes(normalized)
    )
  })
}

export const clampTemperature = (value: number): number => {
  if (!Number.isFinite(value)) return 0.7
  return Math.min(2, Math.max(0, Math.round(value * 100) / 100))
}

export const formatDurationMs = (ms: number): string => {
  if (!Number.isFinite(ms) || ms <= 0) return '0.0s'
  if (ms < 1000) return `${Math.round(ms)}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

export const formatTokenCount = (count: number): string => {
  if (!Number.isFinite(count) || count <= 0) return '0'
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`
  return String(Math.round(count))
}

export interface ThinkingEffortSegmentTheme {
  readonly role: 'lowest' | 'middle' | 'highest'
  readonly startHex: string
  readonly midHex: string
  readonly endHex: string
}

const BLUE_RGB = [37, 99, 235] as const
const INDIGO_RGB = [91, 75, 231] as const
const PURPLE_RGB = [147, 51, 234] as const

const toHex = (value: number): string =>
  Math.min(255, Math.max(0, Math.round(value)))
    .toString(16)
    .padStart(2, '0')

const lerpChannel = (a: number, b: number, t: number): number => a + (b - a) * t

const interpolateSpectrumHex = (rawT: number): string => {
  const t = Math.min(1, Math.max(0, rawT))
  const [from, to, localT] =
    t <= 0.5
      ? [BLUE_RGB, INDIGO_RGB, t / 0.5]
      : [INDIGO_RGB, PURPLE_RGB, (t - 0.5) / 0.5]
  const r = lerpChannel(from[0], to[0], localT)
  const g = lerpChannel(from[1], to[1], localT)
  const b = lerpChannel(from[2], to[2], localT)
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export const getThinkingEffortSegmentTheme = (
  index: number,
  total: number,
): ThinkingEffortSegmentTheme => {
  const safeTotal = Math.max(1, Math.floor(total))
  const safeIndex = Math.min(safeTotal - 1, Math.max(0, Math.floor(index)))

  if (safeTotal === 1 || safeIndex === safeTotal - 1) {
    return {
      role: 'highest',
      startHex: '#7c3aed',
      midHex: '#9333ea',
      endHex: '#a855f7',
    }
  }

  if (safeIndex === 0) {
    return {
      role: 'lowest',
      startHex: '#2563eb',
      midHex: '#2f6ae9',
      endHex: '#3b82f6',
    }
  }

  const center = safeIndex / (safeTotal - 1)
  const halfSpan = 0.35 / (safeTotal - 1)
  const startHex = interpolateSpectrumHex(center - halfSpan)
  const midHex = interpolateSpectrumHex(center)
  const endHex = interpolateSpectrumHex(center + halfSpan)

  return {
    role: 'middle',
    startHex,
    midHex,
    endHex,
  }
}

export interface ThinkingEffortSliderMetrics {
  readonly role: 'lowest' | 'middle' | 'highest'
  readonly ratio: number
  readonly percent: number
  readonly thumbHex: string
  readonly fillGradient: string
}

export const getThinkingEffortSliderMetrics = (
  index: number,
  total: number,
): ThinkingEffortSliderMetrics => {
  const safeTotal = Math.max(1, Math.floor(total))
  const safeIndex = Math.min(safeTotal - 1, Math.max(0, Math.floor(index)))
  const ratio = safeTotal <= 1 ? 1 : safeIndex / (safeTotal - 1)
  const percent = Math.round(ratio * 1000) / 10
  const thumbHex = interpolateSpectrumHex(ratio)

  if (safeTotal === 1 || safeIndex === safeTotal - 1) {
    return {
      role: 'highest',
      ratio: 1,
      percent: 100,
      thumbHex: '#9333ea',
      fillGradient:
        'linear-gradient(90deg, #2563eb 0%, #5b4be7 32%, #7c3aed 58%, #a855f7 78%, #7e22ce 90%, #9333ea 100%)',
    }
  }

  if (safeIndex === 0) {
    return {
      role: 'lowest',
      ratio: 0,
      percent: 0,
      thumbHex: '#2563eb',
      fillGradient: 'linear-gradient(90deg, #2563eb 0%, #3b82f6 100%)',
    }
  }

  const midHex = interpolateSpectrumHex(ratio * 0.55)
  return {
    role: 'middle',
    ratio,
    percent,
    thumbHex,
    fillGradient: `linear-gradient(90deg, #2563eb 0%, ${midHex} 55%, ${thumbHex} 100%)`,
  }
}


