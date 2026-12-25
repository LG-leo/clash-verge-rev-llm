import { createHash } from 'node:crypto'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

import AdmZip from 'adm-zip'
import axios from 'axios'
import { HttpsProxyAgent } from 'https-proxy-agent'
import * as tar from 'tar'

import { log_debug, log_error, log_info, log_success } from '../lib/log.mjs'

const ROOT_DIR = path.resolve(fileURLToPath(new URL('../..', import.meta.url)))
const TAURI_DIR = path.join(ROOT_DIR, 'src-tauri')
const SIDECAR_DIR = path.join(TAURI_DIR, 'sidecar')
const RESOURCES_DIR = path.join(TAURI_DIR, 'resources')
const WINDOWS_PACKAGES_DIR = path.join(TAURI_DIR, 'packages', 'windows')
const CORE_HASHES_PATH = path.join(WINDOWS_PACKAGES_DIR, 'core-hashes.nsh')

const META_URL_PREFIX = 'https://github.com/MetaCubeX/mihomo/releases/download'
const META_VERSION_URL =
  'https://github.com/MetaCubeX/mihomo/releases/latest/download/version.txt'
const META_GEO_PREFIX =
  'https://github.com/MetaCubeX/meta-rules-dat/releases/latest/download'
const SERVICE_REPO = 'clash-verge-rev/clash-verge-service-ipc'
const NSIS_SIMPLESC_URL =
  'https://github.com/Speed7811/nsis-simple-service-plugin/releases/download/1.31/NSIS_Simple_Service_Plugin_1.31_Unicode.zip'

// Mirrors asset_base_name() in src-tauri/src/feat/core_upgrade.rs
const META_ASSET_MAP = {
  'x86_64-pc-windows-msvc': 'mihomo-windows-amd64-v2',
  'i686-pc-windows-msvc': 'mihomo-windows-386',
  'aarch64-pc-windows-msvc': 'mihomo-windows-arm64',
  'x86_64-apple-darwin': 'mihomo-darwin-amd64-v2-go122',
  'aarch64-apple-darwin': 'mihomo-darwin-arm64-go122',
  'x86_64-unknown-linux-gnu': 'mihomo-linux-amd64-v2',
  'i686-unknown-linux-gnu': 'mihomo-linux-386',
  'aarch64-unknown-linux-gnu': 'mihomo-linux-arm64',
  'armv7-unknown-linux-gnueabihf': 'mihomo-linux-armv7',
  'riscv64gc-unknown-linux-gnu': 'mihomo-linux-riscv64',
  'loongarch64-unknown-linux-gnu': 'mihomo-linux-loong64',
}

const SERVICE_TARGETS = new Set([
  'x86_64-pc-windows-msvc',
  'i686-pc-windows-msvc',
  'aarch64-pc-windows-msvc',
  'x86_64-apple-darwin',
  'aarch64-apple-darwin',
  'x86_64-unknown-linux-gnu',
  'i686-unknown-linux-gnu',
  'aarch64-unknown-linux-gnu',
  'armv7-unknown-linux-gnueabihf',
])

const GEO_ASSETS = [
  { name: 'Country.mmdb', url: `${META_GEO_PREFIX}/country.mmdb` },
  { name: 'ASN.mmdb', url: `${META_GEO_PREFIX}/GeoLite2-ASN.mmdb` },
  { name: 'geoip.dat', url: `${META_GEO_PREFIX}/geoip.dat` },
  { name: 'geosite.dat', url: `${META_GEO_PREFIX}/geosite.dat` },
]

function resolveHostTarget() {
  const { platform, arch } = process
  if (platform === 'win32') {
    if (arch === 'x64') return 'x86_64-pc-windows-msvc'
    if (arch === 'arm64') return 'aarch64-pc-windows-msvc'
    if (arch === 'ia32') return 'i686-pc-windows-msvc'
  }
  if (platform === 'darwin') {
    if (arch === 'arm64') return 'aarch64-apple-darwin'
    if (arch === 'x64') return 'x86_64-apple-darwin'
  }
  if (platform === 'linux') {
    if (arch === 'x64') return 'x86_64-unknown-linux-gnu'
    if (arch === 'arm64') return 'aarch64-unknown-linux-gnu'
    if (arch === 'arm') return 'armv7-unknown-linux-gnueabihf'
    if (arch === 'riscv64') return 'riscv64gc-unknown-linux-gnu'
    if (arch === 'loong64') return 'loongarch64-unknown-linux-gnu'
  }
  throw new Error(`Unsupported host platform/arch: ${platform}/${arch}`)
}

