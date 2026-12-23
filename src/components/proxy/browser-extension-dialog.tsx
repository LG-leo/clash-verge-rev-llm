import {
  ContentCopyRounded,
  ExtensionRounded,
} from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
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

import {
  DEFAULT_BROWSER_EXTENSION_SETTINGS,
  buildBrowserExtensionYaml,
  normalizeBrowserExtensionSettings,
  validateBrowserExtensionSettings,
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

  const updateField = <K extends keyof BrowserExtensionSettings>(
    key: K,
    value: BrowserExtensionSettings[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setCopied(false)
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
                  checked={form.terminal_only}
                  onChange={(event) =>
                    updateField('terminal_only', event.target.checked)
                  }
                />
              }
              label={t('proxies.page.browserExtension.terminalOnly')}
            />
            <FormHelperText sx={{ mt: -0.5, ml: 1.5 }}>
              {t('proxies.page.browserExtension.terminalOnlyHint')}
            </FormHelperText>
          </Box>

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
