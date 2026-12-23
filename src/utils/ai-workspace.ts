import {
  clampTemperature,
  findAiProviderById,
  normalizeThinkingEffort,
} from './ai-providers'

export const AI_ROUTES = {
  root: '/ai',
  chatPrefix: '/ai/chat',
  settings: '/ai/settings',
  dshExtension: '/ai/dsh-extension',
} as const

export const buildAiChatPath = (chatId: string): string =>
  `${AI_ROUTES.chatPrefix}/${encodeURIComponent(chatId)}`

export interface AiMessage {
  readonly id: string
  readonly role: 'user' | 'assistant'
  readonly content: string
  readonly createdAt: string
  readonly isPreviewNote?: boolean
}

export interface AiUsageStats {
  readonly inputTokens: number
  readonly outputTokens: number
  readonly elapsedMs: number
  readonly contextUsed: number
  readonly contextLimit: number
}

export interface AiSubAgent {
  readonly id: string
  readonly name: string
  readonly role: string
  readonly status: 'ready' | 'running' | 'done'
  readonly model: string
  readonly providerId: string
  readonly temperature: number
  readonly thinkingEffort: string
  readonly projectFolder: string
  readonly messages: AiMessage[]
  readonly usage: AiUsageStats
  readonly subAgents: AiSubAgent[]
}

export interface AiConversation {
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly updatedAt: string
  readonly projectFolder: string
  readonly providerId: string
  readonly model: string
  readonly temperature: number
  readonly thinkingEffort: string
  readonly messages: AiMessage[]
  readonly usage: AiUsageStats
  readonly subAgents: AiSubAgent[]
}

export interface AiWorkspaceSettings {
  readonly providerId: string
  readonly provider: 'custom' | 'openai-compatible' | 'anthropic-compatible'
  readonly baseUrl: string
  readonly model: string
  readonly routeThroughProxy: boolean
  readonly streamResponse: boolean
  readonly dshEnabled: boolean
  readonly dshBridgeHost: string
  readonly dshBridgePort: number
  readonly dshAutoSync: boolean
}

export const AI_CONVERSATIONS_STORAGE_KEY = 'cvr_ai_conversations_v1'
export const AI_SETTINGS_STORAGE_KEY = 'cvr_ai_settings_v1'

export const DEFAULT_AI_SETTINGS: AiWorkspaceSettings = {
  providerId: 'openai',
  provider: 'openai-compatible',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-5',
  routeThroughProxy: true,
  streamResponse: true,
  dshEnabled: false,
  dshBridgeHost: '127.0.0.1',
  dshBridgePort: 10808,
  dshAutoSync: false,
}

const DEFAULT_USAGE: AiUsageStats = {
  inputTokens: 0,
  outputTokens: 0,
  elapsedMs: 0,
  contextUsed: 0,
  contextLimit: 128000,
}

const createSampleSubAgents = (
  convId: string,
  projectFolder: string,
): AiSubAgent[] => {
  if (convId === 'conv-proxy-diagnosis') {
    return [
      {
        id: `${convId}-sub-probe`,
        name: 'probe-analyzer',
        role: '延迟波动分析',
        status: 'done',
        providerId: 'deepseek',
        model: 'deepseek-reasoner',
        temperature: 0.2,
        thinkingEffort: 'high',
        projectFolder,
        messages: [
          {
            id: `${convId}-sub-probe-m1`,
            role: 'user',
            content: '统计最近 10 次测速的 RTT 与丢包率分布。',
            createdAt: '示例',
          },
          {
            id: `${convId}-sub-probe-m2`,
            role: 'assistant',
            content:
              '本地预览示例：已完成节点 Tokyo-01 与 HongKong-01 的延迟采样占位，接入 LLM 接口后可在此展示子代理诊断输出。',
            createdAt: '示例',
            isPreviewNote: true,
          },
        ],
        usage: {
          inputTokens: 640,
          outputTokens: 420,
          elapsedMs: 1850,
          contextUsed: 1060,
          contextLimit: 64000,
        },
        subAgents: [],
      },
      {
        id: `${convId}-sub-rules`,
        name: 'rule-checker',
        role: '规则冲突排查',
        status: 'ready',
        providerId: 'anthropic',
        model: 'claude-sonnet-4-5',
        temperature: 0.3,
        thinkingEffort: 'medium',
        projectFolder,
        messages: [
          {
            id: `${convId}-sub-rules-m1`,
            role: 'assistant',
            content: '子代理已就绪，输入内容后会保存为本地预览记录。',
            createdAt: '示例',
            isPreviewNote: true,
          },
        ],
        usage: {
          inputTokens: 210,
          outputTokens: 96,
          elapsedMs: 620,
          contextUsed: 306,
          contextLimit: 200000,
        },
        subAgents: [],
      },
    ]
  }

  return [
    {
      id: `${convId}-sub-1`,
      name: 'helper-agent',
      role: '辅助分析',
      status: 'ready',
      providerId: 'openai',
      model: 'gpt-5',
      temperature: 0.5,
      thinkingEffort: 'medium',
      projectFolder,
      messages: [
        {
          id: `${convId}-sub-1-m1`,
          role: 'assistant',
          content: '子代理预览窗口已就绪，点击左上角可返回 parent agent。',
          createdAt: '示例',
          isPreviewNote: true,
        },
      ],
      usage: { ...DEFAULT_USAGE, contextLimit: 128000 },
      subAgents: [],
    },
  ]
}

