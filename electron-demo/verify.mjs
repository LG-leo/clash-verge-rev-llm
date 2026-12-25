import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ARCHITECTURE_MATRIX,
  ELECTRON_ALLOWLIST_COMMANDS,
  ELECTRON_EVENT_CHANNELS,
  ELECTRON_SECURITY_BASELINE,
} from './shared/contract.mjs'

const DEMO_ROOT = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(DEMO_ROOT, '..')

const walkSourceFiles = (dir) => {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return walkSourceFiles(full)
    return [full]
  })
}

const toPosixRel = (fullPath) =>
  path.relative(REPO_ROOT, fullPath).split(path.sep).join('/')

const parseBindings = () => {
  const source = fs.readFileSync(
    path.join(REPO_ROOT, 'src/services/bindings.ts'),
    'utf8',
  )
  const cmdBlock = source.match(/export const commands = \{([\s\S]*?)\n\}/)
  const cmdBody = cmdBlock ? cmdBlock[1] : ''
  const commandKeys = [...cmdBody.matchAll(/^\s{2}(\w+):/gm)].map((m) => m[1])
  const invokeNames = [
    ...cmdBody.matchAll(/__TAURI_INVOKE<[^>]*>\(\s*'([^']+)'/g),
  ].map((m) => m[1])
  const channelCommands = [
    ...cmdBody.matchAll(/^\s{2}(\w+):[\s\S]*?Channel</gm),
  ].map((m) => m[1])

  const eventBlock = source.match(
    /export type VergeEventPayloads_Serialize = \{([\s\S]*?)\n\}/,
  )
  const eventNames = eventBlock
    ? [...eventBlock[1].matchAll(/^\s{2}'([^']+)'/gm)].map((m) => m[1])
    : []

  return { commandKeys, invokeNames, channelCommands, eventNames }
}

const parseWebShim = () => {
  const source = fs.readFileSync(
    path.join(REPO_ROOT, 'web-shims/tauri-core.ts'),
    'utf8',
  )
  const allCases = [...source.matchAll(/case '([^']+)':/g)].map((m) => m[1])
  return {
    tauriCases: allCases.filter((name) => !name.startsWith('plugin:mihomo|')),
    mihomoCases: allCases.filter((name) => name.startsWith('plugin:mihomo|')),
  }
}