function parseCliArgs(argv) {
  let force = false
  let target = ''

  for (const arg of argv) {
    if (arg === '--force' || arg === '-f') {
      force = true
    } else if (!arg.startsWith('-')) {
      target = arg
    }
  }

  return {
    force,
    target: target || resolveHostTarget(),
  }
}

function createHttpClient() {
  const proxyUrl =
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy ||
    process.env.ALL_PROXY ||
    process.env.all_proxy

  const headers = { 'User-Agent': 'clash-verge-rev-prebuild' }
  const agent = proxyUrl ? new HttpsProxyAgent(proxyUrl) : undefined
  if (proxyUrl) {
    log_debug(`Using proxy: ${proxyUrl}`)
  }

  return axios.create({
    timeout: 120_000,
    maxRedirects: 10,
    headers,
    ...(agent ? { httpsAgent: agent, httpAgent: agent, proxy: false } : {}),
  })
}

async function downloadBuffer(client, url, extraHeaders = {}) {
  log_debug(`Downloading ${url}`)
  const response = await client.get(url, {
    responseType: 'arraybuffer',
    headers: extraHeaders,
  })
  const buf = Buffer.from(response.data)
  if (buf.length === 0) {
    throw new Error(`Empty response body from ${url}`)
  }
  return buf
}

function assertExecutableHeader(buf, platform, label) {
  if (buf.length < 4) {
    throw new Error(`${label} is too small (${buf.length} bytes)`)
  }
  if (platform === 'windows') {
    if (buf[0] !== 0x4d || buf[1] !== 0x5a) {
      throw new Error(`${label} does not have a valid PE (MZ) header`)
    }
    return
  }
  if (platform === 'darwin') {
    const magic = buf.readUInt32BE(0)
    const validMacho =
      magic === 0xcffaedfe ||
      magic === 0xfeedfacf ||
      magic === 0xcefaedfe ||
      magic === 0xfeedface ||
      magic === 0xcafebabe ||
      magic === 0xbebafeca
    if (!validMacho) {
      throw new Error(
        `${label} does not have a valid Mach-O header (0x${magic.toString(16)})`,
      )
    }
    return
  }
  if (
    buf[0] !== 0x7f ||
    buf[1] !== 0x45 ||
    buf[2] !== 0x4c ||
    buf[3] !== 0x46
  ) {
    throw new Error(`${label} does not have a valid ELF header`)
  }
}

function targetPlatform(target) {
  if (target.includes('windows')) return 'windows'
  if (target.includes('apple-darwin')) return 'darwin'
  return 'linux'
}

function writeWindowsCoreHash(exePath) {
  const digest = createHash('sha256')
    .update(readFileSync(exePath))
    .digest('hex')
  mkdirSync(WINDOWS_PACKAGES_DIR, { recursive: true })
  const content = `; Generated by scripts/build/prebuild.mjs\n!define MIHOMO_SHA256 "${digest}"\n`
  writeFileSync(CORE_HASHES_PATH, content, 'utf8')
  log_success(`Wrote MIHOMO_SHA256 (${digest}) to core-hashes.nsh`)
}

async function resolveMihomoVersion(client) {
  if (process.env.MIHOMO_VERSION) {
    return process.env.MIHOMO_VERSION.trim().replace(/^v?/, 'v')
  }
  const { data } = await client.get(META_VERSION_URL, { responseType: 'text' })
  const version = String(data).trim().replace(/^v?/, 'v')
  if (!/^v\d+\.\d+\.\d+/.test(version)) {
    throw new Error(`Unexpected Mihomo version: ${version}`)
  }
  return version
}