export const createDefaultConversations = (): AiConversation[] => [
  {
    id: 'conv-proxy-diagnosis',
    title: '代理延迟排查记录',
    summary: '检查当前节点 RTT 与丢包波动，整理测速 URL 与分流建议。',
    updatedAt: '示例对话',
    projectFolder: '~/clash-verge-rev',
    providerId: 'openai',
    model: 'gpt-5',
    temperature: 0.4,
    thinkingEffort: 'medium',
    messages: [
      {
        id: 'm-diag-1',
        role: 'assistant',
        content:
          'AI 输出显示在左侧，支持长文本自动换行。当前为本地 UI 预览，尚未连接实际 LLM API；你可以先切换项目文件夹、调整 temperature、选择不同厂商的 thinking effort 并体验 sub-agent 窗口。',
        createdAt: '示例',
        isPreviewNote: true,
      },
      {
        id: 'm-diag-2',
        role: 'user',
        content: '帮我检查 Tokyo-01 到浏览器出口的链式代理延迟和丢包率。',
        createdAt: '示例',
      },
    ],
    usage: {
      inputTokens: 1280,
      outputTokens: 620,
      elapsedMs: 2400,
      contextUsed: 1900,
      contextLimit: 128000,
    },
    subAgents: createSampleSubAgents('conv-proxy-diagnosis', '~/clash-verge-rev'),
  },
  {
    id: 'conv-rule-assistant',
    title: '分流规则编写草稿',
    summary: '按域名后缀与 IP 段整理规则片段，方便导入订阅覆盖。',
    updatedAt: '示例对话',
    projectFolder: '~/clash-verge-rev/rules',
    providerId: 'deepseek',
    model: 'deepseek-reasoner',
    temperature: 0.2,
    thinkingEffort: 'auto',
    messages: [
      {
        id: 'm-rule-1',
        role: 'assistant',
        content:
          '已切换到 DeepSeek 厂商预设，下方的 thinking effort 条会自动变为 off / auto / high。',
        createdAt: '示例',
        isPreviewNote: true,
      },
    ],
    usage: {
      inputTokens: 540,
      outputTokens: 280,
      elapsedMs: 1120,
      contextUsed: 820,
      contextLimit: 64000,
    },
    subAgents: createSampleSubAgents('conv-rule-assistant', '~/clash-verge-rev/rules'),
  },
  {
    id: 'conv-browser-exit',
    title: '链式代理浏览器出口说明',
    summary: '记录本地 SOCKS5/HTTP 桥接端口与终端节点串联方式。',
    updatedAt: '示例对话',
    projectFolder: '~/clash-verge-rev',
    providerId: 'anthropic',
    model: 'claude-sonnet-4-5',
    temperature: 0.6,
    thinkingEffort: 'high',
    messages: [
      {
        id: 'm-ext-1',
        role: 'assistant',
        content:
          '已切换到 Anthropic 预设，thinking effort 条会自动适配为 off / low / med / high / max。',
        createdAt: '示例',
        isPreviewNote: true,
      },
    ],
    usage: {
      inputTokens: 890,
      outputTokens: 410,
      elapsedMs: 1680,
      contextUsed: 1300,
      contextLimit: 200000,
    },
    subAgents: createSampleSubAgents('conv-browser-exit', '~/clash-verge-rev'),
  },
]

