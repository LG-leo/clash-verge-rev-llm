#!/usr/bin/env node
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

function readSockAddr(buffer, offset = 0) {
  if (buffer.length < offset + 4) return null
  const atyp = buffer[offset + 3]
  if (atyp === 0x01) {
    if (buffer.length < offset + 10) return null
    const host = [
      buffer[offset + 4],
      buffer[offset + 5],
      buffer[offset + 6],
      buffer[offset + 7],
    ].join('.')
    const port = buffer.readUInt16BE(offset + 8)
    return {
      atyp,
      host,
      port,
      rawAddr: buffer.subarray(offset + 3, offset + 10),
      totalLength: offset + 10,
    }
  }
  if (atyp === 0x03) {
    if (buffer.length < offset + 5) return null
    const len = buffer[offset + 4]
    if (buffer.length < offset + 7 + len) return null
    const host = buffer.subarray(offset + 5, offset + 5 + len).toString('utf8')
    const port = buffer.readUInt16BE(offset + 5 + len)
    return {
      atyp,
      host,
      port,
      rawAddr: buffer.subarray(offset + 3, offset + 7 + len),
      totalLength: offset + 7 + len,
    }
  }
  if (atyp === 0x04) {
    if (buffer.length < offset + 22) return null
    const parts = []
    for (let i = 0; i < 16; i += 2) {
      parts.push(buffer.readUInt16BE(offset + 4 + i).toString(16))
    }
    const port = buffer.readUInt16BE(offset + 20)
    return {
      atyp,
      host: parts.join(':'),
      port,
      rawAddr: buffer.subarray(offset + 3, offset + 22),
      totalLength: offset + 22,
    }
  }
  return { error: `unsupported_atyp:${atyp}` }
}

function buildSocks5DomainOrIpPayload(atyp, host, port, rawAddr) {
  if (rawAddr && rawAddr.length > 0) {
    return Buffer.concat([Buffer.from([0x05, 0x01, 0x00]), rawAddr])
  }
  if (net.isIPv4(host)) {
    const octets = host.split('.').map(Number)
    const portBuf = Buffer.allocUnsafe(2)
    portBuf.writeUInt16BE(port, 0)
    return Buffer.concat([Buffer.from([0x05, 0x01, 0x00, 0x01, ...octets]), portBuf])
  }
  const hostBuf = Buffer.from(host, 'utf8')
  const portBuf = Buffer.allocUnsafe(2)
  portBuf.writeUInt16BE(port, 0)
  return Buffer.concat([
    Buffer.from([0x05, 0x01, 0x00, 0x03, hostBuf.length]),
    hostBuf,
    portBuf,
  ])
}

function socks5ConnectUpstream({ upstreamHost, upstreamPort, atyp, host, port, rawAddr }) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: upstreamHost, port: upstreamPort })
    let state = 'greeting'
    let buf = Buffer.alloc(0)

    const cleanup = () => {
      socket.removeListener('data', onData)
      socket.removeListener('error', onError)
      socket.removeListener('close', onClose)
    }
    const onError = (err) => {
      cleanup()
      reject(err)
    }
    const onClose = () => {
      cleanup()
      reject(new Error('upstream closed before SOCKS5 handshake completed'))
    }
    const onData = (chunk) => {
      buf = Buffer.concat([buf, chunk])
      if (state === 'greeting') {
        if (buf.length < 2) return
        if (buf[0] !== 0x05 || buf[1] !== 0x00) {
          cleanup()
          socket.destroy()
          reject(new Error(`upstream SOCKS5 auth failed: ${buf[0]}:${buf[1]}`))
          return
        }
        buf = buf.subarray(2)
        state = 'reply'
        socket.write(buildSocks5DomainOrIpPayload(atyp, host, port, rawAddr))
      }
      if (state === 'reply') {
        if (buf.length < 4) return
        if (buf[0] !== 0x05 || buf[1] !== 0x00) {
          cleanup()
          socket.destroy()
          reject(new Error(`upstream SOCKS5 connect failed with code ${buf[1]}`))
          return
        }
        const replyAtyp = buf[3]
        let need = 10
        if (replyAtyp === 0x03) {
          if (buf.length < 5) return
          need = 7 + buf[4]
        } else if (replyAtyp === 0x04) {
          need = 22
        }
        if (buf.length < need) return
        const leftover = buf.subarray(need)
        cleanup()
        resolve({ socket, leftover })
      }
    }

    socket.once('connect', () => {
      socket.write(Buffer.from([0x05, 0x01, 0x00]))
    })
    socket.on('data', onData)
    socket.on('error', onError)
    socket.on('close', onClose)
  })
}

function parseAuthority(authority) {
  if (authority.startsWith('[')) {
    const idx = authority.indexOf(']:')
    if (idx === -1) return null
    return {
      host: authority.slice(1, idx),
      port: Number(authority.slice(idx + 2)),
    }
  }
  const idx = authority.lastIndexOf(':')
  if (idx === -1) return null
  return {
    host: authority.slice(0, idx),
    port: Number(authority.slice(idx + 1)),
  }
}

