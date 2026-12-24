import {
  AddCircleOutlineRounded,
  DeleteOutlineRounded,
  ExtensionOutlined,
  RestartAltRounded,
  SearchRounded,
} from '@mui/icons-material'
import {
  alpha,
  Box,
  Button,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { BasePage, Switch } from '@/components/base'
import {
  SettingItem,
  SettingList,
} from '@/components/setting/mods/setting-comp'
import { useAiWorkspace } from '@/hooks/use-ai-workspace'
import { useThemeMode } from '@/services/states'
import {
  addDshCommunityPlugin,
  AI_ROUTES,
  DEFAULT_DSH_SETTINGS,
  filterDshCommunityPlugins,
  removeDshCommunityPlugin,
  toggleDshCommunityPlugin,
  type DshPluginProtocol,
} from '@/utils/ai-workspace'

const MANIFEST_SNIPPET = `{
  "id": "my-dsh-plugin",
  "protocol": "mcp | harness-hook | context-provider | sub-agent",
  "entry": "npx -y @org/dsh-plugin",
  "capabilities": ["tools", "hooks", "sub-agents"]
}`

const DshExtensionPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const mode = useThemeMode()
  const isDark = mode !== 'light'
  const { settings, updateSettings } = useAiWorkspace()

  const [query, setQuery] = useState('')
  const [protocolFilter, setProtocolFilter] = useState<
    DshPluginProtocol | 'all'
  >('all')

  const [pluginName, setPluginName] = useState('')
  const [pluginSource, setPluginSource] = useState('')
  const [pluginProtocol, setPluginProtocol] = useState<DshPluginProtocol>('mcp')
  const [pluginEntry, setPluginEntry] = useState('')
  const [pluginDescription, setPluginDescription] = useState('')

  const enabledCount = useMemo(
    () => settings.dshPlugins.filter((item) => item.enabled).length,
    [settings.dshPlugins],
  )

  const filteredPlugins = useMemo(
    () =>
      filterDshCommunityPlugins(settings.dshPlugins, query, protocolFilter),
    [protocolFilter, query, settings.dshPlugins],
  )

  const getProtocolLabel = (protocol: DshPluginProtocol): string => {
    switch (protocol) {
      case 'mcp':
        return t('layout.components.navigation.dshExtensionPage.protocolMcp')
      case 'harness-hook':
        return t('layout.components.navigation.dshExtensionPage.protocolHook')
      case 'context-provider':
        return t(
          'layout.components.navigation.dshExtensionPage.protocolContext',
        )
      case 'sub-agent':
        return t(
          'layout.components.navigation.dshExtensionPage.protocolSubAgent',
        )
    }
  }

  const handleConnectPlugin = (event: FormEvent) => {
    event.preventDefault()
    const result = addDshCommunityPlugin(settings.dshPlugins, {
      name: pluginName,
      source: pluginSource,
      protocol: pluginProtocol,
      entry: pluginEntry,
      description: pluginDescription,
    })
    if (!result) return
    updateSettings({ dshPlugins: result.nextPlugins })
    setPluginName('')
    setPluginSource('')
    setPluginEntry('')
    setPluginDescription('')
  }

  const handleTogglePlugin = (pluginId: string, checked: boolean) => {
    updateSettings({
      dshPlugins: toggleDshCommunityPlugin(
        settings.dshPlugins,
        pluginId,
        checked,
      ),
    })
  }

  const handleRemovePlugin = (pluginId: string) => {
    updateSettings({
      dshPlugins: removeDshCommunityPlugin(settings.dshPlugins, pluginId),
    })
  }

  const canConnect = Boolean(pluginName.trim() && pluginSource.trim())
  const cardBg = isDark ? '#282a36' : '#ffffff'

  return (
    <BasePage
      title={t('layout.components.navigation.dshExtensionPage.title')}
      header={
        <Button
          size="small"
          variant="outlined"
          startIcon={<RestartAltRounded fontSize="small" />}
          onClick={() => updateSettings(DEFAULT_DSH_SETTINGS)}
        >
          {t('layout.components.navigation.dshExtensionPage.resetDefaults')}
        </Button>
      }
    >
      <Stack spacing={1.5}>
        <Box
          sx={({ palette: { divider } }) => ({
            borderRadius: 2,
            backgroundColor: cardBg,
            border: `1px solid ${divider}`,
            px: 2,
            py: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.5,
          })}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={({ palette: { primary, mode: themeMode } }) => ({
                width: 36,
                height: 36,
                borderRadius: 1.75,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: alpha(
                  primary.main,
                  themeMode === 'light' ? 0.1 : 0.24,
                ),
                color: 'primary.main',
                flexShrink: 0,
              })}
            >
              <ExtensionOutlined sx={{ fontSize: 20 }} />
            </Box>
            <Box>
              <Typography sx={{ fontSize: '0.95rem', fontWeight: 700 }}>
                {t('layout.components.navigation.dshExtensionPage.subtitle')}
              </Typography>
              <Typography
                variant="body2"
                sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}
              >
                {settings.dshEnabled
                  ? t(
                      'layout.components.navigation.dshExtensionPage.statusActive',
                      {
                        enabled: enabledCount,
                        total: settings.dshPlugins.length,
                      },
                    )
                  : t(
                      'layout.components.navigation.dshExtensionPage.statusPaused',
                      {
                        total: settings.dshPlugins.length,
                      },
                    )}
              </Typography>
            </Box>
          </Box>

          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => {
                Promise.resolve(navigate(AI_ROUTES.settings)).catch(
                  console.error,
                )
              }}
            >
              {t('layout.components.navigation.dshExtensionPage.openAiSettings')}
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={() => {
                Promise.resolve(navigate(AI_ROUTES.root)).catch(console.error)
              }}
            >
              {t(
                'layout.components.navigation.dshExtensionPage.openAiWorkspace',
              )}
            </Button>
          </Stack>
        </Box>

        <Grid container spacing={1.5} columns={{ xs: 6, sm: 6, md: 12 }}>
          <Grid size={6}>
            <Box sx={{ borderRadius: 2, backgroundColor: cardBg, height: '100%' }}>
              <SettingList
                title={t(
                  'layout.components.navigation.dshExtensionPage.gatewaySection',
                )}
              >
                <SettingItem
                  label={t(
                    'layout.components.navigation.dshExtensionPage.enablePortal',
                  )}
                >
                  <Switch
                    edge="end"
                    checked={settings.dshEnabled}
                    onChange={(_, checked) =>
                      updateSettings({ dshEnabled: checked })
                    }
                  />
                </SettingItem>

                <SettingItem
                  label={t(
                    'layout.components.navigation.dshExtensionPage.autoDiscover',
                  )}
                >
                  <Switch
                    edge="end"
                    checked={settings.dshAutoDiscoverWorkspace}
                    onChange={(_, checked) =>
                      updateSettings({ dshAutoDiscoverWorkspace: checked })
                    }
                  />
                </SettingItem>

                <SettingItem
                  label={t(
                    'layout.components.navigation.dshExtensionPage.manifestPath',
                  )}
                >
                  <TextField
                    size="small"
                    value={settings.dshWorkspaceManifestPath}
                    placeholder={t(
                      'layout.components.navigation.dshExtensionPage.manifestPathPlaceholder',
                    )}
                    slotProps={{
                      htmlInput: {
                        'aria-label': t(
                          'layout.components.navigation.dshExtensionPage.manifestPath',
                        ),
                        style: {
                          fontSize: '0.8125rem',
                          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                        },
                      },
                    }}
                    sx={{ width: 220, maxWidth: '58%' }}
                    onChange={(e) =>
                      updateSettings({
                        dshWorkspaceManifestPath: e.target.value,
                      })
                    }
                  />
                </SettingItem>

                <Box sx={{ px: 2, pt: 0.75, pb: 2, display: 'grid', gap: 1 }}>
                  <Typography
                    sx={{
                      fontSize: '0.8125rem',
                      fontWeight: 700,
                      color: 'text.primary',
                    }}
                  >
                    {t(
                      'layout.components.navigation.dshExtensionPage.specTitle',
                    )}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      color: 'text.secondary',
                      fontSize: '0.78125rem',
                      lineHeight: 1.5,
                    }}
                  >
                    {t(
                      'layout.components.navigation.dshExtensionPage.specDescription',
                    )}
                  </Typography>
                  <Box
                    component="pre"
                    sx={({ palette: { divider, text } }) => ({
                      m: 0,
                      p: 1.25,
                      borderRadius: 1.5,
                      border: `1px solid ${divider}`,
                      bgcolor: alpha(text.primary, isDark ? 0.06 : 0.03),
                      fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                      fontSize: '0.72rem',
                      lineHeight: 1.45,
                      color: 'text.secondary',
                      overflowX: 'auto',
                    })}
                  >
                    {MANIFEST_SNIPPET}
                  </Box>
                </Box>
              </SettingList>
            </Box>
          </Grid>

          <Grid size={6}>
            <Box
              component="form"
              onSubmit={handleConnectPlugin}
              sx={{ borderRadius: 2, backgroundColor: cardBg, height: '100%' }}
            >
              <SettingList
                title={t(
                  'layout.components.navigation.dshExtensionPage.connectSection',
                )}
              >
                <Box sx={{ px: 2, pt: 0.5, pb: 2, display: 'grid', gap: 1.15 }}>
                  <TextField
                    size="small"
                    fullWidth
                    label={t(
                      'layout.components.navigation.dshExtensionPage.pluginName',
                    )}
                    placeholder={t(
                      'layout.components.navigation.dshExtensionPage.pluginNamePlaceholder',
                    )}
                    value={pluginName}
                    onChange={(e) => setPluginName(e.target.value)}
                  />

                  <TextField
                    size="small"
                    fullWidth
                    label={t(
                      'layout.components.navigation.dshExtensionPage.pluginSource',
                    )}
                    placeholder={t(
                      'layout.components.navigation.dshExtensionPage.pluginSourcePlaceholder',
                    )}
                    value={pluginSource}
                    onChange={(e) => setPluginSource(e.target.value)}
                  />

                  <Select
                    size="small"
                    fullWidth
                    value={pluginProtocol}
                    inputProps={{
                      'aria-label': t(
                        'layout.components.navigation.dshExtensionPage.pluginProtocol',
                      ),
                    }}
                    onChange={(e) =>
                      setPluginProtocol(e.target.value as DshPluginProtocol)
                    }
                  >
                    <MenuItem value="mcp">
                      {t(
                        'layout.components.navigation.dshExtensionPage.protocolMcp',
                      )}
                    </MenuItem>
                    <MenuItem value="harness-hook">
                      {t(
                        'layout.components.navigation.dshExtensionPage.protocolHook',
                      )}
                    </MenuItem>
                    <MenuItem value="context-provider">
                      {t(
                        'layout.components.navigation.dshExtensionPage.protocolContext',
                      )}
                    </MenuItem>
                    <MenuItem value="sub-agent">
                      {t(
                        'layout.components.navigation.dshExtensionPage.protocolSubAgent',
                      )}
                    </MenuItem>
                  </Select>

                  <TextField
                    size="small"
                    fullWidth
                    label={t(
                      'layout.components.navigation.dshExtensionPage.pluginEntry',
                    )}
                    placeholder={t(
                      'layout.components.navigation.dshExtensionPage.pluginEntryPlaceholder',
                    )}
                    value={pluginEntry}
                    onChange={(e) => setPluginEntry(e.target.value)}
                  />

                  <TextField
                    size="small"
                    fullWidth
                    multiline
                    minRows={2}
                    maxRows={4}
                    label={t(
                      'layout.components.navigation.dshExtensionPage.pluginDescription',
                    )}
                    placeholder={t(
                      'layout.components.navigation.dshExtensionPage.pluginDescriptionPlaceholder',
                    )}
                    value={pluginDescription}
                    onChange={(e) => setPluginDescription(e.target.value)}
                  />

                  <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="submit"
                      size="small"
                      variant="contained"
                      disabled={!canConnect}
                      startIcon={<AddCircleOutlineRounded fontSize="small" />}
                    >
                      {t(
                        'layout.components.navigation.dshExtensionPage.connectButton',
                      )}
                    </Button>
                  </Box>
                </Box>
              </SettingList>
            </Box>
          </Grid>
        </Grid>

        <Box sx={{ borderRadius: 2, backgroundColor: cardBg, p: 2 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1,
              mb: 1.5,
            }}
          >
            <Box>
              <Typography sx={{ fontSize: '1rem', fontWeight: 700 }}>
                {t(
                  'layout.components.navigation.dshExtensionPage.registryTitle',
                )}
              </Typography>
              <Typography
                sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.25 }}
              >
                {t(
                  'layout.components.navigation.dshExtensionPage.registryHint',
                )}
              </Typography>
            </Box>

            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
              <Select
                size="small"
                value={protocolFilter}
                inputProps={{
                  'aria-label': t(
                    'layout.components.navigation.dshExtensionPage.filterProtocol',
                  ),
                }}
                sx={{ height: 32, fontSize: '0.75rem', minWidth: 145 }}
                onChange={(e) =>
                  setProtocolFilter(e.target.value as DshPluginProtocol | 'all')
                }
              >
                <MenuItem value="all" sx={{ fontSize: '0.75rem' }}>
                  {t(
                    'layout.components.navigation.dshExtensionPage.protocolAll',
                  )}
                </MenuItem>
                <MenuItem value="mcp" sx={{ fontSize: '0.75rem' }}>
                  {t(
                    'layout.components.navigation.dshExtensionPage.protocolMcp',
                  )}
                </MenuItem>
                <MenuItem value="harness-hook" sx={{ fontSize: '0.75rem' }}>
                  {t(
                    'layout.components.navigation.dshExtensionPage.protocolHook',
                  )}
                </MenuItem>
                <MenuItem value="context-provider" sx={{ fontSize: '0.75rem' }}>
                  {t(
                    'layout.components.navigation.dshExtensionPage.protocolContext',
                  )}
                </MenuItem>
                <MenuItem value="sub-agent" sx={{ fontSize: '0.75rem' }}>
                  {t(
                    'layout.components.navigation.dshExtensionPage.protocolSubAgent',
                  )}
                </MenuItem>
              </Select>

              <TextField
                size="small"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  'layout.components.navigation.dshExtensionPage.searchPlugins',
                )}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchRounded sx={{ fontSize: 16 }} />
                      </InputAdornment>
                    ),
                  },
                  htmlInput: {
                    'aria-label': t(
                      'layout.components.navigation.dshExtensionPage.searchPlugins',
                    ),
                    style: { fontSize: '0.75rem' },
                  },
                }}
                sx={{ width: 220 }}
              />
            </Stack>
          </Box>

          <Stack spacing={1}>
            {filteredPlugins.map((plugin) => (
              <Box
                key={plugin.id}
                sx={({ palette: { primary, divider, mode: themeMode } }) => ({
                  px: 1.5,
                  py: 1.15,
                  borderRadius: 1.5,
                  border: `1px solid ${plugin.enabled && settings.dshEnabled ? primary.main : divider}`,
                  bgcolor:
                    plugin.enabled && settings.dshEnabled
                      ? alpha(
                          primary.main,
                          themeMode === 'light' ? 0.05 : 0.16,
                        )
                      : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                })}
              >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 1,
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: '0.875rem',
                        fontWeight: 700,
                        color: 'text.primary',
                      }}
                    >
                      {plugin.name}
                    </Typography>
                    <Typography
                      component="span"
                      sx={{
                        fontSize: '0.72rem',
                        fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                        color: 'primary.main',
                        fontWeight: 600,
                      }}
                    >
                      {getProtocolLabel(plugin.protocol)} · v{plugin.version}
                    </Typography>
                    <Typography
                      component="span"
                      sx={{
                        fontSize: '0.72rem',
                        color: 'text.secondary',
                      }}
                    >
                      {plugin.builtIn
                        ? t(
                            'layout.components.navigation.dshExtensionPage.builtInBadge',
                          )
                        : t(
                            'layout.components.navigation.dshExtensionPage.customBadge',
                          )}
                    </Typography>
                  </Box>

                  <Typography
                    sx={{
                      fontSize: '0.78125rem',
                      color: 'text.secondary',
                      mt: 0.35,
                    }}
                  >
                    {plugin.description}
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: '0.72rem',
                      fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                      color: 'text.secondary',
                      mt: 0.45,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {plugin.source} → {plugin.entry}
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  {!plugin.builtIn && (
                    <IconButton
                      size="small"
                      aria-label={`${t('layout.components.navigation.dshExtensionPage.removePlugin')} ${plugin.name}`}
                      onClick={() => handleRemovePlugin(plugin.id)}
                      sx={{
                        color: 'text.secondary',
                        '&:hover': { color: 'error.main' },
                      }}
                    >
                      <DeleteOutlineRounded sx={{ fontSize: 18 }} />
                    </IconButton>
                  )}
                  <Switch
                    checked={plugin.enabled}
                    disabled={!settings.dshEnabled}
                    slotProps={{
                      input: {
                        'aria-label': plugin.name,
                      },
                    }}
                    onChange={(_, checked) =>
                      handleTogglePlugin(plugin.id, checked)
                    }
                  />
                </Box>
              </Box>
            ))}

            {filteredPlugins.length === 0 && (
              <Typography
                sx={{
                  fontSize: '0.8125rem',
                  color: 'text.secondary',
                  py: 2.5,
                  textAlign: 'center',
                }}
              >
                {t('layout.components.navigation.dshExtensionPage.emptyPlugins')}
              </Typography>
            )}
          </Stack>
        </Box>
      </Stack>
    </BasePage>
  )
}

export default DshExtensionPage
