import { arrayMove } from '@dnd-kit/helpers'
import {
  DragDropProvider,
  KeyboardSensor,
  PointerSensor,
  type DragEndEvent,
} from '@dnd-kit/react'
import { isSortable, useSortable } from '@dnd-kit/react/sortable'
import {
  ArrowDownward,
  Delete as DeleteIcon,
  DragIndicator,
  ExtensionRounded,
  Link,
  LinkOff,
  WarningRounded,
} from '@mui/icons-material'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  TextField,
  Typography,
  keyframes,
  useTheme,
} from '@mui/material'
import { type Ref, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { TooltipIcon } from '@/components/base'
import type { ChainAction } from '@/services/bindings'
import type { ProxyNodeView } from '@/types/proxy-view'
import {
  enforceExtensionHopPlacement,
  isBrowserExtensionNode,
  type BrowserExtensionChainMode,
  type BrowserExtensionSettings,
} from '@/utils/browser-extension-chain'

const chainPointerSensor = PointerSensor.configure({
  activationConstraints: () => undefined,
})

const CHAIN_SENSORS = [chainPointerSensor, KeyboardSensor]

interface ProxyChainProps {
  nodes: string[]
  candidates: Map<string, ProxyNodeView>
  onUpdateChain: (nodes: string[]) => void
  onApply: (action: ChainAction) => void
  pending: boolean
  saved: boolean
  activeNodes?: string[]
  changed: boolean
  unavailable: boolean
  onExitChainMode: () => void
  browserExtension?: BrowserExtensionSettings | null
  onOpenBrowserExtension?: (mode?: BrowserExtensionChainMode) => void
  onAppendBrowserExtension?: () => void
}

interface ProxyChainItemProps {
  name: string
  node?: ProxyNodeView
  index: number
  isFirst: boolean
  isLast: boolean
  isBrowserExt?: boolean
  browserExtMode?: 'entry' | 'dual_listener'
  options: string[]
  onReplace: (name: string) => void
  onRemove: () => void
}

const arrowFadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`

interface ChainCardProps extends ProxyChainItemProps {
  isDragging?: boolean
  isDropping?: boolean
  handleRef?: Ref<HTMLElement> | null
}

const ChainCard = ({
  name,
  node,
  options,
  onReplace,
  index,
  isFirst,
  isLast,
  isBrowserExt,
  browserExtMode,
  isDragging,
  isDropping,
  handleRef,
  onRemove,
}: ChainCardProps) => {
  const theme = useTheme()
  const { t } = useTranslation()

  const [query, setQuery] = useState<string | null>(null)
  const delay = node?.history.at(-1)?.delay
  const roleLabel = isBrowserExt
    ? browserExtMode === 'entry'
      ? t('proxies.page.chain.browserEntryNode')
      : t('proxies.page.chain.browserExitNode')
    : isFirst
      ? t('proxies.page.chain.entryNode')
      : isLast
        ? t('proxies.page.chain.exitNode')
        : undefined

  const roleColor = isBrowserExt
    ? theme.palette.info.main
    : isFirst
      ? theme.palette.success.main
      : isLast
        ? theme.palette.warning.main
        : undefined

  return (
    <Box
      sx={{
        mb: 0,
        display: 'flex',
        alignItems: 'center',
        p: 1,
        backgroundColor: theme.palette.background.default,
        borderRadius: 1,
        border: roleColor
          ? `1.5px solid ${roleColor}`
          : `1px solid ${theme.palette.divider}`,
        transition: 'box-shadow 0.2s, background-color 0.2s',
        boxShadow: isDropping
          ? `0 0 0 2px ${theme.palette.primary.main}66`
          : undefined,
      }}
    >
      <Box
        ref={handleRef}
        sx={{
          display: 'flex',
          alignItems: 'center',
          mr: 1,
          color: theme.palette.text.secondary,
          cursor: isDragging ? 'grabbing' : 'grab',
        }}
      >
        <DragIndicator />
      </Box>

      {roleLabel ? (
        <Chip
          label={roleLabel}
          size="small"
          sx={{
            mr: 1,
            fontWeight: 700,
            color: '#fff',
            backgroundColor: roleColor,
          }}
        />
      ) : (
        <Chip
          label={`${index + 1}`}
          size="small"
          color="primary"
          sx={{ mr: 1, minWidth: 32 }}
        />
      )}

      <Box sx={{ flex: 1, minWidth: 0, mr: 1 }}>
        <Autocomplete
          size="small"
          disableClearable
          value={name}
          inputValue={query ?? name}
          onInputChange={(_, value, reason) =>
            setQuery(reason === 'input' ? value : null)
          }
          onClose={() => setQuery(null)}
          options={options}
          onChange={(_, value) => onReplace(value)}
          sx={{ '& input': { fontSize: 14, fontWeight: 500 } }}
          renderInput={(params) => (
            <TextField
              {...params}
              variant="standard"
              error={!node}
              title={name}
            />
          )}
        />

        {node && (
          <Typography variant="caption" color="text.secondary">
            {node.type}
          </Typography>
        )}
      </Box>

      {delay !== undefined && (
        <Chip
          label={delay > 0 ? `${delay}ms` : t('shared.labels.timeout')}
          size="small"
          color={
            delay > 0 && delay < 200
              ? 'success'
              : delay > 0 && delay < 800
                ? 'warning'
                : 'error'
          }
          sx={{ mr: 1, fontSize: '0.7rem', minWidth: 50 }}
        />
      )}

      <IconButton
        size="small"
        onClick={onRemove}
        aria-label={t('shared.actions.delete')}
        sx={{
          color: theme.palette.error.main,
          '&:hover': {
            backgroundColor: theme.palette.error.light + '20',
          },
        }}
      >
        <DeleteIcon fontSize="small" />
      </IconButton>
    </Box>
  )
}

const SortableProxyChainItem = (props: ProxyChainItemProps) => {
  const { name, index, isLast } = props
  const theme = useTheme()
  const [element, setElement] = useState<Element | null>(null)
  const handleRef = useRef<HTMLElement | null>(null)
  const { isDragging, isDropping } = useSortable({
    id: name,
    index,
    element,
    handle: handleRef,
  })

  return (
    <Box
      ref={setElement}
      sx={{
        width: '100%',
        '&[data-dnd-dragging]': {
          height: 'auto',
          boxShadow: 'none !important',
          '.proxy-chain-arrow': {
            display: 'none',
          },
        },
        '& .proxy-chain-arrow': {
          animation: `${arrowFadeIn} 0.25s ease`,
        },
      }}
    >
      <ChainCard
        {...props}
        isDragging={isDragging}
        isDropping={isDropping}
        handleRef={handleRef}
      />
      {!isLast && (
        <Box
          className="proxy-chain-arrow"
          sx={{
            display: 'flex',
            justifyContent: 'center',
            py: 0.25,
          }}
        >
          <ArrowDownward
            sx={{
              fontSize: 20,
              color: theme.palette.primary.main,
              opacity: 0.7,
            }}
          />
        </Box>
      )}
    </Box>
  )
}

export const ProxyChain = ({
  nodes,
  candidates,
  onUpdateChain,
  onApply,
  pending,
  activeNodes,
  changed,
  saved,
  unavailable,
  onExitChainMode,
  browserExtension,
  onOpenBrowserExtension,
  onAppendBrowserExtension,
}: ProxyChainProps) => {
  const theme = useTheme()
  const { t } = useTranslation()
  const connected = !!activeNodes
  const chainWarning = t('proxies.page.chain.warning')
  const replacements = Array.from(candidates.keys()).filter(
    (name) => !nodes.includes(name),
  )
  const browserExitEnabled = !!browserExtension?.enabled
  const browserExitIncluded =
    browserExitEnabled && nodes.includes(browserExtension.name)
  const browserExtMode =
    browserExtension?.chain_mode === 'dual_listener' ? 'dual_listener' : 'entry'
  const handleDragEnd = ({ operation, canceled }: DragEndEvent) => {
    const { source, target } = operation
    if (canceled || !target || !isSortable(source)) return
    const { index, initialIndex } = source.sortable
    if (index !== initialIndex) {
      onUpdateChain(
        enforceExtensionHopPlacement(
          arrayMove(nodes, initialIndex, index),
          browserExtension,
        ),
      )
    }
  }
  const replace = (index: number, name: string) => {
    if (nodes[index] === name) return
    const next = enforceExtensionHopPlacement(
      nodes.map((item, i) => (i === index ? name : item)),
      browserExtension,
    )
    if (connected && !changed && next.every((node) => candidates.has(node))) {
      onApply({ connect: next })
    } else {
      onUpdateChain(next)
    }
  }

  return (
    <Paper
      elevation={4}
      sx={{
        height: '100%',
        p: 2.5,
        display: 'flex',
        flexDirection: 'column',
        border: '2px solid',
        borderColor: theme.palette.primary.main,
        borderRadius: 2,
        boxShadow: `0 8px 32px ${theme.palette.primary.main}33`,
        bgcolor: theme.palette.mode === 'dark' ? 'rgba(20, 24, 38, 0.95)' : 'rgba(248, 250, 255, 0.98)',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: 2,
          pb: 1,
          borderBottom: '2px solid',
          borderColor: theme.palette.primary.main + '44',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Chip
            label="CHAIN"
            size="small"
            color="primary"
            sx={{ fontWeight: 800, fontSize: 11, px: 0.5 }}
          />
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.05rem' }}>
            {t('proxies.page.chain.header')}
          </Typography>
          <TooltipIcon
            title={chainWarning}
            icon={WarningRounded}
            color="warning"
            sx={{ p: 0.25 }}
          />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {(saved || nodes.length > 0) && (
            <IconButton
              size="small"
              disabled={pending}
              onClick={() => onApply('delete')}
              sx={{
                color: theme.palette.error.main,
                bgcolor: theme.palette.error.main + '15',
                '&:hover': {
                  backgroundColor: theme.palette.error.main + '30',
                },
              }}
              title={t('proxies.page.actions.clearChainConfig')}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          )}
          {connected && changed && (
            <Button
              size="small"
              variant="outlined"
              color="primary"
              disabled={pending || nodes.length < 2 || unavailable}
              onClick={() => onApply({ connect: nodes })}
              sx={{ fontWeight: 600 }}
            >
              {t('shared.actions.save')}
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            startIcon={connected ? <LinkOff /> : <Link />}
            onClick={() =>
              onApply(connected ? 'disconnect' : { connect: nodes })
            }
            disabled={
              pending || (!connected && (nodes.length < 2 || unavailable))
            }
            color={connected ? 'error' : 'success'}
            sx={{
              minWidth: 100,
              fontWeight: 700,
              boxShadow: connected ? undefined : `0 4px 14px ${theme.palette.success.main}66`,
            }}
            title={
              !connected && nodes.length < 2
                ? t('proxies.page.chain.minimumNodes')
                : undefined
            }
          >
            {pending
              ? t('proxies.page.actions.connecting')
              : connected
                ? t('proxies.page.actions.disconnect')
                : t('proxies.page.actions.connect')}
          </Button>
        </Box>
      </Box>

      {connected && changed && (
        <Typography
          variant="body2"
          noWrap
          title={activeNodes.join(' → ')}
          sx={{ mb: 1, fontWeight: 600, color: theme.palette.primary.main }}
        >
          {t('shared.statuses.enabled')} · {activeNodes.join(' → ')}
        </Typography>
      )}
      <Alert
        severity={
          unavailable ? 'error' : nodes.length === 1 ? 'warning' : 'info'
        }
        sx={{ mb: 1.5, fontWeight: 500 }}
      >
        {unavailable
          ? t('proxies.page.chain.unavailable')
          : nodes.length === 1
            ? t('proxies.page.chain.minimumNodesHint')
            : t('proxies.page.chain.instruction')}
      </Alert>

      {onOpenBrowserExtension && (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
            mb: 2,
            p: 1.5,
            borderRadius: 1.5,
            border: '2px solid',
            borderColor: browserExitEnabled
              ? theme.palette.info.main
              : theme.palette.warning.main,
            bgcolor: browserExitEnabled
              ? theme.palette.info.main + '12'
              : theme.palette.warning.main + '12',
            boxShadow: `0 4px 16px ${browserExitEnabled ? theme.palette.info.main : theme.palette.warning.main}26`,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                minWidth: 0,
              }}
            >
              <ExtensionRounded
                fontSize="medium"
                color={browserExitEnabled ? 'info' : 'warning'}
              />
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    color: browserExitEnabled ? 'info.dark' : 'warning.dark',
                  }}
                >
                  {t('proxies.page.chain.configureBrowserExtension')}
                </Typography>
                <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                  {browserExitEnabled
                    ? `${browserExtension.name} (${browserExtension.protocol.toUpperCase()} ${browserExtension.server}:${browserExtension.port})`
                    : t('proxies.page.browserExtension.sandboxNote')}
                </Typography>
              </Box>
            </Box>
            <Button
              size="small"
              variant="outlined"
              color={browserExitEnabled ? 'info' : 'warning'}
              onClick={() => onOpenBrowserExtension(undefined)}
              disabled={pending}
              sx={{
                py: 0.5,
                px: 1.25,
                fontSize: 12,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {t('proxies.page.chain.openExtensionSettings')}
            </Button>
          </Box>

          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flexWrap: 'wrap',
            }}
          >
            <Button
              size="small"
              variant={
                browserExitEnabled && browserExtMode === 'entry'
                  ? 'contained'
                  : 'outlined'
              }
              color="info"
              onClick={() => onOpenBrowserExtension('entry')}
              disabled={pending}
              sx={{
                fontWeight: 700,
                flex: 1,
                minWidth: 130,
                textTransform: 'none',
              }}
            >
              {t('proxies.page.browserExtension.chainModeEntry')}
            </Button>
            <Button
              size="small"
              variant={
                browserExitEnabled && browserExtMode === 'dual_listener'
                  ? 'contained'
                  : 'outlined'
              }
              color="primary"
              onClick={() => onOpenBrowserExtension('dual_listener')}
              disabled={pending}
              sx={{
                fontWeight: 700,
                flex: 1,
                minWidth: 130,
                textTransform: 'none',
              }}
            >
              {t('proxies.page.browserExtension.chainModeDualListener')}
            </Button>
            {browserExitEnabled &&
              !browserExitIncluded &&
              onAppendBrowserExtension && (
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  onClick={onAppendBrowserExtension}
                  disabled={pending}
                  sx={{ fontWeight: 700 }}
                >
                  {browserExtMode === 'entry'
                    ? t('proxies.page.chain.prependBrowserExtension')
                    : t('proxies.page.chain.appendBrowserExtension')}
                </Button>
              )}
          </Box>
        </Box>
      )}

      <Box inert={pending} sx={{ flex: 1, overflow: 'auto' }}>
        {nodes.length === 0 ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              height: '100%',
              color: theme.palette.text.secondary,
            }}
          >
            <Typography>{t('proxies.page.chain.empty')}</Typography>
            <Button size="small" variant="outlined" onClick={onExitChainMode}>
              {t('shared.actions.close')}
            </Button>
          </Box>
        ) : (
          <DragDropProvider sensors={CHAIN_SENSORS} onDragEnd={handleDragEnd}>
            <Box sx={{ borderRadius: 1, minHeight: 60, p: 1 }}>
              {nodes.map((name, index) => (
                <SortableProxyChainItem
                  key={name}
                  name={name}
                  node={candidates.get(name)}
                  index={index}
                  isFirst={index === 0}
                  isLast={index === nodes.length - 1 && nodes.length > 1}
                  isBrowserExt={isBrowserExtensionNode(name, browserExtension)}
                  browserExtMode={browserExtMode}
                  options={[name, ...replacements]}
                  onReplace={(value) => replace(index, value)}
                  onRemove={() =>
                    onUpdateChain(nodes.filter((item) => item !== name))
                  }
                />
              ))}
            </Box>
          </DragDropProvider>
        )}
      </Box>
    </Paper>
  )
}
