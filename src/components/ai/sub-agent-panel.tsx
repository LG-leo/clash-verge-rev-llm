import {
  AccountTreeOutlined,
  ChevronRightRounded,
  CloseFullscreenRounded,
  OpenInFullRounded,
} from '@mui/icons-material'
import { alpha, Box, ButtonBase, IconButton, Typography } from '@mui/material'
import { useEffect, useState } from 'react'

import { formatTokenCount } from '@/utils/ai-providers'
import {
  formatSubAgentCompactSummary,
  getLatestSubAgentMessagePreview,
  type AiSubAgent,
} from '@/utils/ai-workspace'

interface SubAgentPanelProps {
  title: string
  emptyLabel: string
  expandLabel: string
  collapseLabel: string
  subAgents: readonly AiSubAgent[]
  onSelect: (subAgentId: string) => void
}

const STATUS_LABEL: Record<AiSubAgent['status'], string> = {
  ready: '就绪',
  running: '运行中',
  done: '完成',
}

export const SubAgentPanel = ({
  title,
  emptyLabel,
  expandLabel,
  collapseLabel,
  subAgents,
  onSelect,
}: SubAgentPanelProps) => {
  const [expanded, setExpanded] = useState(false)
  const compactSummary = formatSubAgentCompactSummary(subAgents)

  useEffect(() => {
    if (!expanded) return
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpanded(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [expanded])

  return (
    <Box
      component="aside"
      aria-label={title}
      data-testid="sub-agent-window"
      data-expanded={expanded ? 'true' : 'false'}
      sx={{
        position: 'absolute',
        right: 12,
        bottom: 12,
        zIndex: 10,
        display: 'flex',
        flexDirection: 'column',
        maxWidth: 'calc(100% - 24px)',
        maxHeight: 'calc(100% - 24px)',
      }}
    >
      {!expanded ? (
        <ButtonBase
          type="button"
          aria-expanded={false}
          aria-label={expandLabel}
          onClick={() => setExpanded(true)}
          sx={({ palette: { mode, primary, divider } }) => ({
            width: subAgents.length > 0 ? 208 : 'auto',
            minWidth: 156,
            maxWidth: '100%',
            px: 1.125,
            py: 0.75,
            borderRadius: 1.5,
            border: `1px solid ${divider}`,
            bgcolor:
              mode === 'light'
                ? alpha('#ffffff', 0.92)
                : alpha('#282a36', 0.92),
            backdropFilter: 'blur(10px)',
            boxShadow: `0 4px 16px ${alpha('#000000', mode === 'light' ? 0.08 : 0.36)}`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            gap: 0.25,
            textAlign: 'left',
            transition:
              'border-color 140ms ease, background-color 140ms ease, transform 140ms ease',
            '&:hover': {
              borderColor: primary.main,
              bgcolor:
                mode === 'light'
                  ? alpha('#ffffff', 0.98)
                  : alpha('#2f3241', 0.96),
            },
            '&:focus-visible': {
              outline: `2px solid ${primary.main}`,
              outlineOffset: 2,
            },
          })}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.625,
              minWidth: 0,
            }}
          >
            <AccountTreeOutlined
              sx={{ fontSize: 13, color: 'text.secondary', flexShrink: 0 }}
            />
            <Typography
              component="span"
              noWrap
              sx={{
                fontSize: '0.75rem',
                fontWeight: 600,
                color: 'text.primary',
                lineHeight: 1.25,
              }}
            >
              {title}
            </Typography>
            <Typography
              component="span"
              sx={{
                ml: 'auto',
                fontSize: '0.6875rem',
                color: 'text.secondary',
                fontVariantNumeric: 'tabular-nums',
                flexShrink: 0,
              }}
            >
              {subAgents.length}
            </Typography>
            <OpenInFullRounded
              sx={{ fontSize: 12, color: 'text.secondary', flexShrink: 0 }}
            />
          </Box>
          {compactSummary && (
            <Typography
              noWrap
              sx={{
                fontSize: '0.6875rem',
                color: 'text.secondary',
                lineHeight: 1.25,
              }}
            >
              {compactSummary}
            </Typography>
          )}
        </ButtonBase>
      ) : (
        <Box
          role="region"
          aria-label={title}
          sx={({ palette: { mode, divider } }) => ({
            width: 332,
            maxWidth: '100%',
            maxHeight: 'min(360px, 100%)',
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 1.75,
            border: `1px solid ${divider}`,
            bgcolor:
              mode === 'light'
                ? alpha('#ffffff', 0.96)
                : alpha('#282a36', 0.96),
            backdropFilter: 'blur(12px)',
            boxShadow: `0 10px 28px ${alpha('#000000', mode === 'light' ? 0.12 : 0.44)}`,
            overflow: 'hidden',
            transformOrigin: 'bottom right',
            '@keyframes subAgentExpandIn': {
              from: {
                opacity: 0,
                transform: 'translateY(6px) scale(0.97)',
              },
              to: {
                opacity: 1,
                transform: 'translateY(0) scale(1)',
              },
            },
            animation: 'subAgentExpandIn 180ms cubic-bezier(0.16, 1, 0.3, 1)',
            '@media (prefers-reduced-motion: reduce)': {
              animation: 'none',
            },
          })}
        >
          <Box
            sx={({ palette: { mode, divider, text } }) => ({
              flex: '0 0 auto',
              px: 1.25,
              py: 0.75,
              borderBottom: `1px solid ${divider}`,
              bgcolor:
                mode === 'light'
                  ? alpha(text.primary, 0.02)
                  : alpha('#000000', 0.16),
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
            })}
          >
            <AccountTreeOutlined
              sx={{ fontSize: 14, color: 'primary.main', flexShrink: 0 }}
            />
            <Typography
              component="span"
              noWrap
              sx={{
                fontSize: '0.78125rem',
                fontWeight: 600,
                color: 'text.primary',
              }}
            >
              {title}
            </Typography>
            <Typography
              component="span"
              sx={{
                fontSize: '0.6875rem',
                color: 'text.secondary',
                fontVariantNumeric: 'tabular-nums',
                flexShrink: 0,
              }}
            >
              · {subAgents.length}
            </Typography>
            <IconButton
              size="small"
              aria-expanded={true}
              aria-label={collapseLabel}
              onClick={() => setExpanded(false)}
              sx={{
                ml: 'auto',
                width: 26,
                height: 26,
                borderRadius: 1,
                color: 'text.secondary',
                '&:hover': {
                  color: 'text.primary',
                  bgcolor: 'action.hover',
                },
              }}
            >
              <CloseFullscreenRounded sx={{ fontSize: 14 }} />
            </IconButton>
          </Box>

          <Box
            sx={{
              flex: '1 1 auto',
              minHeight: 0,
              overflowY: 'auto',
              p: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: 0.625,
            }}
          >
            {subAgents.length === 0 ? (
              <Typography
                sx={{
                  px: 0.5,
                  py: 1.5,
                  fontSize: '0.75rem',
                  color: 'text.secondary',
                  textAlign: 'center',
                }}
              >
                {emptyLabel}
              </Typography>
            ) : (
              subAgents.map((agent) => {
                const totalTokens =
                  agent.usage.inputTokens + agent.usage.outputTokens
                const preview = getLatestSubAgentMessagePreview(agent)
                return (
                  <ButtonBase
                    key={agent.id}
                    type="button"
                    onClick={() => onSelect(agent.id)}
                    sx={({ palette: { mode, primary, divider, text } }) => ({
                      width: '100%',
                      textAlign: 'left',
                      p: 1,
                      borderRadius: 1.25,
                      border: `1px solid ${divider}`,
                      bgcolor:
                        mode === 'light'
                          ? alpha(text.primary, 0.015)
                          : alpha('#ffffff', 0.03),
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 0.75,
                      transition:
                        'border-color 140ms ease, background-color 140ms ease',
                      '&:hover': {
                        borderColor: primary.main,
                        bgcolor: alpha(
                          primary.main,
                          mode === 'light' ? 0.06 : 0.14,
                        ),
                      },
                      '&:focus-visible': {
                        outline: `2px solid ${primary.main}`,
                        outlineOffset: 1,
                      },
                    })}
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'baseline',
                          gap: 0.625,
                          minWidth: 0,
                        }}
                      >
                        <Typography
                          noWrap
                          sx={{
                            fontSize: '0.78125rem',
                            fontWeight: 600,
                            color: 'text.primary',
                            lineHeight: 1.3,
                          }}
                        >
                          {agent.name}
                        </Typography>
                        <Typography
                          noWrap
                          sx={{
                            fontSize: '0.6875rem',
                            color: 'text.secondary',
                            lineHeight: 1.3,
                          }}
                        >
                          {agent.role}
                        </Typography>
                      </Box>
                      <Typography
                        noWrap
                        sx={{
                          mt: 0.25,
                          fontSize: '0.6875rem',
                          color: 'text.secondary',
                          fontVariantNumeric: 'tabular-nums',
                          lineHeight: 1.3,
                        }}
                      >
                        {STATUS_LABEL[agent.status]} · {agent.model} ·{' '}
                        {formatTokenCount(totalTokens)} tok
                      </Typography>
                      {preview && (
                        <Typography
                          noWrap
                          sx={{
                            mt: 0.375,
                            fontSize: '0.6875rem',
                            color: 'text.secondary',
                            lineHeight: 1.35,
                          }}
                        >
                          {preview}
                        </Typography>
                      )}
                    </Box>
                    <ChevronRightRounded
                      sx={{
                        fontSize: 16,
                        color: 'text.secondary',
                        mt: 0.15,
                        flexShrink: 0,
                      }}
                    />
                  </ButtonBase>
                )
              })
            )}
          </Box>
        </Box>
      )}
    </Box>
  )
}
