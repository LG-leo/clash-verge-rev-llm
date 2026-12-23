import { Box, Button, Grid, TextField, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { BasePage, Switch } from '@/components/base'
import {
  SettingItem,
  SettingList,
} from '@/components/setting/mods/setting-comp'
import { useAiWorkspace } from '@/hooks/use-ai-workspace'
import { useThemeMode } from '@/services/states'

const DshExtensionPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const mode = useThemeMode()
  const isDark = mode !== 'light'
  const { settings, updateSettings } = useAiWorkspace()

  const cardBg = isDark ? '#282a36' : '#ffffff'

  return (
    <BasePage title={t('layout.components.navigation.dshExtensionPage.title')}>
      <Grid container spacing={1.5} columns={{ xs: 6, sm: 6, md: 12 }}>
        <Grid size={6}>
          <Box sx={{ borderRadius: 2, backgroundColor: cardBg }}>
            <SettingList
              title={t(
                'layout.components.navigation.dshExtensionPage.generalSection',
              )}
            >
              <SettingItem
                label={t(
                  'layout.components.navigation.dshExtensionPage.enableExtension',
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
                  'layout.components.navigation.dshExtensionPage.autoSync',
                )}
              >
                <Switch
                  edge="end"
                  checked={settings.dshAutoSync}
                  onChange={(_, checked) =>
                    updateSettings({ dshAutoSync: checked })
                  }
                />
              </SettingItem>

              <SettingItem
                label={t(
                  'layout.components.navigation.dshExtensionPage.bridgeHost',
                )}
              >
                <TextField
                  size="small"
                  value={settings.dshBridgeHost}
                  slotProps={{
                    htmlInput: {
                      'aria-label': t(
                        'layout.components.navigation.dshExtensionPage.bridgeHost',
                      ),
                    },
                  }}
                  sx={{ width: 170 }}
                  onChange={(e) =>
                    updateSettings({ dshBridgeHost: e.target.value })
                  }
                />
              </SettingItem>

              <SettingItem
                label={t(
                  'layout.components.navigation.dshExtensionPage.bridgePort',
                )}
              >
                <TextField
                  size="small"
                  type="number"
                  value={settings.dshBridgePort}
                  slotProps={{
                    htmlInput: {
                      min: 1,
                      max: 65535,
                      'aria-label': t(
                        'layout.components.navigation.dshExtensionPage.bridgePort',
                      ),
                    },
                  }}
                  sx={{ width: 170 }}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10)
                    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535) {
                      updateSettings({ dshBridgePort: parsed })
                    }
                  }}
                />
              </SettingItem>
            </SettingList>
          </Box>
        </Grid>

        <Grid size={6}>
          <Box sx={{ borderRadius: 2, backgroundColor: cardBg }}>
            <SettingList
              title={t(
                'layout.components.navigation.dshExtensionPage.statusSection',
              )}
            >
              <Box sx={{ px: 2, pt: 0.5, pb: 2, display: 'grid', gap: 1.5 }}>
                <Typography variant="body2" sx={{ color: 'text.primary' }}>
                  {settings.dshEnabled
                    ? t(
                        'layout.components.navigation.dshExtensionPage.statusEnabled',
                      )
                    : t(
                        'layout.components.navigation.dshExtensionPage.statusDisabled',
                      )}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {t(
                    'layout.components.navigation.dshExtensionPage.description',
                  )}
                </Typography>
                <Box>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      Promise.resolve(navigate('/proxies')).catch(console.error)
                    }}
                  >
                    {t(
                      'layout.components.navigation.dshExtensionPage.openProxyChain',
                    )}
                  </Button>
                </Box>
              </Box>
            </SettingList>
          </Box>
        </Grid>
      </Grid>
    </BasePage>
  )
}

export default DshExtensionPage