async function prepareMihomo(client, target, force) {
  const assetBase = META_ASSET_MAP[target]
  if (!assetBase) {
    throw new Error(`Unsupported Mihomo target: ${target}`)
  }

  const platform = targetPlatform(target)
  const isWin = platform === 'windows'
  const outName = `verge-mihomo-${target}${isWin ? '.exe' : ''}`
  const outPath = path.join(SIDECAR_DIR, outName)

  mkdirSync(SIDECAR_DIR, { recursive: true })

  if (existsSync(outPath) && !force) {
    assertExecutableHeader(readFileSync(outPath), platform, outName)
    log_debug(`Sidecar exists, skipping download: ${outName}`)
    if (isWin) writeWindowsCoreHash(outPath)
    return
  }

  const version = await resolveMihomoVersion(client)
  const ext = isWin ? 'zip' : 'gz'
  const url = `${META_URL_PREFIX}/${version}/${assetBase}-${version}.${ext}`
  log_info(`Fetching Mihomo ${version} (${assetBase})`)
  const archive = await downloadBuffer(client, url)

  let binaryBuf
  if (isWin) {
    const zip = new AdmZip(archive)
    const entry = zip
      .getEntries()
      .find((item) => !item.isDirectory && item.entryName.endsWith('.exe'))
    if (!entry) {
      throw new Error(`No .exe binary found inside ${url}`)
    }
    binaryBuf = entry.getData()
  } else {
    binaryBuf = gunzipSync(archive)
  }

  assertExecutableHeader(binaryBuf, platform, outName)
  writeFileSync(outPath, binaryBuf)
  if (!isWin) {
    chmodSync(outPath, 0o755)
  }
  log_success(`Staged sidecar: ${path.relative(ROOT_DIR, outPath)}`)

  if (isWin) {
    writeWindowsCoreHash(outPath)
  }
}

async function resolveServiceVersion(client) {
  if (process.env.SERVICE_VERSION) {
    return process.env.SERVICE_VERSION.trim().replace(/^v?/, 'v')
  }

  const cargoToml = readFileSync(path.join(TAURI_DIR, 'Cargo.toml'), 'utf8')
  const match = cargoToml.match(
    /clash_verge_service_ipc\s*=\s*\{[^}]*version\s*=\s*"([^"]+)"/,
  )
  if (match?.[1]) {
    return `v${match[1].trim().replace(/^v/, '')}`
  }

  const headers = process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {}
  const { data } = await client.get(
    `https://api.github.com/repos/${SERVICE_REPO}/releases/latest`,
    { headers },
  )
  return data.tag_name
}

async function prepareService(client, target, force) {
  if (!SERVICE_TARGETS.has(target)) {
    log_debug(`No prebuilt clash-verge-service release for ${target}; skipping`)
    return
  }

  const platform = targetPlatform(target)
  const isWin = platform === 'windows'
  const isLinux = platform === 'linux'
  const exeSuffix = isWin ? '.exe' : ''
  const binNames = [
    'clash-verge-service',
    'clash-verge-service-install',
    'clash-verge-service-uninstall',
  ]

  const destMap = new Map(
    binNames.map((name) => {
      const dest = isLinux
        ? path.join(SIDECAR_DIR, `${name}-${target}`)
        : path.join(RESOURCES_DIR, `${name}${exeSuffix}`)
      return [`${name}${exeSuffix}`, dest]
    }),
  )

  const allExist = [...destMap.values()].every((p) => existsSync(p))
  if (allExist && !force) {
    log_debug('Service binaries exist, skipping download')
    return
  }

  mkdirSync(isLinux ? SIDECAR_DIR : RESOURCES_DIR, { recursive: true })

  const version = await resolveServiceVersion(client)
  const ext = isWin ? 'zip' : 'tar.gz'
  const assetName = `clash-verge-service-ipc-${version}-${target}.${ext}`
  const url = `https://github.com/${SERVICE_REPO}/releases/download/${version}/${assetName}`

  log_info(`Fetching clash-verge-service-ipc ${version} (${target})`)
  const archive = await downloadBuffer(client, url)

  if (isWin) {
    const zip = new AdmZip(archive)
    for (const [srcName, destPath] of destMap.entries()) {
      const entry = zip
        .getEntries()
        .find(
          (item) =>
            !item.isDirectory &&
            path.posix.basename(item.entryName) === srcName,
        )
      if (!entry) {
        throw new Error(`Missing ${srcName} inside ${assetName}`)
      }
      const data = entry.getData()
      assertExecutableHeader(data, platform, srcName)
      writeFileSync(destPath, data)
      log_success(`Staged service: ${path.relative(ROOT_DIR, destPath)}`)
    }
    return
  }

  const tmpDir = mkdtempSync(path.join(tmpdir(), 'cvr-service-'))
  const tmpArchive = path.join(tmpDir, assetName)
  writeFileSync(tmpArchive, archive)
  try {
    await tar.x({
      file: tmpArchive,
      cwd: tmpDir,
      filter: (entryPath) => destMap.has(path.posix.basename(entryPath)),
    })

    const { readdirSync, statSync } = await import('node:fs')
    const found = new Map()
    const scan = (dir) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name)
        if (statSync(full).isDirectory()) scan(full)
        else if (destMap.has(name)) found.set(name, full)
      }
    }
    scan(tmpDir)

    for (const [srcName, destPath] of destMap.entries()) {
      const extractedPath = found.get(srcName)
      if (!extractedPath) {
        throw new Error(`Missing ${srcName} inside ${assetName}`)
      }
      assertExecutableHeader(readFileSync(extractedPath), platform, srcName)
      copyFileSync(extractedPath, destPath)
      chmodSync(destPath, 0o755)
      log_success(`Staged service: ${path.relative(ROOT_DIR, destPath)}`)
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
}

