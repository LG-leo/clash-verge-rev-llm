import {
  AddRounded,
  ChatBubbleOutlineRounded,
  CloseRounded,
  ExtensionOutlined,
  ScienceOutlined,
  TuneOutlined,
} from '@mui/icons-material'
import {
  alpha,
  Box,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  Typography,
} from '@mui/material'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'

import { useAiWorkspace } from '@/hooks/use-ai-workspace'
import {
  AI_ROUTES,
  buildAiChatPath,
  extractChatIdFromPath,
  resolveActiveConversationId,
} from '@/utils/ai-workspace'

export const AiSidebar = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { conversations, createConversation, deleteConversation } =
    useAiWorkspace()

  const isSettingsActive = location.pathname === AI_ROUTES.settings
  const isDshActive = location.pathname === AI_ROUTES.dshExtension
  const isElectronDemoActive = location.pathname === AI_ROUTES.electronDemo
  const isChatRoute = !isSettingsActive && !isDshActive && !isElectronDemoActive
  const routeChatId = extractChatIdFromPath(location.pathname)
  const activeChatId = isChatRoute
    ? resolveActiveConversationId(conversations, routeChatId)
    : null

  const handleAddConversation = useCallback(() => {
    const created = createConversation()
    Promise.resolve(navigate(buildAiChatPath(created.id))).catch(console.error)
  }, [createConversation, navigate])

  const handleSelectConversation = useCallback(
    (id: string) => {
      Promise.resolve(navigate(buildAiChatPath(id))).catch(console.error)
    },
    [navigate],
  )

  const handleDeleteConversation = useCallback(
    (id: string) => {
      const nextActiveId = deleteConversation(id, activeChatId ?? undefined)
      if (!isChatRoute || activeChatId !== id) return
      const target = nextActiveId
        ? buildAiChatPath(nextActiveId)
        : AI_ROUTES.root
      Promise.resolve(navigate(target, { replace: true })).catch(console.error)
    },
    [activeChatId, deleteConversation, isChatRoute, navigate],
  )

  const handleNavigate = useCallback(
    (path: string) => {
      Promise.resolve(navigate(path)).catch(console.error)
    },
    [navigate],
  )

  return (
    <nav
      className="layout-content__left ai-sidebar"
      aria-label={t('layout.components.navigation.aiSidebar.ariaLabel')}
    >
      <div className="ai-sidebar__header">
        <Typography
          component="span"
          sx={{
            fontSize: '0.9375rem',
            fontWeight: 700,
            color: 'text.primary',
            lineHeight: 1.2,
          }}
        >
          {t('layout.components.navigation.aiPage.title')}
        </Typography>
        <Tooltip
          title={t('layout.components.navigation.aiSidebar.newConversation')}
        >
          <IconButton
            size="small"
            aria-label={t(
              'layout.components.navigation.aiSidebar.newConversation',
            )}
            onClick={handleAddConversation}
            sx={{
              width: 28,
              height: 28,
              borderRadius: 1.5,
              color: 'text.secondary',
              '&:hover': {
                color: 'text.primary',
                bgcolor: 'action.hover',
              },
            }}
          >
            <AddRounded sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      </div>

      <Box className="ai-sidebar__list">
        {conversations.length === 0 ? (
          <Typography
            variant="body2"
            className="ai-sidebar__empty"
            sx={{
              px: 1.5,
              py: 1.5,
              color: 'text.secondary',
              fontSize: '0.875rem',
            }}
          >
            {t('layout.components.navigation.aiSidebar.emptyList')}
          </Typography>
        ) : (
          <List disablePadding className="ai-sidebar__items">
            {conversations.map((item) => {
              const selected = isChatRoute && activeChatId === item.id
              return (
                <ListItem
                  key={item.id}
                  disablePadding
                  className="ai-sidebar__item"
                  sx={{
                    px: 0.75,
                    py: 0.25,
                    '&:hover .ai-sidebar__delete, &:focus-within .ai-sidebar__delete':
                      {
                        opacity: 1,
                      },
                  }}
                >
                  <Box
                    sx={({ palette: { mode, primary } }) => ({
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      borderRadius: 1.5,
                      bgcolor: selected
                        ? alpha(primary.main, mode === 'light' ? 0.14 : 0.32)
                        : 'transparent',
                      transition: 'background-color 140ms ease',
                      '&:hover': {
                        bgcolor: selected
                          ? alpha(primary.main, mode === 'light' ? 0.18 : 0.36)
                          : 'action.hover',
                      },
                    })}
                  >
                    <ListItemButton
                      selected={selected}
                      onClick={() => handleSelectConversation(item.id)}
                      title={item.title}
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        minHeight: 32,
                        py: 0.5,
                        pl: 1,
                        pr: 0.25,
                        borderRadius: 1.5,
                        '&.Mui-selected, &.Mui-selected:hover': {
                          bgcolor: 'transparent',
                        },
                      }}
                    >
                      <ListItemIcon
                        sx={{
                          minWidth: 20,
                          color: selected ? 'primary.main' : 'text.secondary',
                        }}
                      >
                        <ChatBubbleOutlineRounded sx={{ fontSize: 13 }} />
                      </ListItemIcon>
                      <ListItemText
                        primary={item.title}
                        slotProps={{
                          primary: {
                            variant: 'body2',
                            noWrap: true,
                            sx: {
                              fontSize: '0.875rem',
                              lineHeight: 1.35,
                              fontWeight: selected ? 500 : 400,
                              color: selected
                                ? 'text.primary'
                                : 'text.secondary',
                            },
                          },
                        }}
                        sx={{ m: 0 }}
                      />
                    </ListItemButton>

                    <IconButton
                      size="small"
                      className="ai-sidebar__delete"
                      aria-label={t(
                        'layout.components.navigation.aiSidebar.deleteConversation',
                        { title: item.title },
                      )}
                      onClick={() => handleDeleteConversation(item.id)}
                      sx={{
                        flexShrink: 0,
                        width: 24,
                        height: 24,
                        mr: 0.25,
                        opacity: selected ? 0.72 : 0,
                        color: 'text.secondary',
                        transition: 'opacity 140ms ease, color 140ms ease',
                        '&:hover': {
                          color: 'error.main',
                          bgcolor: 'transparent',
                        },
                        '@media (hover: none)': {
                          opacity: 0.65,
                        },
                      }}
                    >
                      <CloseRounded sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Box>
                </ListItem>
              )
            })}
          </List>
        )}
      </Box>

      <List disablePadding className="ai-sidebar__footer">
        <ListItem disablePadding sx={{ px: 0.75, py: 0.25 }}>
          <ListItemButton
            selected={isSettingsActive}
            onClick={() => handleNavigate(AI_ROUTES.settings)}
            sx={({ palette: { mode, primary } }) => ({
              minHeight: 34,
              py: 0.5,
              px: 1,
              borderRadius: 1.5,
              '&.Mui-selected': {
                bgcolor: alpha(primary.main, mode === 'light' ? 0.14 : 0.32),
              },
              '&.Mui-selected:hover': {
                bgcolor: alpha(primary.main, mode === 'light' ? 0.18 : 0.36),
              },
            })}
          >
            <ListItemIcon
              sx={{
                minWidth: 24,
                color: isSettingsActive ? 'primary.main' : 'text.secondary',
              }}
            >
              <TuneOutlined sx={{ fontSize: 16 }} />
            </ListItemIcon>
            <ListItemText
              primary={t('layout.components.navigation.aiSettingsPage.title')}
              slotProps={{
                primary: {
                  variant: 'body2',
                  noWrap: true,
                  sx: {
                    fontSize: '0.875rem',
                    fontWeight: isSettingsActive ? 600 : 500,
                    color: 'text.primary',
                  },
                },
              }}
              sx={{ m: 0 }}
            />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding sx={{ px: 0.75, py: 0.25 }}>
          <ListItemButton
            selected={isDshActive}
            onClick={() => handleNavigate(AI_ROUTES.dshExtension)}
            sx={({ palette: { mode, primary } }) => ({
              minHeight: 34,
              py: 0.5,
              px: 1,
              borderRadius: 1.5,
              '&.Mui-selected': {
                bgcolor: alpha(primary.main, mode === 'light' ? 0.14 : 0.32),
              },
              '&.Mui-selected:hover': {
                bgcolor: alpha(primary.main, mode === 'light' ? 0.18 : 0.36),
              },
            })}
          >
            <ListItemIcon
              sx={{
                minWidth: 24,
                color: isDshActive ? 'primary.main' : 'text.secondary',
              }}
            >
              <ExtensionOutlined sx={{ fontSize: 16 }} />
            </ListItemIcon>
            <ListItemText
              primary={t(
                'layout.components.navigation.dshExtensionPage.title',
              )}
              slotProps={{
                primary: {
                  variant: 'body2',
                  noWrap: true,
                  sx: {
                    fontSize: '0.875rem',
                    fontWeight: isDshActive ? 600 : 500,
                    color: 'text.primary',
                  },
                },
              }}
              sx={{ m: 0 }}
            />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding sx={{ px: 0.75, py: 0.25 }}>
          <ListItemButton
            selected={isElectronDemoActive}
            onClick={() => handleNavigate(AI_ROUTES.electronDemo)}
            sx={({ palette: { mode, primary } }) => ({
              minHeight: 34,
              py: 0.5,
              px: 1,
              borderRadius: 1.5,
              '&.Mui-selected': {
                bgcolor: alpha(primary.main, mode === 'light' ? 0.14 : 0.32),
              },
              '&.Mui-selected:hover': {
                bgcolor: alpha(primary.main, mode === 'light' ? 0.18 : 0.36),
              },
            })}
          >
            <ListItemIcon
              sx={{
                minWidth: 24,
                color: isElectronDemoActive ? 'primary.main' : 'text.secondary',
              }}
            >
              <ScienceOutlined sx={{ fontSize: 16 }} />
            </ListItemIcon>
            <ListItemText
              primary={t(
                'layout.components.navigation.electronDemoPage.title',
              )}
              slotProps={{
                primary: {
                  variant: 'body2',
                  noWrap: true,
                  sx: {
                    fontSize: '0.875rem',
                    fontWeight: isElectronDemoActive ? 600 : 500,
                    color: 'text.primary',
                  },
                },
              }}
              sx={{ m: 0 }}
            />
          </ListItemButton>
        </ListItem>
      </List>
    </nav>
  )
}
