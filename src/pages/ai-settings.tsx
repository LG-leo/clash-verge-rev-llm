import {
  CheckCircleOutlineRounded,
  ErrorOutlineRounded,
  SearchRounded,
  WarningAmberRounded,
} from '@mui/icons-material'
import {
  alpha,
  Box,
  ButtonBase,
  Grid,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BasePage, Switch } from '@/components/base'
import {
  SettingItem,
  SettingList,
} from '@/components/setting/mods/setting-comp'
import { useAiWorkspace } from '@/hooks/use-ai-workspace'
import { useThemeMode } from '@/services/states'
import {
  AI_PROVIDER_CATEGORIES,
  filterAiProviders,
  type AiProviderCategory,
  type AiProviderDefinition,
} from '@/utils/ai-providers'
import type { AiWorkspaceSettings } from '@/utils/ai-workspace'

const STATUS_META = {
  verified: {
    Icon: CheckCircleOutlineRounded,
    color: 'success.main',
    label: '已核对',
  },
  warning: {
    Icon: WarningAmberRounded,
    color: 'warning.main',
    label: '需核对',
  },
  unverified: {
    Icon: ErrorOutlineRounded,
    color: 'error.main',
    label: '未查到',
  },
} as const

const AiSettingsPage = () => {
  const { t, i18n } = useTranslation()
  const mode = useThemeMode()
  const isDark = mode !== 'light'
  const isZh = i18n.language.startsWith('zh')
  const { settings, updateSettings } = useAiWorkspace()

  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<
    AiProviderCategory | 'all'
  >('all')

  const filteredProviders = useMemo(
    () => filterAiProviders(query, categoryFilter),
    [categoryFilter, query],
  )

  const groupedProviders = useMemo(
    () =>
      AI_PROVIDER_CATEGORIES.map((category) => ({
        ...category,
        items: filteredProviders.filter(
          (provider) => provider.category === category.id,
        ),
      })).filter((group) => group.items.length > 0),
    [filteredProviders],
  )

  const handleSelectProvider = (provider: AiProviderDefinition) => {
    updateSettings({
      providerId: provider.id,
      provider: provider.protocol,
      baseUrl: provider.baseUrl,
      model: provider.defaultModel,
    })
  }

  const cardBg = isDark ? '#282a36' : '#ffffff'

  return (
    <BasePage title={t('layout.components.navigation.aiSettingsPage.title')}>
      <Stack spacing={1.5}>
        <Grid container spacing={1.5} columns={{ xs: 6, sm: 6, md: 12 }}>
          <Grid size={6}>
            <Box sx={{ borderRadius: 2, backgroundColor: cardBg }}>
              <SettingList
                title={t(
                  'layout.components.navigation.aiSettingsPage.endpointSection',
                )}
              >
                <SettingItem
                  label={t(
                    'layout.components.navigation.aiSettingsPage.provider',
                  )}
                >
                  <Select
                    size="small"
                    value={settings.provider}
                    inputProps={{
                      'aria-label': t(
                        'layout.components.navigation.aiSettingsPage.provider',
                      ),
                    }}
                    sx={{ width: 280, maxWidth: '60%' }}
                    onChange={(e) =>
                      updateSettings({
                        provider: e.target
                          .value as AiWorkspaceSettings['provider'],
                      })
                    }
                  >
                    <MenuItem value="openai-compatible">
                      OpenAI Compatible
                    </MenuItem>
                    <MenuItem value="anthropic-compatible">
                      Anthropic Compatible
                    </MenuItem>
                    <MenuItem value="custom">
                      {t(
                        'layout.components.navigation.aiSettingsPage.providerCustom',
                      )}
                    </MenuItem>
                  </Select>
                </SettingItem>

                <SettingItem
                  label={t(
                    'layout.components.navigation.aiSettingsPage.baseUrl',
                  )}
                >
                  <TextField
                    size="small"
                    value={settings.baseUrl}
                    placeholder="https://api.openai.com/v1"
                    slotProps={{
                      htmlInput: {
                        'aria-label': t(
                          'layout.components.navigation.aiSettingsPage.baseUrl',
                        ),
                      },
                    }}
                    sx={{ width: 280, maxWidth: '60%' }}
                    onChange={(e) =>
                      updateSettings({ baseUrl: e.target.value })
                    }
                  />
                </SettingItem>

                <SettingItem
                  label={t('layout.components.navigation.aiSettingsPage.model')}
                >
                  <TextField
                    size="small"
                    value={settings.model}
                    placeholder={t(
                      'layout.components.navigation.aiSettingsPage.modelPlaceholder',
                    )}
                    slotProps={{
                      htmlInput: {
                        'aria-label': t(
                          'layout.components.navigation.aiSettingsPage.model',
                        ),
                      },
                    }}
                    sx={{ width: 280, maxWidth: '60%' }}
                    onChange={(e) => updateSettings({ model: e.target.value })}
                  />
                </SettingItem>
              </SettingList>
            </Box>
          </Grid>

          <Grid size={6}>
            <Box sx={{ borderRadius: 2, backgroundColor: cardBg }}>
              <SettingList
                title={t(
                  'layout.components.navigation.aiSettingsPage.networkSection',
                )}
              >
                <SettingItem
                  label={t(
                    'layout.components.navigation.aiSettingsPage.routeThroughProxy',
                  )}
                >
                  <Switch
                    edge="end"
                    checked={settings.routeThroughProxy}
                    onChange={(_, checked) =>
                      updateSettings({ routeThroughProxy: checked })
                    }
                  />
                </SettingItem>

                <SettingItem
                  label={t(
                    'layout.components.navigation.aiSettingsPage.streamResponse',
                  )}
                >
                  <Switch
                    edge="end"
                    checked={settings.streamResponse}
                    onChange={(_, checked) =>
                      updateSettings({ streamResponse: checked })
                    }
                  />
                </SettingItem>

                <Box sx={{ px: 2, py: 1.25 }}>
                  <Typography
                    variant="body2"
                    sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}
                  >
                    {t(
                      'layout.components.navigation.aiSettingsPage.secretNote',
                    )}
                  </Typography>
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
                  'layout.components.navigation.aiSettingsPage.providerCatalogTitle',
                )}
              </Typography>
              <Typography
                sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.25 }}
              >
                {t(
                  'layout.components.navigation.aiSettingsPage.providerCatalogHint',
                  { id: settings.providerId },
                )}
              </Typography>
            </Box>

            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
              <Select
                size="small"
                value={categoryFilter}
                inputProps={{
                  'aria-label': t(
                    'layout.components.navigation.aiSettingsPage.categoryFilter',
                  ),
                }}
                sx={{ height: 32, fontSize: '0.75rem', minWidth: 140 }}
                onChange={(e) =>
                  setCategoryFilter(
                    e.target.value as AiProviderCategory | 'all',
                  )
                }
              >
                <MenuItem value="all" sx={{ fontSize: '0.75rem' }}>
                  全部类别
                </MenuItem>
                {AI_PROVIDER_CATEGORIES.map((category) => (
                  <MenuItem
                    key={category.id}
                    value={category.id}
                    sx={{ fontSize: '0.75rem' }}
                  >
                    {isZh ? category.titleZh : category.titleEn}
                  </MenuItem>
                ))}
              </Select>

              <TextField
                size="small"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  'layout.components.navigation.aiSettingsPage.searchProviders',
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
                      'layout.components.navigation.aiSettingsPage.searchProviders',
                    ),
                    style: { fontSize: '0.75rem' },
                  },
                }}
                sx={{ width: 220 }}
              />
            </Stack>
          </Box>

          <Stack spacing={2}>
            {groupedProviders.map((group) => (
              <Box key={group.id}>
                <Typography
                  sx={{
                    fontSize: '0.8125rem',
                    fontWeight: 700,
                    color: 'text.primary',
                    mb: 0.75,
                  }}
                >
                  {isZh ? group.titleZh : group.titleEn}
                </Typography>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {group.items.map((provider) => {
                    const selected = settings.providerId === provider.id
                    const status = STATUS_META[provider.status]
                    const StatusIcon = status.Icon

                    return (
                      <ButtonBase
                        key={provider.id}
                        type="button"
                        onClick={() => handleSelectProvider(provider)}
                        sx={({ palette: { primary, divider, mode: themeMode } }) => ({
                          width: '100%',
                          textAlign: 'left',
                          px: 1.25,
                          py: 0.85,
                          borderRadius: 1.5,
                          border: `1px solid ${selected ? primary.main : divider}`,
                          bgcolor: selected
                            ? alpha(
                                primary.main,
                                themeMode === 'light' ? 0.08 : 0.22,
                              )
                            : 'transparent',
                          display: 'grid',
                          gridTemplateColumns: {
                            xs: '1fr',
                            md: '190px minmax(0, 1.35fr) minmax(0, 1fr)',
                          },
                          gap: { xs: 0.35, md: 1.25 },
                          alignItems: 'center',
                          transition:
                            'border-color 140ms ease, background-color 140ms ease',
                          '&:hover': {
                            borderColor: primary.main,
                            bgcolor: alpha(
                              primary.main,
                              themeMode === 'light' ? 0.05 : 0.14,
                            ),
                          },
                        })}
                      >
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.6,
                            minWidth: 0,
                          }}
                        >
                          <StatusIcon
                            sx={{
                              fontSize: 15,
                              color: status.color,
                              flexShrink: 0,
                            }}
                          />
                          <Typography
                            noWrap
                            sx={{
                              fontSize: '0.78125rem',
                              fontWeight: selected ? 700 : 600,
                              fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                              color: 'text.primary',
                            }}
                          >
                            {provider.id}
                          </Typography>
                        </Box>

                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            sx={{
                              fontSize: '0.75rem',
                              fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                              color: 'text.primary',
                              overflowWrap: 'anywhere',
                            }}
                          >
                            {provider.baseUrl}
                          </Typography>
                          {provider.secondaryUrl && (
                            <Typography
                              sx={{
                                fontSize: '0.6875rem',
                                fontFamily:
                                  'ui-monospace, SFMono-Regular, monospace',
                                color: 'text.secondary',
                                overflowWrap: 'anywhere',
                              }}
                            >
                              {provider.secondaryUrl}
                            </Typography>
                          )}
                        </Box>

                        <Typography
                          sx={{
                            fontSize: '0.75rem',
                            color: 'text.secondary',
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {provider.note}
                        </Typography>
                      </ButtonBase>
                    )
                  })}
                </Box>
              </Box>
            ))}

            {groupedProviders.length === 0 && (
              <Typography
                sx={{
                  fontSize: '0.8125rem',
                  color: 'text.secondary',
                  py: 2,
                  textAlign: 'center',
                }}
              >
                未找到匹配的厂商接口
              </Typography>
            )}
          </Stack>
        </Box>
      </Stack>
    </BasePage>
  )
}

export default AiSettingsPage