const auditSrcTransportCoupling = () => {
  const srcFiles = walkSourceFiles(path.join(REPO_ROOT, 'src')).filter(
    (full) =>
      /\.(ts|tsx)$/.test(full) &&
      !full.endsWith('.test.ts') &&
      !full.endsWith('.test.tsx'),
  )

  const tauriOutsideServices = []
  const mihomoOutsideServices = []

  for (const full of srcFiles) {
    const rel = toPosixRel(full)
    if (rel.startsWith('src/services/')) continue
    const content = fs.readFileSync(full, 'utf8')
    if (/from ['"]@tauri-apps\//.test(content)) {
      tauriOutsideServices.push(rel)
    }
    if (/from ['"]tauri-plugin-mihomo-api['"]/.test(content)) {
      mihomoOutsideServices.push(rel)
    }
  }

  return {
    tauriOutsideServices: tauriOutsideServices.sort(),
    mihomoOutsideServices: mihomoOutsideServices.sort(),
  }
}

const auditRustCrates = () => {
  const cratesDir = path.join(REPO_ROOT, 'crates')
  if (!fs.existsSync(cratesDir)) return []
  return fs
    .readdirSync(cratesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

const auditElectronSecurity = () => {
  const mainSource = fs.readFileSync(
    path.join(DEMO_ROOT, 'main/index.mjs'),
    'utf8',
  )
  const routerSource = fs.readFileSync(
    path.join(DEMO_ROOT, 'main/router.mjs'),
    'utf8',
  )
  const preloadSource = fs.readFileSync(
    path.join(DEMO_ROOT, 'preload/index.mjs'),
    'utf8',
  )
  const demoPkg = JSON.parse(
    fs.readFileSync(path.join(DEMO_ROOT, 'package.json'), 'utf8'),
  )
  const rootPkg = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'),
  )

  return [
    {
      id: 'sec-context-isolation',
      label: 'contextIsolation 强制开启',
      passed:
        ELECTRON_SECURITY_BASELINE.contextIsolation === true &&
        mainSource.includes('contextIsolation: ELECTRON_SECURITY_BASELINE.contextIsolation'),
      detail: '防止渲染进程与 preload 上下文共享全局对象。',
    },
    {
      id: 'sec-node-integration',
      label: 'nodeIntegration 强制关闭',
      passed:
        ELECTRON_SECURITY_BASELINE.nodeIntegration === false &&
        mainSource.includes('nodeIntegration: ELECTRON_SECURITY_BASELINE.nodeIntegration'),
      detail: '禁止渲染进程直接访问 Node.js API 与文件系统。',
    },
    {
      id: 'sec-sandbox',
      label: 'Chromium Sandbox 强制开启',
      passed:
        ELECTRON_SECURITY_BASELINE.sandbox === true &&
        mainSource.includes('sandbox: ELECTRON_SECURITY_BASELINE.sandbox'),
      detail: '收窄 preload 与渲染进程操作系统权限面。',
    },
    {
      id: 'sec-no-raw-ipcrenderer',
      label: 'preload 不暴露裸 ipcRenderer',
      passed:
        preloadSource.includes('contextBridge.exposeInMainWorld') &&
        !/exposeInMainWorld\([^)]*ipcRenderer/.test(preloadSource),
      detail: '仅通过白名单 invoke / subscribe / openStream 暴露受控能力。',
    },
    {
      id: 'sec-origin-check',
      label: '主进程 IPC 校验 sender origin',
      passed:
        routerSource.includes('isAllowedSenderOrigin(senderUrl)') &&
        mainSource.includes('isAllowedSenderOrigin(senderUrl)'),
      detail: '拒绝来自非受信页面的 IPC 调用与流订阅请求。',
    },
    {
      id: 'sec-allowlist-gate',
      label: '主进程与 preload 双端命令白名单',
      passed:
        preloadSource.includes('isAllowedCommand(command)') &&
        routerSource.includes('isAllowedCommand(command)'),
      detail: '阻断未授权或未知命令进入主进程路由。',
    },
    {
      id: 'sec-csp',
      label: '主进程响应头注入 CSP',
      passed:
        mainSource.includes('Content-Security-Policy') &&
        mainSource.includes("default-src 'self'"),
      detail: '限制脚本与外部连接来源，降低 XSS 风险。',
    },
    {
      id: 'sec-isolated-deps',
      label: '根 package.json 未混入 electron 依赖',
      passed:
        !rootPkg.dependencies?.electron &&
        !rootPkg.devDependencies?.electron &&
        demoPkg.private === true,
      detail: '保持验证 demo 与主工程依赖树完全解耦。',
    },
  ]
}

const buildReport = () => {
  const bindings = parseBindings()
  const webShim = parseWebShim()
  const coupling = auditSrcTransportCoupling()
  const crates = auditRustCrates()
  const securityChecks = auditElectronSecurity()

  const shimMissingCommands = bindings.invokeNames.filter(
    (name) => !webShim.tauriCases.includes(name),
  )
  const eventParity = bindings.eventNames.every((name) =>
    ELECTRON_EVENT_CHANNELS.includes(name),
  )
  const allowlistMatchesBindings = ELECTRON_ALLOWLIST_COMMANDS.filter(
    (name) => name !== 'get_electron_demo_meta',
  ).every((name) => bindings.invokeNames.includes(name))

  const contractChecks = [
    {
      id: 'contract-events-parity',
      label: 'VergeEventPayloads 事件全量对齐',
      passed:
        eventParity &&
        bindings.eventNames.length === ELECTRON_EVENT_CHANNELS.length,
      detail: `${ELECTRON_EVENT_CHANNELS.length} / ${bindings.eventNames.length} 个后端事件已在 Electron 契约中对齐。`,
    },
    {
      id: 'contract-allowlist-valid',
      label: 'Electron demo 白名单命令存在于 bindings.ts',
      passed: allowlistMatchesBindings,
      detail: `${ELECTRON_ALLOWLIST_COMMANDS.length - 1} 个核心命令与 Tauri Specta 契约一一对应（另含 1 个 demo 元数据命令）。`,
    },
    {
      id: 'contract-channel-tracked',
      label: 'Channel<T> 流式命令已识别并映射',
      passed: bindings.channelCommands.length > 0,
      detail: `已识别 ${bindings.channelCommands.length} 个流式命令：${bindings.channelCommands.join(', ')}。`,
    },
  ]

  const allChecks = [...securityChecks, ...contractChecks]
  const passedCount = allChecks.filter((c) => c.passed).length

  return {
    generatedAt: new Date().toISOString(),
    scope: 'standalone-electron-demo-verification',
    overallStatus: passedCount === allChecks.length ? 'pass' : 'fail',
    summary: {
      totalChecks: allChecks.length,
      passedChecks: passedCount,
      failedChecks: allChecks.length - passedCount,
      tauriCommandsTotal: bindings.commandKeys.length,
      tauriEventsTotal: bindings.eventNames.length,
      tauriChannelCommands: bindings.channelCommands,
      electronAllowlistCount: ELECTRON_ALLOWLIST_COMMANDS.length,
      electronEventCount: ELECTRON_EVENT_CHANNELS.length,
      webShimTauriCases: webShim.tauriCases.length,
      webShimMihomoCases: webShim.mihomoCases.length,
      webShimMissingCommandsCount: shimMissingCommands.length,
      rustCratesCount: crates.length,
      tauriImportsOutsideServicesCount: coupling.tauriOutsideServices.length,
      mihomoImportsOutsideServicesCount: coupling.mihomoOutsideServices.length,
    },
    checks: allChecks,
    webShimMissingCommands: shimMissingCommands,
    coupling,
    rustCrates: crates,
    electronAllowlistCommands: [...ELECTRON_ALLOWLIST_COMMANDS],
    electronEventChannels: [...ELECTRON_EVENT_CHANNELS],
    matrix: [...ARCHITECTURE_MATRIX],
  }
}

const report = buildReport()
const reportPath = path.join(DEMO_ROOT, 'report.json')
fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')

console.log(
  `[electron-demo] status=${report.overallStatus} checks=${report.summary.passedChecks}/${report.summary.totalChecks}`,
)
console.log(
  `[electron-demo] commands=${report.summary.tauriCommandsTotal} events=${report.summary.tauriEventsTotal} shimMissing=${report.summary.webShimMissingCommandsCount} crates=${report.summary.rustCratesCount}`,
)
console.log(
  `[electron-demo] outsideServices: @tauri-apps=${report.summary.tauriImportsOutsideServicesCount}, mihomo-api=${report.summary.mihomoImportsOutsideServicesCount}`,
)

if (report.overallStatus !== 'pass') {
  for (const check of report.checks) {
    if (!check.passed) console.error(`[electron-demo] FAIL ${check.id}: ${check.label}`)
  }
  process.exitCode = 1
}
