import {
  CheckCircleOutlineRounded,
  ErrorOutlineRounded,
  PlayArrowRounded,
  SecurityOutlined,
  ShieldOutlined,
  WarningAmberRounded,
} from '@mui/icons-material'
import {
  alpha,
  Box,
  Button,
  Grid,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BasePage } from '@/components/base'
import { useThemeMode } from '@/services/states'
import {
  createIpcRouter,
  SidecarSupervisor,
} from '@root/electron-demo/main/router.mjs'
import report from '@root/electron-demo/report.json'
import {
  ALLOWED_IPC_ORIGINS,
  ELECTRON_ALLOWLIST_COMMANDS,
  ELECTRON_EVENT_CHANNELS,
  type ArchitectureMatrixEntry,
} from '@root/electron-demo/shared/contract.mjs'

interface ProbeLogEntry {
  id: string
  origin: string
  command: string
  ok: boolean
  code?: string
  output: string
  timestamp: string
}

const MATRIX_STATUS_META: Record<
  ArchitectureMatrixEntry['status'],
  { label: string; tone: 'success' | 'info' | 'warning' | 'error' }
> = {
  verified: { label: '已验证', tone: 'success' },
  advantage: { label: '优势', tone: 'success' },
  compatible: { label: '可兼容', tone: 'info' },
  adapted: { label: '需适配', tone: 'warning' },
  tradeoff: { label: '需权衡', tone: 'warning' },
  gap: { label: '核心差距', tone: 'error' },
}

const RISK_LABELS: Record<ArchitectureMatrixEntry['risk'], string> = {
  low: '低风险',
  medium: '中风险',
  high: '高风险',
}