async function prepareGeoAssets(client, force) {
  mkdirSync(RESOURCES_DIR, { recursive: true })

  for (const asset of GEO_ASSETS) {
    const destPath = path.join(RESOURCES_DIR, asset.name)
    if (existsSync(destPath) && !force) {
      log_debug(`Geo asset exists, skipping: ${asset.name}`)
      continue
    }
    log_info(`Fetching ${asset.name}`)
    const data = await downloadBuffer(client, asset.url)
    writeFileSync(destPath, data)
    log_success(`Staged geo asset: ${path.relative(ROOT_DIR, destPath)}`)
  }
}

async function prepareWindowsNsisPlugin(client, target, force) {
  if (targetPlatform(target) !== 'windows') return

  const pluginDirs = []
  // Matches `!addplugindir "$%AppData%\Local\NSIS\"` in src-tauri/packages/windows/installer.nsi
  if (process.env.APPDATA) {
    pluginDirs.push(path.join(process.env.APPDATA, 'Local', 'NSIS'))
  }
  if (process.env.LOCALAPPDATA) {
    pluginDirs.push(path.join(process.env.LOCALAPPDATA, 'NSIS'))
  }
  if (pluginDirs.length === 0) {
    log_debug('Neither APPDATA nor LOCALAPPDATA is set; skipping SimpleSC.dll')
    return
  }

  const destFiles = [...new Set(pluginDirs)].map((dir) =>
    path.join(dir, 'SimpleSC.dll'),
  )
  if (destFiles.every((file) => existsSync(file)) && !force) {
    log_debug('NSIS SimpleSC.dll exists, skipping download')
    return
  }

  log_info('Fetching NSIS SimpleSC plugin (Unicode)')
  const archive = await downloadBuffer(client, NSIS_SIMPLESC_URL)
  const zip = new AdmZip(archive)
  const entry = zip
    .getEntries()
    .find(
      (item) =>
        !item.isDirectory &&
        path.posix.basename(item.entryName).toLowerCase() === 'simplesc.dll',
    )
  if (!entry) {
    throw new Error('SimpleSC.dll not found inside NSIS plugin archive')
  }

  const dllBuf = entry.getData()
  assertExecutableHeader(dllBuf, 'windows', 'SimpleSC.dll')

  for (const destFile of destFiles) {
    mkdirSync(path.dirname(destFile), { recursive: true })
    writeFileSync(destFile, dllBuf)
    log_success(`Staged NSIS plugin: ${destFile}`)
  }
}

async function main() {
  const { target, force } = parseCliArgs(process.argv.slice(2))
  log_info(`Preparing Tauri build resources for ${target}`)

  const client = createHttpClient()
  await prepareMihomo(client, target, force)
  await prepareService(client, target, force)
  await prepareGeoAssets(client, force)
  await prepareWindowsNsisPlugin(client, target, force)

  log_success(`Prebuild completed for ${target}`)
}

main().catch((error) => {
  log_error(`Prebuild failed: ${error?.message || error}`)
  process.exitCode = 1
})