export async function startBrowserExtensionDaemon(options = {}) {
  const host = options.host || '127.0.0.1'
  const port = Number(options.port ?? 10808)
  const mode = options.mode === 'dual_listener' ? 'dual_listener' : 'entry'
  const upstreamHost = options.upstreamHost || '127.0.0.1'
  const upstreamPort = Number(options.upstreamPort ?? 10809)
  const username = options.username ? String(options.username) : ''
  const password = options.password ? String(options.password) : ''
  const requiresAuth = Boolean(username || password)

  const stats = {
    requests: 0,
    socks5Requests: 0,
    httpRequests: 0,
    lastTarget: null,
  }

  async function openTarget({ atyp, host: targetHost, port: targetPort, rawAddr }) {
    stats.requests += 1
    stats.lastTarget = `${targetHost}:${targetPort}`
    if (mode === 'dual_listener') {
      return socks5ConnectUpstream({
        upstreamHost,
        upstreamPort,
        atyp,
        host: targetHost,
        port: targetPort,
        rawAddr,
      })
    }
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host: targetHost, port: targetPort }, () => {
        resolve({ socket, leftover: Buffer.alloc(0) })
      })
      socket.once('error', reject)
    })
  }

  const server = net.createServer((client) => {
    let stage = 'detect'
    let buf = Buffer.alloc(0)

    const handleSocks5 = async () => {
      while (true) {
        if (stage === 'socks-greeting') {
          if (buf.length < 2) return
          const nmethods = buf[1]
          if (buf.length < 2 + nmethods) return
          const methods = buf.subarray(2, 2 + nmethods)
          buf = buf.subarray(2 + nmethods)
          if (requiresAuth) {
            if (!methods.includes(0x02)) {
              client.end(Buffer.from([0x05, 0xff]))
              return
            }
            client.write(Buffer.from([0x05, 0x02]))
            stage = 'socks-auth'
          } else {
            if (!methods.includes(0x00)) {
              client.end(Buffer.from([0x05, 0xff]))
              return
            }
            client.write(Buffer.from([0x05, 0x00]))
            stage = 'socks-request'
          }
        } else if (stage === 'socks-auth') {
          if (buf.length < 2) return
          const ulen = buf[1]
          if (buf.length < 3 + ulen) return
          const plen = buf[2 + ulen]
          if (buf.length < 3 + ulen + plen) return
          const user = buf.subarray(2, 2 + ulen).toString('utf8')
          const pass = buf
            .subarray(3 + ulen, 3 + ulen + plen)
            .toString('utf8')
          buf = buf.subarray(3 + ulen + plen)
          if (user !== username || pass !== password) {
            client.end(Buffer.from([0x01, 0x01]))
            return
          }
          client.write(Buffer.from([0x01, 0x00]))
          stage = 'socks-request'
        } else if (stage === 'socks-request') {
          const parsed = readSockAddr(buf, 0)
          if (!parsed) return
          if (parsed.error || buf[0] !== 0x05 || buf[1] !== 0x01) {
            client.end(Buffer.from([0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
            return
          }
          const initialPayload = buf.subarray(parsed.totalLength)
          buf = Buffer.alloc(0)
          stage = 'tunnel'
          client.removeListener('data', onData)
          stats.socks5Requests += 1
          try {
            const { socket: upstream, leftover } = await openTarget(parsed)
            client.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
            if (initialPayload.length > 0) upstream.write(initialPayload)
            if (leftover.length > 0) client.write(leftover)
            client.pipe(upstream)
            upstream.pipe(client)
            upstream.on('error', () => client.destroy())
            client.on('error', () => upstream.destroy())
          } catch {
            client.end(Buffer.from([0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
          }
          return
        } else {
          return
        }
      }
    }

    const handleHttp = async () => {
      const headerEnd = buf.indexOf('\r\n\r\n')
      if (headerEnd === -1) return
      const headerText = buf.subarray(0, headerEnd).toString('utf8')
      const initialPayload = buf.subarray(headerEnd + 4)
      buf = Buffer.alloc(0)
      stage = 'tunnel'
      client.removeListener('data', onData)

      const lines = headerText.split('\r\n')
      const [method, authority] = (lines[0] || '').split(/\s+/)
      if (!method || method.toUpperCase() !== 'CONNECT' || !authority) {
        client.end('HTTP/1.1 405 Method Not Allowed\r\nConnection: close\r\n\r\n')
        return
      }
      if (requiresAuth) {
        const authHeader = lines.find((line) =>
          line.toLowerCase().startsWith('proxy-authorization:'),
        )
        const encoded = authHeader?.split(':')[1]?.trim().replace(/^Basic\s+/i, '')
        const decoded = encoded ? Buffer.from(encoded, 'base64').toString('utf8') : ''
        const sep = decoded.indexOf(':')
        const user = sep >= 0 ? decoded.slice(0, sep) : ''
        const pass = sep >= 0 ? decoded.slice(sep + 1) : ''
        if (user !== username || pass !== password) {
          client.end(
            'HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="CVR"\r\nConnection: close\r\n\r\n',
          )
          return
        }
      }
      const target = parseAuthority(authority)
      if (!target || !Number.isInteger(target.port) || target.port < 1) {
        client.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')
        return
      }
      stats.httpRequests += 1
      try {
        const { socket: upstream, leftover } = await openTarget({
          atyp: net.isIPv4(target.host) ? 0x01 : net.isIPv6(target.host) ? 0x04 : 0x03,
          host: target.host,
          port: target.port,
        })
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
        if (initialPayload.length > 0) upstream.write(initialPayload)
        if (leftover.length > 0) client.write(leftover)
        client.pipe(upstream)
        upstream.pipe(client)
        upstream.on('error', () => client.destroy())
        client.on('error', () => upstream.destroy())
      } catch {
        client.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n')
      }
    }

    const onData = (chunk) => {
      buf = Buffer.concat([buf, chunk])
      if (stage === 'detect') {
        stage = buf[0] === 0x05 ? 'socks-greeting' : 'http-connect'
      }
      if (stage.startsWith('socks-')) {
        void handleSocks5()
      } else if (stage === 'http-connect') {
        void handleHttp()
      }
    }

    client.on('data', onData)
    client.on('error', () => {})
  })

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, () => {
      server.removeListener('error', reject)
      resolve()
    })
  })

  const address = server.address()
  return {
    port: typeof address === 'object' && address ? address.port : port,
    host,
    mode,
    stats,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve())
      }),
  }
}