const generateId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export const estimateTokenCount = (text: string): number => {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return Math.max(1, Math.ceil(trimmed.length / 2.5))
}

export const addConversation = (
  list: readonly AiConversation[],
  title?: string,
  id: string = generateId('conv'),
  defaults?: Pick<AiWorkspaceSettings, 'providerId' | 'model'>,
): { nextList: AiConversation[]; created: AiConversation } => {
  const trimmedTitle = title?.trim()
  const fallbackIndex = list.length + 1
  const provider = findAiProviderById(defaults?.providerId ?? 'openai')
  const created: AiConversation = {
    id,
    title: trimmedTitle || `新对话 ${fallbackIndex}`,
    summary: '尚未接入模型服务，此处可作为对话占位与备注草稿。',
    updatedAt: '刚刚创建',
    projectFolder: '~/workspace',
    providerId: provider.id,
    model: defaults?.model?.trim() || provider.defaultModel,
    temperature: 0.7,
    thinkingEffort: normalizeThinkingEffort(provider.id, undefined),
    messages: [
      {
        id: `${id}-init`,
        role: 'assistant',
        content:
          '新对话已创建。当前尚未连接 AI LLM 接口，按 Enter 发送会保存你的消息到本地预览，Shift+Enter 可换行。',
        createdAt: '刚刚',
        isPreviewNote: true,
      },
    ],
    usage: { ...DEFAULT_USAGE },
    subAgents: [],
  }
  return {
    nextList: [created, ...list],
    created,
  }
}

export const removeConversation = (
  list: readonly AiConversation[],
  targetId: string,
  activeId?: string,
): { nextList: AiConversation[]; nextActiveId: string | null } => {
  const index = list.findIndex((item) => item.id === targetId)
  if (index === -1) {
    return {
      nextList: [...list],
      nextActiveId: activeId ?? list[0]?.id ?? null,
    }
  }

  const nextList = list.filter((item) => item.id !== targetId)
  if (activeId !== targetId) {
    return {
      nextList,
      nextActiveId: activeId ?? nextList[0]?.id ?? null,
    }
  }

  if (nextList.length === 0) {
    return { nextList, nextActiveId: null }
  }

  const fallbackIndex = Math.min(index, nextList.length - 1)
  return {
    nextList,
    nextActiveId: nextList[fallbackIndex].id,
  }
}

export const renameConversation = (
  list: readonly AiConversation[],
  targetId: string,
  nextTitle: string,
): AiConversation[] => {
  const trimmed = nextTitle.trim()
  if (!trimmed) return [...list]
  return list.map((item) =>
    item.id === targetId ? { ...item, title: trimmed } : item,
  )
}

export const resolveActiveConversationId = (
  list: readonly AiConversation[],
  candidateId?: string,
): string | null => {
  if (candidateId && list.some((item) => item.id === candidateId)) {
    return candidateId
  }
  return list[0]?.id ?? null
}

export const countSubAgentsRecursive = (
  subAgents: readonly AiSubAgent[],
): number =>
  subAgents.reduce(
    (sum, item) => sum + 1 + countSubAgentsRecursive(item.subAgents),
    0,
  )

export const findSubAgentPath = (
  subAgents: readonly AiSubAgent[],
  targetSubAgentId: string,
): AiSubAgent[] | null => {
  for (const agent of subAgents) {
    if (agent.id === targetSubAgentId) return [agent]
    const nested = findSubAgentPath(agent.subAgents, targetSubAgentId)
    if (nested) return [agent, ...nested]
  }
  return null
}

export const formatSubAgentCompactSummary = (
  subAgents: readonly AiSubAgent[],
): string => {
  if (subAgents.length === 0) return ''
  if (subAgents.length <= 2) {
    return subAgents.map((agent) => agent.name).join(' · ')
  }
  return `${subAgents[0].name} · +${subAgents.length - 1}`
}