const ElectronDemoPage = () => {
  const { t } = useTranslation()
  const mode = useThemeMode()
  const isDark = mode !== 'light'
  const cardBg = isDark ? '#282a36' : '#ffffff'
  const borderColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'

  const supervisorRef = useRef<SidecarSupervisor | null>(null)
  const eventLogRef = useRef<string[]>([])

  const [selectedOrigin, setSelectedOrigin] = useState<string>(
    ALLOWED_IPC_ORIGINS[0],
  )
  const [selectedCommand, setSelectedCommand] = useState<string>(
    ELECTRON_ALLOWLIST_COMMANDS[0],
  )
  const [switchNode, setSwitchNode] = useState<string>('Singapore-01')
  const [probeLogs, setProbeLogs] = useState<ProbeLogEntry[]>([])
  const [emittedEvents, setEmittedEvents] = useState<string[]>([])
  const [couplingTab, setCouplingTab] = useState<
    'tauri' | 'mihomo' | 'shim' | 'crates'
  >('tauri')

  const getSupervisor = () => {
    if (!supervisorRef.current) {
      const sup = new SidecarSupervisor()
      sup.start()
      supervisorRef.current = sup
    }
    return supervisorRef.current
  }

  const runProbe = async (origin: string, command: string) => {
    const supervisor = getSupervisor()
    const router = createIpcRouter(supervisor, (eventName) => {
      eventLogRef.current = [
        `${new Date().toLocaleTimeString()} · ${eventName}`,
        ...eventLogRef.current.slice(0, 7),
      ]
      setEmittedEvents([...eventLogRef.current])
    })

    const payload =
      command === 'switch_proxy_node'
        ? { groupName: 'Proxy', proxyName: switchNode }
        : command === 'patch_verge_config'
          ? { verge_mixed_port: 7897, enable_system_proxy: true }
          : command === 'test_delay'
            ? { url: 'http://cp.cloudflare.com/generate_204' }
            : {}

    const response = await router.handleInvoke(origin, { command, payload })
    const entry: ProbeLogEntry = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      origin,
      command,
      ok: response.ok,
      code: response.ok ? undefined : response.error.code,
      output: JSON.stringify(response, null, 2),
      timestamp: new Date().toLocaleTimeString(),
    }
    setProbeLogs((prev) => [entry, ...prev.slice(0, 5)])
  }

  const couplingItems = useMemo(() => {
    switch (couplingTab) {
      case 'tauri':
        return report.coupling.tauriOutsideServices
      case 'mihomo':
        return report.coupling.mihomoOutsideServices
      case 'shim':
        return report.webShimMissingCommands
      case 'crates':
        return report.rustCrates
    }
  }, [couplingTab])

  const summaryMetrics = [
    {
      label: '安全与契约校验',
      value: `${report.summary.passedChecks} / ${report.summary.totalChecks}`,
      hint: report.overallStatus === 'pass' ? '全部通过' : '存在失败项',
    },
    {
      label: 'Tauri 命令 / 事件',
      value: `${report.summary.tauriCommandsTotal} / ${report.summary.tauriEventsTotal}`,
      hint: `含 ${report.summary.tauriChannelCommands.length} 个 Channel 流`,
    },
    {
      label: 'services 外直接导入',
      value: `${report.summary.tauriImportsOutsideServicesCount} + ${report.summary.mihomoImportsOutsideServicesCount}`,
      hint: '@tauri-apps + mihomo-api',
    },
    {
      label: 'Web-shim 未覆盖命令',
      value: `${report.summary.webShimMissingCommandsCount}`,
      hint: `已覆盖 ${report.summary.webShimTauriCases} 个主命令`,
    },
  ]

  const typedMatrix = report.matrix as ArchitectureMatrixEntry[]

  return (
    <BasePage
      title={t('layout.components.navigation.electronDemoPage.title')}
      header={
        <Typography variant="body2" color="text.secondary">
          {t('layout.components.navigation.electronDemoPage.subtitle')}
        </Typography>
      }
    >
      <Stack spacing={1.5}>
        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            backgroundColor: cardBg,
            border: `1px solid ${borderColor}`,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <ShieldOutlined
              color={report.overallStatus === 'pass' ? 'success' : 'error'}
              sx={{ fontSize: 22 }}
            />
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                独立验证目录：electron-demo/（未修改 src-tauri、crates 与根依赖）
              </Typography>
              <Typography variant="caption" color="text.secondary">
                最近扫描：{new Date(report.generatedAt).toLocaleString()} ·
                运行脚本：node electron-demo/verify.mjs
              </Typography>
            </Box>
          </Stack>
          <Typography
            variant="caption"
            sx={(theme) => ({
              fontWeight: 700,
              px: 1.25,
              py: 0.5,
              borderRadius: 1,
              color:
                report.overallStatus === 'pass'
                  ? theme.palette.success.main
                  : theme.palette.error.main,
              bgcolor: alpha(
                report.overallStatus === 'pass'
                  ? theme.palette.success.main
                  : theme.palette.error.main,
                0.12,
              ),
            })}
          >
            {report.overallStatus === 'pass' ? 'PASS' : 'FAIL'}
          </Typography>
        </Box>

        <Grid container spacing={1.5} columns={{ xs: 6, sm: 6, md: 12 }}>
          {summaryMetrics.map((metric) => (
            <Grid size={{ xs: 6, sm: 3, md: 3 }} key={metric.label}>
              <Box
                sx={{
                  p: 1.75,
                  borderRadius: 2,
                  backgroundColor: cardBg,
                  border: `1px solid ${borderColor}`,
                  height: '100%',
                }}
              >
                <Typography variant="caption" color="text.secondary">
                  {metric.label}
                </Typography>
                <Typography
                  variant="h5"
                  sx={{ fontWeight: 700, mt: 0.5, mb: 0.25 }}
                >
                  {metric.value}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {metric.hint}
                </Typography>
              </Box>
            </Grid>
          ))}
        </Grid>

        <Grid container spacing={1.5} columns={{ xs: 6, sm: 6, md: 12 }}>
          <Grid size={{ xs: 6, md: 7 }}>
            <Box
              sx={{
                p: 2,
                borderRadius: 2,
                backgroundColor: cardBg,
                border: `1px solid ${borderColor}`,
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center', mb: 1.5 }}
              >
                <PlayArrowRounded fontSize="small" color="primary" />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  IPC 路由与安全边界实时探针（复用 electron-demo/main/router.mjs）
                </Typography>
              </Stack>

              <Grid container spacing={1} columns={{ xs: 6, sm: 12 }}>
                <Grid size={{ xs: 6, sm: 6 }}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mb: 0.5 }}
                  >
                    Sender Origin
                  </Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={selectedOrigin}
                    onChange={(e) => setSelectedOrigin(e.target.value)}
                  >
                    {ALLOWED_IPC_ORIGINS.map((origin) => (
                      <MenuItem key={origin} value={origin}>
                        {origin}
                      </MenuItem>
                    ))}
                    <MenuItem value="https://untrusted.example/page">
                      https://untrusted.example/page（模拟非法来源）
                    </MenuItem>
                  </Select>
                </Grid>

                <Grid size={{ xs: 6, sm: 6 }}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mb: 0.5 }}
                  >
                    IPC Command
                  </Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={selectedCommand}
                    onChange={(e) => setSelectedCommand(e.target.value)}
                  >
                    {ELECTRON_ALLOWLIST_COMMANDS.map((cmd) => (
                      <MenuItem key={cmd} value={cmd}>
                        {cmd}
                      </MenuItem>
                    ))}
                    <MenuItem value="shell_exec_forbidden">
                      shell_exec_forbidden（模拟越权命令）
                    </MenuItem>
                  </Select>
                </Grid>
              </Grid>

              {selectedCommand === 'switch_proxy_node' && (
                <Box sx={{ mt: 1 }}>
                  <TextField
                    size="small"
                    fullWidth
                    label="proxyName"
                    value={switchNode}
                    onChange={(e) => setSwitchNode(e.target.value)}
                  />
                </Box>
              )}

              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ mt: 1.5, flexWrap: 'wrap' }}
              >
                <Button
                  variant="contained"
                  size="small"
                  onClick={() => void runProbe(selectedOrigin, selectedCommand)}
                >
                  执行 IPC 探针
                </Button>
                <Button
                  variant="outlined"
                  size="small"
                  color="warning"
                  onClick={() =>
                    void runProbe(
                      'https://untrusted.example/page',
                      'get_runtime_state',
                    )
                  }
                >
                  测试非法来源拦截
                </Button>
                <Button
                  variant="outlined"
                  size="small"
                  color="error"
                  onClick={() =>
                    void runProbe(ALLOWED_IPC_ORIGINS[0], 'shell_exec_forbidden')
                  }
                >
                  测试越权命令拦截
                </Button>
              </Stack>

              <Box
                sx={{
                  mt: 1.5,
                  p: 1.25,
                  borderRadius: 1.5,
                  bgcolor: isDark ? '#1e1f29' : '#f4f6f8',
                  border: `1px solid ${borderColor}`,
                  maxHeight: 240,
                  overflow: 'auto',
                }}
              >
                {probeLogs.length === 0 ? (
                  <Typography variant="caption" color="text.secondary">
                    点击上方按钮调用真实 IPC 路由，验证白名单、origin
                    校验与事件派发。
                  </Typography>
                ) : (
                  <Stack spacing={1}>
                    {probeLogs.map((log) => (
                      <Box
                        key={log.id}
                        sx={{
                          pb: 1,
                          borderBottom: `1px solid ${borderColor}`,
                          '&:last-of-type': { pb: 0, borderBottom: 'none' },
                        }}
                      >
                        <Typography
                          variant="caption"
                          sx={{
                            fontWeight: 700,
                            color: log.ok ? 'success.main' : 'error.main',
                          }}
                        >
                          [{log.timestamp}] {log.ok ? 'ALLOW' : `BLOCK (${log.code})`}{' '}
                          · {log.command}
                        </Typography>
                        <Typography
                          component="pre"
                          sx={{
                            m: 0,
                            mt: 0.5,
                            fontSize: 11,
                            fontFamily: 'ui-monospace, monospace',
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                          }}
                        >
                          {log.output}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                )}
              </Box>

              {emittedEvents.length > 0 && (
                <Box sx={{ mt: 1.25 }}>
                  <Typography variant="caption" color="text.secondary">
                    最近触发事件（对齐 {ELECTRON_EVENT_CHANNELS.length} 个后端事件）：
                    {emittedEvents.join(' | ')}
                  </Typography>
                </Box>
              )}
            </Box>
          </Grid>

          <Grid size={{ xs: 6, md: 5 }}>
            <Box
              sx={{
                p: 2,
                borderRadius: 2,
                backgroundColor: cardBg,
                border: `1px solid ${borderColor}`,
                height: '100%',
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center', mb: 1.25 }}
              >
                <SecurityOutlined fontSize="small" color="primary" />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  静态不变量检查（{report.summary.passedChecks}/
                  {report.summary.totalChecks}）
                </Typography>
              </Stack>

              <Stack spacing={1}>
                {report.checks.map((check) => (
                  <Box
                    key={check.id}
                    sx={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 1,
                      pb: 0.75,
                      borderBottom: `1px solid ${borderColor}`,
                      '&:last-of-type': { pb: 0, borderBottom: 'none' },
                    }}
                  >
                    {check.passed ? (
                      <CheckCircleOutlineRounded
                        color="success"
                        sx={{ fontSize: 16, mt: 0.25, flexShrink: 0 }}
                      />
                    ) : (
                      <ErrorOutlineRounded
                        color="error"
                        sx={{ fontSize: 16, mt: 0.25, flexShrink: 0 }}
                      />
                    )}
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {check.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {check.detail}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Stack>
            </Box>
          </Grid>
        </Grid>

        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            backgroundColor: cardBg,
            border: `1px solid ${borderColor}`,
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', mb: 1.5 }}
          >
            <WarningAmberRounded fontSize="small" color="warning" />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Tauri 2 vs Electron 架构评估矩阵（基于当前仓库真实扫描）
            </Typography>
          </Stack>

          <Stack spacing={1}>
            {typedMatrix.map((row) => {
              const statusMeta = MATRIX_STATUS_META[row.status]
              return (
                <Box
                  key={row.id}
                  sx={{
                    p: 1.25,
                    borderRadius: 1.5,
                    border: `1px solid ${borderColor}`,
                    bgcolor: isDark
                      ? 'rgba(255,255,255,0.02)'
                      : 'rgba(0,0,0,0.015)',
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      mb: 0.75,
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {row.dimension}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={(theme) => ({
                        fontWeight: 700,
                        color: theme.palette[statusMeta.tone].main,
                      })}
                    >
                      {statusMeta.label} · {RISK_LABELS[row.risk]}
                    </Typography>
                  </Box>
                  <Grid container spacing={1} columns={{ xs: 6, md: 12 }}>
                    <Grid size={{ xs: 6, md: 6 }}>
                      <Typography variant="caption" color="text.secondary">
                        Tauri 2：{row.tauri}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, md: 6 }}>
                      <Typography variant="caption" color="text.secondary">
                        Electron：{row.electron}
                      </Typography>
                    </Grid>
                  </Grid>
                  <Typography
                    variant="caption"
                    sx={{ display: 'block', mt: 0.5, color: 'text.primary' }}
                  >
                    结论：{row.note}
                  </Typography>
                </Box>
              )
            })}
          </Stack>
        </Box>

        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            backgroundColor: cardBg,
            border: `1px solid ${borderColor}`,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              mb: 1.25,
            }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              仓库耦合与边界清单
            </Typography>
            <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap' }}>
              <Button
                size="small"
                variant={couplingTab === 'tauri' ? 'contained' : 'outlined'}
                onClick={() => setCouplingTab('tauri')}
              >
                @tauri-apps ({report.summary.tauriImportsOutsideServicesCount})
              </Button>
              <Button
                size="small"
                variant={couplingTab === 'mihomo' ? 'contained' : 'outlined'}
                onClick={() => setCouplingTab('mihomo')}
              >
                mihomo-api ({report.summary.mihomoImportsOutsideServicesCount})
              </Button>
              <Button
                size="small"
                variant={couplingTab === 'shim' ? 'contained' : 'outlined'}
                onClick={() => setCouplingTab('shim')}
              >
                shim 未覆盖 ({report.summary.webShimMissingCommandsCount})
              </Button>
              <Button
                size="small"
                variant={couplingTab === 'crates' ? 'contained' : 'outlined'}
                onClick={() => setCouplingTab('crates')}
              >
                Rust crates ({report.summary.rustCratesCount})
              </Button>
            </Stack>
          </Box>

          <Box
            sx={{
              p: 1.25,
              borderRadius: 1.5,
              bgcolor: isDark ? '#1e1f29' : '#f4f6f8',
              border: `1px solid ${borderColor}`,
              maxHeight: 220,
              overflow: 'auto',
            }}
          >
            <Grid container spacing={0.75} columns={{ xs: 6, sm: 12 }}>
              {couplingItems.map((item) => (
                <Grid size={{ xs: 6, sm: 6 }} key={item}>
                  <Typography
                    variant="caption"
                    sx={{ fontFamily: 'ui-monospace, monospace' }}
                  >
                    {item}
                  </Typography>
                </Grid>
              ))}
            </Grid>
          </Box>
        </Box>
      </Stack>
    </BasePage>
  )
}

export default ElectronDemoPage