export function spawnDetachedDaemon(options = {}) {
  const scriptPath = fileURLToPath(import.meta.url)
  const args = [
    scriptPath,
    '--daemon',
    '--host',
    String(options.host || '127.0.0.1'),
    '--port',
    String(options.port ?? 10808),
    '--mode',
    options.mode === 'dual_listener' ? 'dual_listener' : 'entry',
    '--upstream-host',
    String(options.upstreamHost || '127.0.0.1'),
    '--upstream-port',
    String(options.upstreamPort ?? 10809),
  ]
  if (options.username) args.push('--username', String(options.username))
  if (options.password) args.push('--password', String(options.password))
  if (options.pidFile) args.push('--pid-file', String(options.pidFile))

  const child = spawn(process.execPath, args, {
    detached: true,
    stdio: 'ignore',
  })
  child.unref()
  return child.pid
}

function sendNativeMessage(payload) {
  const json = Buffer.from(JSON.stringify(payload), 'utf8')
  const header = Buffer.alloc(4)
  header.writeUInt32LE(json.length, 0)
  process.stdout.write(Buffer.concat([header, json]))
}

function parseCliArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--daemon') args.daemon = true
    else if (token === '--native-messaging') args.nativeMessaging = true
    else if (token === '--host') args.host = argv[++i]
    else if (token === '--port') args.port = Number(argv[++i])
    else if (token === '--mode') args.mode = argv[++i]
    else if (token === '--upstream-host') args.upstreamHost = argv[++i]
    else if (token === '--upstream-port') args.upstreamPort = Number(argv[++i])
    else if (token === '--username') args.username = argv[++i]
    else if (token === '--password') args.password = argv[++i]
    else if (token === '--pid-file') args.pidFile = argv[++i]
  }
  return args
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (isMain) {
  const cli = parseCliArgs(process.argv.slice(2))
  if (cli.nativeMessaging) {
    const pid = spawnDetachedDaemon(cli)
    let incoming = Buffer.alloc(0)
    process.stdin.on('data', (chunk) => {
      incoming = Buffer.concat([incoming, chunk])
      while (incoming.length >= 4) {
        const len = incoming.readUInt32LE(0)
        if (incoming.length < 4 + len) break
        const msg = incoming.subarray(4, 4 + len).toString('utf8')
        incoming = incoming.subarray(4 + len)
        sendNativeMessage({ ok: true, daemonPid: pid, echo: JSON.parse(msg) })
      }
    })
    process.stdin.on('end', () => {
      process.exit(0)
    })
    sendNativeMessage({ ok: true, status: 'daemon-detached', daemonPid: pid })
  } else {
    const daemon = await startBrowserExtensionDaemon(cli)
    if (cli.pidFile) {
      await fs.writeFile(
        cli.pidFile,
        JSON.stringify({ pid: process.pid, port: daemon.port, mode: daemon.mode }),
        'utf8',
      )
    }
    const shutdown = async () => {
      await daemon.close()
      process.exit(0)
    }
    process.on('SIGTERM', () => void shutdown())
    process.on('SIGINT', () => void shutdown())
  }
}
