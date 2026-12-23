import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import {
  addConversation,
  AI_CONVERSATIONS_STORAGE_KEY,
  AI_SETTINGS_STORAGE_KEY,
  appendMessageToThread,
  createDefaultConversations,
  DEFAULT_AI_SETTINGS,
  parseStoredAiSettings,
  parseStoredConversations,
  removeConversation,
  renameConversation,
  updateThreadConfig,
  type AiConversation,
  type AiWorkspaceSettings,
  type ThreadConfigPatch,
} from '@/utils/ai-workspace'

interface AiWorkspaceContextValue {
  conversations: AiConversation[]
  settings: AiWorkspaceSettings
  createConversation: (title?: string) => AiConversation
  deleteConversation: (id: string, activeId?: string) => string | null
  updateConversationTitle: (id: string, title: string) => void
  updateConfig: (
    conversationId: string,
    subAgentId: string | null,
    patch: ThreadConfigPatch,
  ) => void
  sendMessage: (
    conversationId: string,
    subAgentId: string | null,
    text: string,
  ) => void
  updateSettings: (patch: Partial<AiWorkspaceSettings>) => void
  resetDefaultConversations: () => void
}

const AiWorkspaceContext = createContext<AiWorkspaceContextValue | null>(null)

const readStorage = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const writeStorage = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota or sandbox errors in preview environments.
  }
}

export const AiWorkspaceProvider = ({ children }: { children: ReactNode }) => {
  const [conversations, setConversations] = useState<AiConversation[]>(() =>
    parseStoredConversations(readStorage(AI_CONVERSATIONS_STORAGE_KEY)),
  )
  const [settings, setSettings] = useState<AiWorkspaceSettings>(() =>
    parseStoredAiSettings(readStorage(AI_SETTINGS_STORAGE_KEY)),
  )

  useEffect(() => {
    writeStorage(AI_CONVERSATIONS_STORAGE_KEY, JSON.stringify(conversations))
  }, [conversations])

  useEffect(() => {
    writeStorage(AI_SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  }, [settings])

  const createConversation = useCallback(
    (title?: string): AiConversation => {
      const result = addConversation(conversations, title, undefined, {
        providerId: settings.providerId,
        model: settings.model,
      })
      setConversations(result.nextList)
      return result.created
    },
    [conversations, settings.model, settings.providerId],
  )

  const deleteConversation = useCallback(
    (id: string, activeId?: string): string | null => {
      const result = removeConversation(conversations, id, activeId)
      setConversations(result.nextList)
      return result.nextActiveId
    },
    [conversations],
  )

  const updateConversationTitle = useCallback((id: string, title: string) => {
    setConversations((prev) => renameConversation(prev, id, title))
  }, [])

  const updateConfig = useCallback(
    (
      conversationId: string,
      subAgentId: string | null,
      patch: ThreadConfigPatch,
    ) => {
      setConversations((prev) =>
        updateThreadConfig(prev, conversationId, subAgentId, patch),
      )
    },
    [],
  )

  const sendMessage = useCallback(
    (conversationId: string, subAgentId: string | null, text: string) => {
      setConversations((prev) =>
        appendMessageToThread(prev, conversationId, subAgentId, text),
      )
    },
    [],
  )

  const updateSettings = useCallback((patch: Partial<AiWorkspaceSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const resetDefaultConversations = useCallback(() => {
    setConversations(createDefaultConversations())
  }, [])

  const value = useMemo<AiWorkspaceContextValue>(
    () => ({
      conversations,
      settings,
      createConversation,
      deleteConversation,
      updateConversationTitle,
      updateConfig,
      sendMessage,
      updateSettings,
      resetDefaultConversations,
    }),
    [
      conversations,
      settings,
      createConversation,
      deleteConversation,
      updateConversationTitle,
      updateConfig,
      sendMessage,
      updateSettings,
      resetDefaultConversations,
    ],
  )

  return (
    <AiWorkspaceContext.Provider value={value}>
      {children}
    </AiWorkspaceContext.Provider>
  )
}

export const useAiWorkspace = (): AiWorkspaceContextValue => {
  const context = useContext(AiWorkspaceContext)
  if (!context) {
    return {
      conversations: createDefaultConversations(),
      settings: DEFAULT_AI_SETTINGS,
      createConversation: (title) => addConversation([], title).created,
      deleteConversation: () => null,
      updateConversationTitle: () => {},
      updateConfig: () => {},
      sendMessage: () => {},
      updateSettings: () => {},
      resetDefaultConversations: () => {},
    }
  }
  return context
}
