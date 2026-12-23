import {
  AddRounded,
  ArrowBackRounded,
  DeleteOutlineRounded,
  FolderOpenOutlined,
  SendRounded,
} from '@mui/icons-material'
import {
  alpha,
  Box,
  Button,
  IconButton,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'

import { SubAgentPanel } from '@/components/ai/sub-agent-panel'
import { ThinkingEffortBar } from '@/components/ai/thinking-effort-bar'
import { BasePage } from '@/components/base'
import { useAiWorkspace } from '@/hooks/use-ai-workspace'
import { useThemeMode } from '@/services/states'
import {
  AI_PROVIDERS,
  clampTemperature,
  findAiProviderById,
  formatDurationMs,
  formatTokenCount,
} from '@/utils/ai-providers'
import {
  AI_ROUTES,
  buildAiChatPath,
  countSubAgentsRecursive,
  findSubAgentPath,
  resolveActiveConversationId,
  type AiSubAgent,
} from '@/utils/ai-workspace'

const AiPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const mode = useThemeMode()
  const isDark = mode !== 'light'
  const { chatId } = useParams<{ chatId?: string }>()
  const {
    conversations,
    createConversation,
    deleteConversation,
    updateConfig,
    sendMessage,
  } = useAiWorkspace()

  const activeId = resolveActiveConversationId(conversations, chatId)
  const activeConversation =
    conversations.find((item) => item.id === activeId) ?? null

  const [activeSubAgentId, setActiveSubAgentId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [tempDraft, setTempDraft] = useState('0.7')
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setActiveSubAgentId(null)
  }, [activeId])

  const subAgentPath = useMemo(() => {
    if (!activeConversation || !activeSubAgentId) return null
    return findSubAgentPath(activeConversation.subAgents, activeSubAgentId)
  }, [activeConversation, activeSubAgentId])

  const activeSubAgent: AiSubAgent | null =
    subAgentPath && subAgentPath.length > 0
      ? subAgentPath[subAgentPath.length - 1]
      : null

  const activeThread = activeSubAgent ?? activeConversation
  const visibleSubAgents = activeSubAgent
    ? activeSubAgent.subAgents
    : (activeConversation?.subAgents ?? [])
  const totalSubAgentsCount = activeConversation
    ? countSubAgentsRecursive(activeConversation.subAgents)
    : 0

  useEffect(() => {
    if (activeThread) {
      setTempDraft(String(activeThread.temperature))
    }
  }, [activeThread?.id, activeThread?.temperature])

  useEffect(() => {
    const node = scrollRef.current
    if (node) {
      node.scrollTop = node.scrollHeight
    }
  }, [activeThread?.id, activeThread?.messages.length])

  const handleCreate = useCallback(() => {
    const created = createConversation()
    Promise.resolve(navigate(buildAiChatPath(created.id))).catch(console.error)
  }, [createConversation, navigate])

  const handleDeleteCurrent = useCallback(() => {
    if (!activeConversation) return
    const nextActiveId = deleteConversation(
      activeConversation.id,
      activeConversation.id,
    )
    Promise.resolve(
      navigate(nextActiveId ? buildAiChatPath(nextActiveId) : AI_ROUTES.root, {
        replace: true,
      }),
    ).catch(console.error)
  }, [activeConversation, deleteConversation, navigate])

  const handleSend = useCallback(() => {
    if (!activeConversation || !draft.trim()) return
    sendMessage(activeConversation.id, activeSubAgent?.id ?? null, draft)
    setDraft('')
  }, [activeConversation, activeSubAgent?.id, draft, sendMessage])

  const handleComposerKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.nativeEvent.isComposing) return
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        handleSend()
      }
    },
    [handleSend],
  )

  const handleTemperatureChange = useCallback(
    (rawValue: string) => {
      setTempDraft(rawValue)
      if (!activeConversation) return
      const parsed = Number.parseFloat(rawValue)
      if (Number.isFinite(parsed)) {
        updateConfig(activeConversation.id, activeSubAgent?.id ?? null, {
          temperature: clampTemperature(parsed),
        })
      }
    },
    [activeConversation, activeSubAgent?.id, updateConfig],
  )

  const handleTemperatureBlur = useCallback(() => {
    if (!activeConversation || !activeThread) return
    const parsed = Number.parseFloat(tempDraft)
    const clamped = clampTemperature(Number.isFinite(parsed) ? parsed : 0.7)
    setTempDraft(String(clamped))
    updateConfig(activeConversation.id, activeSubAgent?.id ?? null, {
      temperature: clamped,
    })
  }, [activeConversation, activeSubAgent?.id, activeThread, tempDraft, updateConfig])

  const handleBackToParent = useCallback(() => {
    if (!subAgentPath || subAgentPath.length <= 1) {
      setActiveSubAgentId(null)
      return
    }
    setActiveSubAgentId(subAgentPath[subAgentPath.length - 2].id)
  }, [subAgentPath])

  const currentProvider = findAiProviderById(activeThread?.providerId)
  const usage = activeThread?.usage
  const contextPct =
    usage && usage.contextLimit > 0
      ? Math.min(100, Math.round((usage.contextUsed / usage.contextLimit) * 100))
      : 0

  const cardBg = isDark ? '#282a36' : '#ffffff'

  return (
    <BasePage
      full
      contentStyle={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        padding: 10,
      }}
      title={
        activeConversation
          ? activeConversation.title
          : t('layout.components.navigation.aiPage.title')
      }
      header={
        <Stack direction="row" spacing={1}>
          {activeConversation && (
            <Button
              size="small"
              color="error"
              variant="outlined"
              startIcon={<DeleteOutlineRounded fontSize="small" />}
              onClick={handleDeleteCurrent}
            >
              {t('layout.components.navigation.aiPage.deleteCurrent')}
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            startIcon={<AddRounded fontSize="small" />}
            onClick={handleCreate}
          >
            {t('layout.components.navigation.aiSidebar.newConversation')}
          </Button>
        </Stack>
      }
    >
      {!activeConversation || !activeThread ? (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            px: 3,
            textAlign: 'center',
            gap: 1.5,
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            {t('layout.components.navigation.aiPage.emptyTitle')}
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: 'text.secondary', maxWidth: 420 }}
          >
            {t('layout.components.navigation.aiPage.emptyDescription')}
          </Typography>
        </Box>
      ) : (
        <Box
          sx={({ palette: { divider } }) => ({
            display: 'flex',
            flexDirection: 'column',
            flex: '1 1 auto',
            minHeight: 0,
            borderRadius: 2,
            border: `1px solid ${divider}`,
            bgcolor: cardBg,
            overflow: 'hidden',
          })}
        >
          {activeSubAgent && (
            <Box
              sx={({ palette: { mode: themeMode, primary, divider } }) => ({
                flex: '0 0 34px',
                px: 1.25,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                borderBottom: `1px solid ${divider}`,
                bgcolor:
                  themeMode === 'light'
                    ? alpha(primary.main, 0.06)
                    : alpha(primary.main, 0.14),
              })}
            >
              <Button
                size="small"
                startIcon={<ArrowBackRounded sx={{ fontSize: 15 }} />}
                onClick={handleBackToParent}
                sx={{
                  py: 0.25,
                  px: 0.75,
                  minHeight: 24,
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  textTransform: 'none',
                }}
              >
                parent agent
              </Button>
              <Typography
                component="span"
                noWrap
                sx={{ fontSize: '0.75rem', color: 'text.secondary' }}
              >
                / {activeSubAgent.name} ({activeSubAgent.role})
              </Typography>
              <Typography
                component="span"
                sx={{
                  ml: 'auto',
                  fontSize: '0.6875rem',
                  color: 'text.secondary',
                }}
              >
                sub-agent
              </Typography>
            </Box>
          )}

          <Box
            sx={{
              position: 'relative',
              flex: '1 1 auto',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <Box
              ref={scrollRef}
              sx={{
                flex: '1 1 auto',
                minWidth: 0,
                minHeight: 0,
                overflowY: 'auto',
                p: 1.5,
                pb: 8.5,
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
              }}
            >
              {activeThread.messages.map((msg) => {
                const isUser = msg.role === 'user'
                return (
                  <Box
                    key={msg.id}
                    sx={({ palette: { mode: themeMode, primary, text, divider } }) => ({
                      alignSelf: isUser ? 'flex-end' : 'flex-start',
                      maxWidth: '82%',
                      px: 1.25,
                      py: 0.85,
                      borderRadius: 1.75,
                      border: isUser ? 'none' : `1px solid ${divider}`,
                      bgcolor: isUser
                        ? themeMode === 'light'
                          ? alpha(primary.main, 0.14)
                          : alpha(primary.main, 0.34)
                        : themeMode === 'light'
                          ? alpha(text.primary, 0.03)
                          : alpha('#ffffff', 0.05),
                    })}
                  >
                    <Typography
                      sx={{
                        fontSize: '0.78125rem',
                        lineHeight: 1.5,
                        color: msg.isPreviewNote ? 'text.secondary' : 'text.primary',
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere',
                        wordBreak: 'break-word',
                      }}
                    >
                      {msg.content}
                    </Typography>
                  </Box>
                )
              })}
            </Box>

            <SubAgentPanel
              key={`${activeConversation.id}:${activeSubAgent?.id ?? 'root'}`}
              title={t('layout.components.navigation.aiPage.subAgentPanelTitle')}
              emptyLabel={t(
                'layout.components.navigation.aiPage.subAgentPanelEmpty',
              )}
              expandLabel={t(
                'layout.components.navigation.aiPage.subAgentPanelExpand',
              )}
              collapseLabel={t(
                'layout.components.navigation.aiPage.subAgentPanelCollapse',
              )}
              subAgents={visibleSubAgents}
              onSelect={(subId) => setActiveSubAgentId(subId)}
            />
          </Box>

          <Box
            sx={({ palette: { divider } }) => ({
              flex: '0 0 auto',
              borderTop: `1px solid ${divider}`,
              p: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: 0.75,
            })}
          >
            <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.75 }}>
              <TextField
                fullWidth
                multiline
                minRows={2}
                maxRows={5}
                size="small"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder={t(
                  'layout.components.navigation.aiPage.composerPlaceholder',
                )}
                slotProps={{
                  htmlInput: {
                    'aria-label': t(
                      'layout.components.navigation.aiPage.composerPlaceholder',
                    ),
                    style: {
                      fontSize: '0.8125rem',
                      lineHeight: 1.45,
                    },
                  },
                }}
              />
              <IconButton
                color="primary"
                aria-label={t('layout.components.navigation.aiPage.send')}
                disabled={!draft.trim()}
                onClick={handleSend}
                sx={({ palette: { primary, mode: themeMode } }) => ({
                  width: 34,
                  height: 34,
                  borderRadius: 1.5,
                  bgcolor: draft.trim()
                    ? primary.main
                    : themeMode === 'light'
                      ? 'action.hover'
                      : 'action.disabledBackground',
                  color: draft.trim() ? '#ffffff' : 'text.disabled',
                  '&:hover': {
                    bgcolor: draft.trim() ? primary.dark : 'action.hover',
                  },
                })}
              >
                <SendRounded sx={{ fontSize: 16 }} />
              </IconButton>
            </Box>

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 0.75,
              }}
            >
              <Box
                sx={({ palette: { divider } }) => ({
                  display: 'inline-flex',
                  alignItems: 'center',
                  height: 28,
                  px: 0.75,
                  gap: 0.5,
                  borderRadius: 1.25,
                  border: `1px solid ${divider}`,
                  minWidth: 148,
                  maxWidth: 210,
                })}
              >
                <FolderOpenOutlined
                  sx={{ fontSize: 14, color: 'text.secondary', flexShrink: 0 }}
                />
                <input
                  type="text"
                  aria-label={t(
                    'layout.components.navigation.aiPage.projectFolder',
                  )}
                  value={activeThread.projectFolder}
                  onChange={(e) =>
                    updateConfig(
                      activeConversation.id,
                      activeSubAgent?.id ?? null,
                      { projectFolder: e.target.value },
                    )
                  }
                  style={{
                    width: '100%',
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    fontSize: '0.75rem',
                    padding: 0,
                  }}
                />
              </Box>

              <Select
                size="small"
                value={currentProvider.id}
                inputProps={{
                  'aria-label': t(
                    'layout.components.navigation.aiPage.providerSelect',
                  ),
                }}
                sx={{
                  height: 28,
                  fontSize: '0.75rem',
                  minWidth: 118,
                  '& .MuiSelect-select': {
                    py: 0.25,
                    px: 1,
                  },
                }}
                onChange={(e) =>
                  updateConfig(
                    activeConversation.id,
                    activeSubAgent?.id ?? null,
                    { providerId: e.target.value },
                  )
                }
              >
                {AI_PROVIDERS.map((provider) => (
                  <MenuItem
                    key={provider.id}
                    value={provider.id}
                    sx={{ fontSize: '0.75rem' }}
                  >
                    {provider.id}
                  </MenuItem>
                ))}
              </Select>

              <Box
                sx={({ palette: { divider } }) => ({
                  display: 'inline-flex',
                  alignItems: 'center',
                  height: 28,
                  px: 0.75,
                  gap: 0.5,
                  borderRadius: 1.25,
                  border: `1px solid ${divider}`,
                  minWidth: 118,
                  maxWidth: 165,
                })}
              >
                <Typography
                  component="span"
                  sx={{ fontSize: '0.6875rem', color: 'text.secondary' }}
                >
                  model
                </Typography>
                <input
                  type="text"
                  list={`ai-models-${currentProvider.id}`}
                  aria-label={t('layout.components.navigation.aiPage.modelInput')}
                  value={activeThread.model}
                  onChange={(e) =>
                    updateConfig(
                      activeConversation.id,
                      activeSubAgent?.id ?? null,
                      { model: e.target.value },
                    )
                  }
                  style={{
                    width: '100%',
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    fontSize: '0.75rem',
                    padding: 0,
                  }}
                />
                <datalist id={`ai-models-${currentProvider.id}`}>
                  {currentProvider.modelSuggestions.map((modelName) => (
                    <option key={modelName} value={modelName} />
                  ))}
                </datalist>
              </Box>

              <Box
                sx={({ palette: { divider } }) => ({
                  display: 'inline-flex',
                  alignItems: 'center',
                  height: 28,
                  px: 0.75,
                  gap: 0.5,
                  borderRadius: 1.25,
                  border: `1px solid ${divider}`,
                })}
              >
                <Typography
                  component="span"
                  sx={{ fontSize: '0.6875rem', color: 'text.secondary' }}
                >
                  temperature:
                </Typography>
                <input
                  type="number"
                  min={0}
                  max={2}
                  step={0.1}
                  aria-label={t(
                    'layout.components.navigation.aiPage.temperature',
                  )}
                  value={tempDraft}
                  onChange={(e) => handleTemperatureChange(e.target.value)}
                  onBlur={handleTemperatureBlur}
                  style={{
                    width: 44,
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    fontSize: '0.75rem',
                    fontVariantNumeric: 'tabular-nums',
                    padding: 0,
                  }}
                />
              </Box>

              <ThinkingEffortBar
                providerId={currentProvider.id}
                value={activeThread.thinkingEffort}
                ariaLabel={t(
                  'layout.components.navigation.aiPage.thinkingEffort',
                )}
                onChange={(nextValue) =>
                  updateConfig(
                    activeConversation.id,
                    activeSubAgent?.id ?? null,
                    { thinkingEffort: nextValue },
                  )
                }
              />
            </Box>

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1.5,
                pt: 0.25,
                fontSize: '0.6875rem',
                color: 'text.secondary',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span>
                {activeSubAgent ? 'sub-agent-token' : 'token'}:{' '}
                {formatTokenCount(usage?.inputTokens ?? 0)} /{' '}
                {formatTokenCount(usage?.outputTokens ?? 0)}
              </span>
              <span>
                {activeSubAgent ? 'sub-agent-time' : 'time'}:{' '}
                {formatDurationMs(usage?.elapsedMs ?? 0)}
              </span>
              <span>
                {activeSubAgent ? 'sub-agent-context' : 'context'}:{' '}
                {formatTokenCount(usage?.contextUsed ?? 0)} /{' '}
                {formatTokenCount(usage?.contextLimit ?? 128000)} ({contextPct}
                %)
              </span>
              {!activeSubAgent && <span>sub-agent: {totalSubAgentsCount}</span>}
              <Typography
                component="span"
                sx={{ ml: 'auto', fontSize: '0.6875rem', color: 'text.secondary' }}
              >
                Enter 发送 · Shift+Enter 换行
              </Typography>
            </Box>
          </Box>
        </Box>
      )}
    </BasePage>
  )
}

export default AiPage