export const getLatestSubAgentMessagePreview = (agent: AiSubAgent): string => {
  const lastMessage = agent.messages[agent.messages.length - 1]
  return lastMessage ? lastMessage.content.trim() : ''
}

export interface ThreadConfigPatch {
  projectFolder?: string
  providerId?: string
  model?: string
  temperature?: number
  thinkingEffort?: string
}

const applyConfigPatch = <
  T extends {
    projectFolder: string
    providerId: string
    model: string
    temperature: number
    thinkingEffort: string
  },
>(
  node: T,
  patch: ThreadConfigPatch,
): T => {
  const nextProviderId = patch.providerId ?? node.providerId
  const providerChanged = patch.providerId !== undefined && patch.providerId !== node.providerId
  const provider = findAiProviderById(nextProviderId)
  const nextEffort = normalizeThinkingEffort(
    nextProviderId,
    patch.thinkingEffort ?? node.thinkingEffort,
  )
  return {
    ...node,
    projectFolder:
      patch.projectFolder !== undefined
        ? patch.projectFolder
        : node.projectFolder,
    providerId: nextProviderId,
    model:
      patch.model !== undefined
        ? patch.model
        : providerChanged
          ? provider.defaultModel
          : node.model,
    temperature:
      patch.temperature !== undefined
        ? clampTemperature(patch.temperature)
        : node.temperature,
    thinkingEffort: nextEffort,
  }
}

const updateSubAgentTree = (
  list: readonly AiSubAgent[],
  targetSubAgentId: string,
  updater: (agent: AiSubAgent) => AiSubAgent,
): AiSubAgent[] =>
  list.map((agent) => {
    if (agent.id === targetSubAgentId) return updater(agent)
    if (agent.subAgents.length === 0) return agent
    return {
      ...agent,
      subAgents: updateSubAgentTree(agent.subAgents, targetSubAgentId, updater),
    }
  })

export const updateThreadConfig = (
  list: readonly AiConversation[],
  conversationId: string,
  subAgentId: string | null,
  patch: ThreadConfigPatch,
): AiConversation[] =>
  list.map((conv) => {
    if (conv.id !== conversationId) return conv
    if (!subAgentId) {
      return applyConfigPatch(conv, patch)
    }
    return {
      ...conv,
      subAgents: updateSubAgentTree(conv.subAgents, subAgentId, (agent) =>
        applyConfigPatch(agent, patch),
      ),
    }
  })

const appendPreviewExchange = (
  messages: readonly AiMessage[],
  usage: AiUsageStats,
  text: string,
  metaLabel: string,
): { messages: AiMessage[]; usage: AiUsageStats } => {
  const inputAdded = estimateTokenCount(text)
  const userMessage: AiMessage = {
    id: generateId('msg-u'),
    role: 'user',
    content: text,
    createdAt: '刚刚',
  }
  const previewMessage: AiMessage = {
    id: generateId('msg-a'),
    role: 'assistant',
    content: `本地预览：尚未连接真实 LLM 接口，已保存你的输入（${metaLabel}）。`,
    createdAt: '刚刚',
    isPreviewNote: true,
  }
  const outputAdded = estimateTokenCount(previewMessage.content)
  return {
    messages: [...messages, userMessage, previewMessage],
    usage: {
      ...usage,
      inputTokens: usage.inputTokens + inputAdded,
      outputTokens: usage.outputTokens + outputAdded,
      contextUsed: usage.contextUsed + inputAdded + outputAdded,
    },
  }
}

