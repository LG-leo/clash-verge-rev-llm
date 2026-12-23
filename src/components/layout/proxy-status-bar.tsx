import { RefreshRounded } from '@mui/icons-material'
import { IconButton, Tooltip } from '@mui/material'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { WindowControls } from '@/components/layout/window-controller'
import { useVerge } from '@/hooks/use-verge'
import { useVisibility } from '@/hooks/use-visibility'
import {
  useClashConfigData,
  useProxiesData,
} from '@/providers/app-data-context'
import delayManager from '@/services/delay'
import { classifyDelay, DEFAULT_DELAY_TIMEOUT } from '@/utils/delay'
import {
  formatProbeMetrics,
  INITIAL_PROBE_WINDOW_STATE,
  recordProbeSample,
  resolveActiveProbeTarget,
  summarizeProbeWindow,
  type ProbeWindowState,
} from '@/utils/network-probe'

interface ProxyStatusBarProps {
  showWindowControls: boolean
}

const PROBE_INTERVAL_MS = 30_000

export const ProxyStatusBar = ({ showWindowControls }: ProxyStatusBarProps) => {
  const { t } = useTranslation()
  const { proxyView } = useProxiesData()
  const { clashConfig } = useClashConfigData()
  const { verge } = useVerge()
  const pageVisible = useVisibility()

  const timeout = verge?.default_latency_timeout || DEFAULT_DELAY_TIMEOUT
  const activeTarget = useMemo(
    () => resolveActiveProbeTarget(proxyView, clashConfig?.mode, timeout),
    [proxyView, clashConfig?.mode, timeout],
  )

  const [probeState, setProbeState] = useState<ProbeWindowState>(
    INITIAL_PROBE_WINDOW_STATE,
  )
  const [probing, setProbing] = useState(false)
  const probeInFlightRef = useRef(false)
  const activeTargetKeyRef = useRef<string | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    activeTargetKeyRef.current = activeTarget?.key ?? null
  }, [activeTarget?.key])

  const runProbe = useCallback(async () => {
    if (!activeTarget || activeTarget.isDirect || probeInFlightRef.current) {
      return
    }

    const requestKey = activeTarget.key
    probeInFlightRef.current = true
    if (mountedRef.current) {
      setProbing(true)
    }

    try {
      const testUrl = delayManager.getUrl(activeTarget.groupName)
      const result = await delayManager.unifiedDelayCheck(
        activeTarget.apiName,
        testUrl,
        timeout,
        activeTarget.providerName,
      )

      if (!mountedRef.current || activeTargetKeyRef.current !== requestKey) {
        return
      }

      const rawDelay = typeof result?.delay === 'number' ? result.delay : 0
      setProbeState((prev) =>
        recordProbeSample(prev, requestKey, rawDelay, timeout),
      )

      if (classifyDelay(rawDelay, timeout) === 'measured') {
        delayManager.setDelay(
          activeTarget.displayName,
          activeTarget.groupName,
          rawDelay,
        )
      }
    } catch {
      if (!mountedRef.current || activeTargetKeyRef.current !== requestKey) {
        return
      }
      setProbeState((prev) => recordProbeSample(prev, requestKey, 0, timeout))
    } finally {
      probeInFlightRef.current = false
      if (mountedRef.current) {
        setProbing(false)
      }
    }
  }, [activeTarget, timeout])

  useEffect(() => {
    if (!pageVisible || !activeTarget || activeTarget.isDirect) {
      return
    }

    const immediateTimer = window.setTimeout(() => {
      void runProbe()
    }, 0)
    const interval = window.setInterval(() => {
      void runProbe()
    }, PROBE_INTERVAL_MS)

    return () => {
      window.clearTimeout(immediateTimer)
      window.clearInterval(interval)
    }
  }, [activeTarget, pageVisible, runProbe])

  const summary = useMemo(
    () => summarizeProbeWindow(probeState, activeTarget, timeout),
    [probeState, activeTarget, timeout],
  )
  const { pingText, plText } = formatProbeMetrics(summary)

  const pingLabel = t('layout.components.navigation.statusBar.ping')
  const plLabel = t('layout.components.navigation.statusBar.packetLoss')
  const refreshLabel = t('layout.components.navigation.statusBar.refreshProbe')
  const nodeName = activeTarget?.displayName

  return (
    <div className="top-status-bar" data-tauri-drag-region="true">
      <div className="top-status-bar__metrics" aria-live="polite">
        <span className="top-status-bar__readout" data-testid="ping-pl-readout">
          <span>{pingLabel}:</span>
          <span className="top-status-bar__value">{pingText}</span>
          <span>ms,</span>
          <span className="top-status-bar__sep" />
          <span>{plLabel}:</span>
          <span className="top-status-bar__value">{plText}</span>
          <span>%</span>
        </span>

        {nodeName && (
          <>
            <span className="top-status-bar__divider" aria-hidden="true">
              ·
            </span>
            <span className="top-status-bar__node">{nodeName}</span>
          </>
        )}

        <Tooltip title={refreshLabel}>
          <span>
            <IconButton
              type="button"
              size="small"
              aria-label={refreshLabel}
              disabled={!activeTarget || activeTarget.isDirect || probing}
              onClick={() => {
                void runProbe()
              }}
              sx={{
                width: 24,
                height: 24,
                ml: 0.25,
                color: 'text.secondary',
              }}
            >
              <RefreshRounded
                sx={{
                  fontSize: 15,
                  animation: probing ? 'spin 1s linear infinite' : 'none',
                  '@keyframes spin': {
                    '0%': { transform: 'rotate(0deg)' },
                    '100%': { transform: 'rotate(360deg)' },
                  },
                }}
              />
            </IconButton>
          </span>
        </Tooltip>
      </div>

      {showWindowControls && (
        <div className="top-status-bar__controls">
          <WindowControls />
        </div>
      )}
    </div>
  )
}
