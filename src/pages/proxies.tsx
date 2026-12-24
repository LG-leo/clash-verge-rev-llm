import { ExtensionRounded, WarningRounded } from '@mui/icons-material'
import { Box, Button, ButtonGroup } from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  BaseEmpty,
  BaseLoading,
  BasePage,
  TooltipIcon,
} from '@/components/base'
import { BrowserExtensionDialog } from '@/components/proxy/browser-extension-dialog'
import { ProviderButton } from '@/components/proxy/provider-button'
import { ProxyChainButton } from '@/components/proxy/proxy-chain-button'
import { ProxyGroups } from '@/components/proxy/proxy-groups'
import { CLASH_MODES } from '@/hooks/clash-mode'
import { useClashModeController } from '@/hooks/use-clash-mode-controller'
import { useLocalStorage } from '@/hooks/use-local-storage'
import { useProfiles } from '@/hooks/use-profiles'
import { useVerge } from '@/hooks/use-verge'
import type {
  BrowserExtensionChainMode,
  BrowserExtensionSettings,
} from '@/utils/browser-extension-chain'

const readGroup = (value: string): string =>
  value.startsWith('"') ? JSON.parse(value) : value

const ProxyPage = () => {
  const { t } = useTranslation()

  const [isChainMode, setIsChainMode] = useState(() => {
    try {
      const saved = localStorage.getItem('proxy-chain-mode-enabled')
      return saved === 'true'
    } catch {
      return false
    }
  })

  const { currentMode, isPending, onChangeMode } = useClashModeController()
  const { current } = useProfiles()
  const { verge, patchVerge } = useVerge()
  const browserExtension = verge?.browser_extension ?? null
  const browserExtMode =
    browserExtension?.chain_mode === 'dual_listener' ? 'dual_listener' : 'entry'
  const [browserExtDialogOpen, setBrowserExtDialogOpen] = useState(false)
  const [browserExtDialogMode, setBrowserExtDialogMode] = useState<
    BrowserExtensionChainMode | undefined
  >(undefined)
  const [selectedGroup, setSelectedGroup] = useLocalStorage(
    `proxy-chain-group:${current?.uid}`,
    '',
    readGroup,
  )
  const [target, setTarget] = useState<{
    uid: string
    editorMode: string
    mode: string
  }>()
  const editorMode =
    target && target.uid === current?.uid && target.mode === currentMode
      ? target.editorMode
      : undefined
  const chainWarning = t('proxies.page.chain.warning')

  const applyChainMode = (enabled: boolean) => {
    if (!enabled) setTarget(undefined)
    setIsChainMode(enabled)
    localStorage.setItem('proxy-chain-mode-enabled', enabled.toString())
  }

  const openGroup = (group: string) => {
    if (!current?.uid || !currentMode) return
    if (group !== 'GLOBAL') setSelectedGroup(group)
    setTarget({
      uid: current.uid,
      editorMode: group === 'GLOBAL' ? 'global' : 'rule',
      mode: currentMode,
    })
    if (!isChainMode) applyChainMode(true)
  }

  const openBrowserExtDialog = (mode: BrowserExtensionChainMode) => {
    setBrowserExtDialogMode(mode)
    setBrowserExtDialogOpen(true)
  }

  const handleSaveBrowserExtension = async (
    settings: BrowserExtensionSettings,
    appendToChain: boolean,
  ) => {
    await patchVerge({ browser_extension: settings })
    if (settings.enabled && appendToChain && !isChainMode) {
      applyChainMode(true)
    }
  }

  const onExitChainMode = () => applyChainMode(false)

  return (
    <BasePage
      full
      contentStyle={{ height: '100%' }}
      title={
        isChainMode ? (
          <Box
            component="span"
            data-tauri-drag-region="true"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
          >
            {t('proxies.page.title.chainMode')}
            <TooltipIcon
              title={chainWarning}
              icon={WarningRounded}
              color="warning"
              sx={{ p: 0.25 }}
            />
          </Box>
        ) : (
          t('proxies.page.title.default')
        )
      }
      header={
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            flexWrap: 'wrap',
          }}
        >
          <ProviderButton />

          <ButtonGroup size="small">
            {CLASH_MODES.map((mode) => (
              <Button
                key={mode}
                variant={mode === currentMode ? 'contained' : 'outlined'}
                onClick={() => {
                  setTarget(undefined)
                  return onChangeMode(mode)
                }}
                sx={{ textTransform: 'capitalize' }}
              >
                {t(`proxies.page.modes.${mode}`)}
              </Button>
            ))}
          </ButtonGroup>

          <ProxyChainButton
            key={current?.uid}
            profile={current}
            editing={isChainMode}
            onToggle={applyChainMode}
            onOpenGroup={openGroup}
          />

          <Button
            size="small"
            variant={
              browserExtension?.enabled && browserExtMode === 'entry'
                ? 'contained'
                : 'outlined'
            }
            color="info"
            startIcon={<ExtensionRounded fontSize="small" />}
            onClick={() => openBrowserExtDialog('entry')}
            sx={{
              fontWeight: 700,
              whiteSpace: 'nowrap',
              textTransform: 'none',
            }}
          >
            {t('proxies.page.browserExtension.chainModeEntry')}
          </Button>

          <Button
            size="small"
            variant={
              browserExtension?.enabled && browserExtMode === 'dual_listener'
                ? 'contained'
                : 'outlined'
            }
            color="primary"
            startIcon={<ExtensionRounded fontSize="small" />}
            onClick={() => openBrowserExtDialog('dual_listener')}
            sx={{
              fontWeight: 700,
              whiteSpace: 'nowrap',
              textTransform: 'none',
            }}
          >
            {t('proxies.page.browserExtension.chainModeDualListener')}
          </Button>
        </Box>
      }
    >
      {currentMode ? (
        <ProxyGroups
          mode={editorMode ?? currentMode}
          chainGroup={selectedGroup}
          onGroupSelect={setSelectedGroup}
          isChainMode={isChainMode}
          onExitChainMode={onExitChainMode}
        />
      ) : isPending ? (
        <BaseLoading />
      ) : (
        <BaseEmpty textKey="home.components.clashMode.errors.communication" />
      )}

      <BrowserExtensionDialog
        open={browserExtDialogOpen}
        initialSettings={browserExtension}
        initialModeOverride={browserExtDialogMode}
        onClose={() => setBrowserExtDialogOpen(false)}
        onSave={handleSaveBrowserExtension}
      />
    </BasePage>
  )
}

export default ProxyPage