export const appendMessageToThread = (
  list: readonly AiConversation[],
  conversationId: string,
  subAgentId: string | null,
  rawText: string,
): AiConversation[] => {
  const text = rawText.trim()
  if (!text) return [...list]
  return list.map((conv) => {
    if (conv.id !== conversationId) return conv
    if (!subAgentId) {
      const label = `${conv.providerId} · ${conv.model || '未指定模型'} · T=${conv.temperature} · effort=${conv.thinkingEffort}`
      const next = appendPreviewExchange(conv.messages, conv.usage, text, label)
      return {
        ...conv,
        messages: next.messages,
        usage: next.usage,
        updatedAt: '刚刚',
      }
    }
    return {
      ...conv,
      subAgents: updateSubAgentTree(conv.subAgents, subAgentId, (agent) => {
        const label = `${agent.name} · ${agent.providerId} · ${agent.model || '未指定模型'} · T=${agent.temperature} · effort=${agent.thinkingEffort}`
        const next = appendPreviewExchange(
          agent.messages,
          agent.usage,
          text,
          label,
        )
        return {
          ...agent,
          messages: next.messages,
          usage: next.usage,
        }
      }),
    }
  })
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const parseUsage = (raw: unknown): AiUsageStats => {
  if (!isRecord(raw)) return { ...DEFAULT_USAGE }
  return {
    inputTokens: typeof raw.inputTokens === 'number' ? raw.inputTokens : 0,
    outputTokens: typeof raw.outputTokens === 'number' ? raw.outputTokens : 0,
    elapsedMs: typeof raw.elapsedMs === 'number' ? raw.elapsedMs : 0,
    contextUsed: typeof raw.contextUsed === 'number' ? raw.contextUsed : 0,
    contextLimit:
      typeof raw.contextLimit === 'number' && raw.contextLimit > 0
        ? raw.contextLimit
        : DEFAULT_USAGE.contextLimit,
  }
}

const parseMessages = (raw: unknown): AiMessage[] => {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(isRecord)
    .map((item) => {
      const id = typeof item.id === 'string' ? item.id : ''
      const content = typeof item.content === 'string' ? item.content : ''
      const role = item.role === 'user' ? 'user' : 'assistant'
      if (!id || !content) return null
      return {
        id,
        role,
        content,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : '示例',
        isPreviewNote:
          typeof item.isPreviewNote === 'boolean'
            ? item.isPreviewNote
            : undefined,
      } satisfies AiMessage
    })
    .filter((item): item is AiMessage => item !== null)
}

const parseSubAgents = (raw: unknown, fallbackFolder: string): AiSubAgent[] => {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(isRecord)
    .map((item) => {
      const id = typeof item.id === 'string' ? item.id.trim() : ''
      const name = typeof item.name === 'string' ? item.name.trim() : ''
      if (!id || !name) return null
      const providerId =
        typeof item.providerId === 'string' ? item.providerId : 'openai'
      const provider = findAiProviderById(providerId)
      const status: AiSubAgent['status'] =
        item.status === 'running' || item.status === 'done'
          ? item.status
          : 'ready'
      return {
        id,
        name,
        role: typeof item.role === 'string' ? item.role : 'sub-agent',
        status,
        providerId: provider.id,
        model:
          typeof item.model === 'string' ? item.model : provider.defaultModel,
        temperature:
          typeof item.temperature === 'number'
            ? clampTemperature(item.temperature)
            : 0.5,
        thinkingEffort: normalizeThinkingEffort(
          provider.id,
          typeof item.thinkingEffort === 'string'
            ? item.thinkingEffort
            : undefined,
        ),
        projectFolder:
          typeof item.projectFolder === 'string'
            ? item.projectFolder
            : fallbackFolder,
        messages: parseMessages(item.messages),
        usage: parseUsage(item.usage),
        subAgents: parseSubAgents(item.subAgents, fallbackFolder),
      } satisfies AiSubAgent
    })
    .filter((item): item is AiSubAgent => item !== null)
}

export const parseStoredConversations = (
  raw: string | null,
): AiConversation[] => {
  if (!raw) return createDefaultConversations()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return createDefaultConversations()
    return parsed
      .filter(isRecord)
      .map((item) => {
        const id = typeof item.id === 'string' ? item.id.trim() : ''
        const title = typeof item.title === 'string' ? item.title.trim() : ''
        if (!id || !title) return null
        const projectFolder =
          typeof item.projectFolder === 'string'
            ? item.projectFolder
            : '~/clash-verge-rev'
        const provider = findAiProviderById(
          typeof item.providerId === 'string' ? item.providerId : 'openai',
        )
        const parsedMessages = parseMessages(item.messages)
        const parsedSubAgents = Array.isArray(item.subAgents)
          ? parseSubAgents(item.subAgents, projectFolder)
          : createSampleSubAgents(id, projectFolder)
        return {
          id,
          title,
          summary: typeof item.summary === 'string' ? item.summary : '',
          updatedAt:
            typeof item.updatedAt === 'string' ? item.updatedAt : '示例对话',
          projectFolder,
          providerId: provider.id,
          model:
            typeof item.model === 'string' ? item.model : provider.defaultModel,
          temperature:
            typeof item.temperature === 'number'
              ? clampTemperature(item.temperature)
              : 0.5,
          thinkingEffort: normalizeThinkingEffort(
            provider.id,
            typeof item.thinkingEffort === 'string'
              ? item.thinkingEffort
              : undefined,
          ),
          messages:
            parsedMessages.length > 0
              ? parsedMessages
              : [
                  {
                    id: `${id}-migrated`,
                    role: 'assistant',
                    content:
                      typeof item.summary === 'string' && item.summary
                        ? item.summary
                        : '已从旧版本会话迁移，当前尚未连接真实 LLM 接口。',
                    createdAt: '示例',
                    isPreviewNote: true,
                  },
                ],
          usage: parseUsage(item.usage),
          subAgents: parsedSubAgents,
        } satisfies AiConversation
      })
      .filter((item): item is AiConversation => item !== null)
  } catch {
    return createDefaultConversations()
  }
}

