import {
  ContentCopyRounded,
  ExtensionRounded,
  RadarRounded,
} from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { probeListener } from '@/services/cmds'
import {
  DEFAULT_BROWSER_EXTENSION_SETTINGS,
  buildBrowserExtensionYaml,
  normalizeBrowserExtensionSettings,
  validateBrowserExtensionSettings,
  type BrowserExtensionChainMode,
  type BrowserExtensionProtocol,
  type BrowserExtensionSettings,
} from '@/utils/browser-extension-chain'

interface BrowserExtensionDialogProps {
  open: boolean
  initialSettings?: Partial<BrowserExtensionSettings> | null
  previousHopName?: string
  onClose: () => void
  onSave: (
    settings: BrowserExtensionSettings,
    appendToChain: boolean,
  ) => Promise<void>
}

export function BrowserExtensionDialog({
  open,
  initialSettings,
  previousHopName,
  onClose,
  onSave,
}: BrowserExtensionDialogProps) {
  const { t } = useTranslation()
  const [form, setForm] = useState<BrowserExtensionSettings>(() =>
    normalizeBrowserExtensionSettings(
      initialSettings ?? DEFAULT_BROWSER_EXTENSION_SETTINGS,
    ),
  )
  const [appendToChain, setAppendToChain] = useState(true)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copiedCli, setCopiedCli] = useState(false)
  const [probeState, setProbeState] = useState<
    'idle' | 'listening' | 'free' | 'error'
  >('idle')
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setForm(
      normalizeBrowserExtensionSettings(
        initialSettings ?? DEFAULT_BROWSER_EXTENSION_SETTINGS,
      ),
    )
    setAppendToChain(true)
    setCopied(false)
    setCopiedCli(false)
    setProbeState('idle')
    setSubmitError(null)
  }, [initialSettings, open])

  const validationErrorKey = useMemo(
    () => (form.enabled ? validateBrowserExtensionSettings(form) : null),
    [form],
  )

  const yamlPreview = useMemo(
    () => buildBrowserExtensionYaml(form, previousHopName),
    [form, previousHopName],
  )

  const daemonCommand = useMemo(() => {
    const parts = [
      'node scripts/lib/browser-extension-daemon.mjs --daemon',
      `--host ${form.server.trim() || '127.0.0.1'}`,
      `--port ${form.port}`,
      `--mode ${form.chain_mode}`,
    ]
    if (form.chain_mode === 'dual_listener') {
      parts.push(`--upstream-port ${form.upstream_listener_port}`)
    }
    return parts.join(' ')
  }, [form.chain_mode, form.port, form.server, form.upstream_listener_port])

  const updateField = <K extends keyof BrowserExtensionSettings>(
    key: K,
    value: BrowserExtensionSettings[K],
  ) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
      ...(key === 'chain_mode'
        ? { terminal_only: value === 'dual_listener' }
        : null),
    }))
    setCopied(false)
    setCopiedCli(false)
    setProbeState('idle')
    setSubmitError(null)
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yamlPreview)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(daemonCommand)
      setCopiedCli(true)
    } catch {
      setCopiedCli(false)
    }
  }

  const handleProbePort = async () => {
    try {
      const outcome = await probeListener({
        address: `${form.server.trim() || '127.0.0.1'}:${form.port}`,
        transports: ['tcp'],
      })
      if (outcome.status === 'conflict') {
        setProbeState('listening')
      } else if (outcome.status === 'available') {
        setProbeState('free')
      } else {
        setProbeState('error')
      }
    } catch {
      setProbeState('error')
    }
  }

  const handleSubmit = async () => {
    const normalized = normalizeBrowserExtensionSettings(form)
    if (normalized.enabled) {
      const errorKey = validateBrowserExtensionSettings(normalized)
      if (errorKey) {
        setSubmitError(t(errorKey as never))
        return
      }
    }
    setSaving(true)
    setSubmitError(null)
    try {
      await onSave(normalized, normalized.enabled && appendToChain)
      onClose()
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : String(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <ExtensionRounded color="primary" fontSize="small" />
        <span>{t('proxies.page.browserExtension.title')}</span>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {t('proxies.page.browserExtension.description')}
          </Typography>

          <Alert severity="info">
            {t('proxies.page.browserExtension.sandboxNote')}
          </Alert>

          <FormControlLabel
            control={
              <Switch
                checked={form.enabled}
                onChange={(event) => updateField('enabled', event.target.checked)}
              />
            }
            label={t('proxies.page.browserExtension.enable')}
          />

          <Box>
            <FormControl fullWidth size="small">
              <InputLabel id="browser-ext-chain-mode-label">
                {t('proxies.page.browserExtension.chainMode')}
              </InputLabel>
              <Select
                labelId="browser-ext-chain-mode-label"
                label={t('proxies.page.browserExtension.chainMode')}
                value={form.chain_mode}
                onChange={(event) =>
                  updateField(
                    'chain_mode',
                    event.target.value as BrowserExtensionChainMode,
                  )
                }
              >
                <MenuItem value="entry">
                  {t('proxies.page.browserExtension.chainModeEntry')}
                </MenuItem>
                <MenuItem value="dual_listener">
                  {t('proxies.page.browserExtension.chainModeDualListener')}
                </MenuItem>
              </Select>
              <FormHelperText>
                {form.chain_mode === 'entry'
                  ? t('proxies.page.browserExtension.chainModeEntryHint')
                  : t('proxies.page.browserExtension.chainModeDualListenerHint')}
              </FormHelperText>
            </FormControl>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              fullWidth
              size="small"
              label={t('proxies.page.browserExtension.name')}
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
            />
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel id="browser-ext-protocol-label">
                {t('proxies.page.browserExtension.protocol')}
              </InputLabel>
              <Select
                labelId="browser-ext-protocol-label"
                label={t('proxies.page.browserExtension.protocol')}
                value={form.protocol}
                onChange={(event) =>
                  updateField(
                    'protocol',
                    event.target.value as BrowserExtensionProtocol,
                  )
                }
              >
                <MenuItem value="socks5">SOCKS5</MenuItem>
                <MenuItem value="http">HTTP</MenuItem>
              </Select>
            </FormControl>
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              fullWidth
              size="small"
              label={t('proxies.page.browserExtension.server')}
              value={form.server}
              onChange={(event) => updateField('server', event.target.value)}
            />
            <TextField
              size="small"
              type="number"
              label={t('proxies.page.browserExtension.port')}
              value={form.port}
              onChange={(event) => updateField('port', Number(event.target.value))}
              slotProps={{ htmlInput: { min: 1, max: 65535 } }}
              sx={{ minWidth: 140 }}
            />
            {form.chain_mode === 'dual_listener' && (
              <TextField
                size="small"
                type="number"
                label={t('proxies.page.browserExtension.upstreamListenerPort')}
                value={form.upstream_listener_port}
                onChange={(event) =>
                  updateField(
                    'upstream_listener_port',
                    Number(event.target.value),
                  )
                }
                slotProps={{ htmlInput: { min: 1, max: 65535 } }}
                sx={{ minWidth: 170 }}
              />
            )}
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              fullWidth
              size="small"
              label={t('proxies.page.browserExtension.username')}
              value={form.username ?? ''}
              onChange={(event) => updateField('username', event.target.value)}
            />
            <TextField
              fullWidth
              size="small"
              type="password"
              label={t('proxies.page.browserExtension.password')}
              value={form.password ?? ''}
              onChange={(event) => updateField('password', event.target.value)}
            />
          </Stack>

          <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap' }}>
            {form.protocol === 'socks5' && (
              <FormControlLabel
                control={
                  <Switch
                    checked={form.udp}
                    onChange={(event) => updateField('udp', event.target.checked)}
                  />
                }
                label={t('proxies.page.browserExtension.udp')}
              />
            )}
            <FormControlLabel
              control={
                <Switch
                  checked={form.tls}
                  onChange={(event) => updateField('tls', event.target.checked)}
                />
              }
              label={t('proxies.page.browserExtension.tls')}
            />
          </Stack>

          <Box>
            <FormControlLabel
              control={
                <Switch
                  checked={form.prevent_dns_leak}
                  onChange={(event) =>
                    updateField('prevent_dns_leak', event.target.checked)
                  }
                />
              }
              label={t('proxies.page.browserExtension.preventDnsLeak')}
            />
            <FormHelperText sx={{ mt: -0.5, ml: 1.5 }}>
              {t('proxies.page.browserExtension.preventDnsLeakHint')}
            </FormHelperText>
          </Box>

          <Box>
            <FormControlLabel
              control={
                <Switch
                  checked={form.daemon_enabled}
                  onChange={(event) =>
                    updateField('daemon_enabled', event.target.checked)
                  }
                />
              }
              label={t('proxies.page.browserExtension.daemonEnabled')}
            />
            <FormHelperText sx={{ mt: -0.5, ml: 1.5 }}>
              {t('proxies.page.browserExtension.daemonEnabledHint')}
            </FormHelperText>
          </Box>

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            sx={{ alignItems: { sm: 'center' } }}
          >
            <TextField
              fullWidth
              size="small"
              label={t('proxies.page.browserExtension.daemonProcessName')}
              placeholder={t(
                'proxies.page.browserExtension.daemonProcessNamePlaceholder',
              )}
              helperText={t('proxies.page.browserExtension.daemonProcessNameHint')}
              value={form.daemon_process_name ?? ''}
              onChange={(event) =>
                updateField('daemon_process_name', event.target.value)
              }
            />
          </Stack>

          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            <Button
              size="small"
              variant="outlined"
              startIcon={<RadarRounded fontSize="small" />}
              onClick={() => {
                handleProbePort().catch(() => {})
              }}
            >
              {t('proxies.page.browserExtension.probeBridgePort')}
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ContentCopyRounded fontSize="small" />}
              onClick={() => {
                handleCopyCli().catch(() => {})
              }}
            >
              {copiedCli
                ? t('proxies.page.browserExtension.daemonCmdCopied')
                : t('proxies.page.browserExtension.copyDaemonCmd')}
            </Button>
            {probeState !== 'idle' && (
              <Chip
                size="small"
                color={
                  probeState === 'listening'
                    ? 'success'
                    : probeState === 'free'
                      ? 'warning'
                      : 'error'
                }
                label={
                  probeState === 'listening'
                    ? t('proxies.page.browserExtension.probeListening', {
                        port: form.port,
                      })
                    : probeState === 'free'
                      ? t('proxies.page.browserExtension.probeIdle', {
                          port: form.port,
                        })
                      : t('proxies.page.browserExtension.probeFailed')
                }
              />
            )}
          </Stack>

          {form.enabled && (
            <FormControlLabel
              control={
                <Switch
                  checked={appendToChain}
                  onChange={(event) => setAppendToChain(event.target.checked)}
                />
              }
              label={t('proxies.page.browserExtension.appendAfterSave')}
            />
          )}

          <Box
            sx={{
              p: 1.5,
              borderRadius: 1,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'action.hover',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                mb: 1,
              }}
            >
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                {t('proxies.page.browserExtension.yamlPreview')}
              </Typography>
              <Button
                size="small"
                startIcon={<ContentCopyRounded fontSize="small" />}
                onClick={() => {
                  handleCopy().catch(() => {})
                }}
              >
                {copied
                  ? t('proxies.page.browserExtension.copied')
                  : t('proxies.page.browserExtension.copyYaml')}
              </Button>
            </Box>
            <Box
              component="pre"
              sx={{
                m: 0,
                fontSize: 12,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                overflowX: 'auto',
                whiteSpace: 'pre',
              }}
            >
              {yamlPreview}
            </Box>
          </Box>

          {(validationErrorKey || submitError) && (
            <Alert severity="error">
              {submitError ?? t(validationErrorKey as never)}
            </Alert>
          )}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          {t('shared.actions.cancel')}
        </Button>
        <Button
          variant="contained"
          onClick={() => {
            handleSubmit().catch(() => {})
          }}
          disabled={saving || Boolean(validationErrorKey)}
        >
          {t('shared.actions.save')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