const VALID_PROVIDERS = new Set<AiWorkspaceSettings['provider']>([
  'custom',
  'openai-compatible',
  'anthropic-compatible',
])

export const parseStoredAiSettings = (
  raw: string | null,
): AiWorkspaceSettings => {
  if (!raw) return DEFAULT_AI_SETTINGS
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return DEFAULT_AI_SETTINGS
    const providerId =
      typeof parsed.providerId === 'string'
        ? findAiProviderById(parsed.providerId).id
        : DEFAULT_AI_SETTINGS.providerId
    const provider =
      typeof parsed.provider === 'string' &&
      VALID_PROVIDERS.has(parsed.provider as AiWorkspaceSettings['provider'])
        ? (parsed.provider as AiWorkspaceSettings['provider'])
        : DEFAULT_AI_SETTINGS.provider
    const port =
      typeof parsed.dshBridgePort === 'number' &&
      Number.isInteger(parsed.dshBridgePort) &&
      parsed.dshBridgePort >= 1 &&
      parsed.dshBridgePort <= 65535
        ? parsed.dshBridgePort
        : DEFAULT_AI_SETTINGS.dshBridgePort

    return {
      providerId,
      provider,
      baseUrl:
        typeof parsed.baseUrl === 'string'
          ? parsed.baseUrl
          : DEFAULT_AI_SETTINGS.baseUrl,
      model:
        typeof parsed.model === 'string'
          ? parsed.model
          : DEFAULT_AI_SETTINGS.model,
      routeThroughProxy:
        typeof parsed.routeThroughProxy === 'boolean'
          ? parsed.routeThroughProxy
          : DEFAULT_AI_SETTINGS.routeThroughProxy,
      streamResponse:
        typeof parsed.streamResponse === 'boolean'
          ? parsed.streamResponse
          : DEFAULT_AI_SETTINGS.streamResponse,
      dshEnabled:
        typeof parsed.dshEnabled === 'boolean'
          ? parsed.dshEnabled
          : DEFAULT_AI_SETTINGS.dshEnabled,
      dshBridgeHost:
        typeof parsed.dshBridgeHost === 'string' && parsed.dshBridgeHost.trim()
          ? parsed.dshBridgeHost.trim()
          : DEFAULT_AI_SETTINGS.dshBridgeHost,
      dshBridgePort: port,
      dshAutoSync:
        typeof parsed.dshAutoSync === 'boolean'
          ? parsed.dshAutoSync
          : DEFAULT_AI_SETTINGS.dshAutoSync,
    }
  } catch {
    return DEFAULT_AI_SETTINGS
  }
}

export const extractChatIdFromPath = (pathname: string): string | undefined => {
  const prefix = `${AI_ROUTES.chatPrefix}/`
  if (!pathname.startsWith(prefix)) return undefined
  const raw = pathname.slice(prefix.length)
  if (!raw || raw.includes('/')) return undefined
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}
