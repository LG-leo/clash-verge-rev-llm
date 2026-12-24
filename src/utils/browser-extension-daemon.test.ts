import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import dgram from 'node:dgram'
import fs from 'node:fs/promises'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'

import { startBrowserExtensionDaemon } from '../../scripts/lib/browser-extension-daemon.mjs'

import { appendNoResolveToRule } from './browser-extension-chain.ts'

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      srv.close(() => resolve(port))
    })
    srv.on('error', reject)
  })
}

async function httpGetViaHttpProxy({ proxyHost, proxyPort, url }) {
  const parsed = new URL(url)
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: proxyHost,
        port: proxyPort,
        method: 'GET',
        path: url,
        headers: { Host: parsed.host, Connection: 'close' },
      },
      (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString('utf8'),
          }),
        )
      },
    )
    req.setTimeout(6000, () => {
      req.destroy(new Error('HTTP proxy request timed out'))
    })
    req.on('error', reject)
    req.end()
  })
}

function startMockSocks5Node() {
  const requests = []
  const server = net.createServer((client) => {
    let stage = 'greeting'
    let buf = Buffer.alloc(0)
    const onData = (chunk) => {
      buf = Buffer.concat([buf, chunk])
      if (stage === 'greeting') {
        if (buf.length < 2) return
        const nmethods = buf[1]
        if (buf.length < 2 + nmethods) return
        buf = buf.subarray(2 + nmethods)
        stage = 'request'
        client.write(Buffer.from([0x05, 0x00]))
      }
      if (stage === 'request') {
        if (buf.length < 4) return
        const atyp = buf[3]
        let host = ''
        let port = 0
        let end = 0
        if (atyp === 0x01) {
          if (buf.length < 10) return
          host = `${buf[4]}.${buf[5]}.${buf[6]}.${buf[7]}`
          port = buf.readUInt16BE(8)
          end = 10
        } else if (atyp === 0x03) {
          if (buf.length < 5) return
          const len = buf[4]
          if (buf.length < 7 + len) return
          host = buf.subarray(5, 5 + len).toString('utf8')
          port = buf.readUInt16BE(5 + len)
          end = 7 + len
        } else {
          client.end(Buffer.from([0x05, 0x08, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
          return
        }
        const initial = buf.subarray(end)
        client.removeListener('data', onData)
        requests.push({ atyp, host, port })
        const upstream = net.connect({ host: '127.0.0.1', port }, () => {
          client.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
          if (initial.length > 0) upstream.write(initial)
          client.pipe(upstream)
          upstream.pipe(client)
        })
        upstream.on('error', () => {
          client.end(Buffer.from([0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
        })
      }
    }
    client.on('data', onData)
  })
  return {
    requests,
    start: async () => {
      const port = await getFreePort()
      await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
      return port
    },
    close: () => new Promise((resolve) => server.close(() => resolve())),
  }
}

async function startMockDnsServer() {
  const queries = []
  const socket = dgram.createSocket('udp4')
  socket.on('message', (msg, rinfo) => {
    queries.push({ bytes: msg.length })
    if (msg.length < 12) return
    const response = Buffer.from([
      msg[0],
      msg[1],
      0x81,
      0x83,
      msg[4],
      msg[5],
      0x00,
      0x00,
      0x00,
      0x00,
      0x00,
      0x00,
      ...msg.subarray(12),
    ])
    socket.send(response, rinfo.port, rinfo.address)
  })
  const port = await new Promise((resolve) => {
    socket.bind(0, '127.0.0.1', () => {
      const addr = socket.address()
      resolve(typeof addr === 'object' ? addr.port : 0)
    })
  })
  return {
    port,
    queries,
    close: () => new Promise((resolve) => socket.close(() => resolve())),
  }
}

async function waitForPort(port, timeoutMs = 6000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      await new Promise((resolve, reject) => {
        const s = net.connect({ host: '127.0.0.1', port }, () => {
          s.end()
          resolve()
        })
        s.on('error', reject)
      })
      return
    } catch {
      await new Promise((r) => setTimeout(r, 80))
    }
  }
  throw new Error(`Port ${port} did not open in ${timeoutMs}ms`)
}

describe('browser-extension-daemon', () => {
  it('forwards SOCKS5 DOMAINNAME requests through upstream listener in dual_listener mode', async () => {
    const httpServer = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      res.end('ok-target')
    })
    const targetPort = await getFreePort()
    await new Promise((resolve) => httpServer.listen(targetPort, '127.0.0.1', resolve))

    const mockUpstream = startMockSocks5Node()
    const upstreamPort = await mockUpstream.start()

    const daemon = await startBrowserExtensionDaemon({
      host: '127.0.0.1',
      port: await getFreePort(),
      mode: 'dual_listener',
      upstreamPort,
    })

    try {
      const socket = net.connect({ host: '127.0.0.1', port: daemon.port })
      await new Promise((resolve) => socket.once('connect', resolve))
      socket.write(Buffer.from([0x05, 0x01, 0x00]))
      const authReply = await new Promise((resolve) => socket.once('data', resolve))
      assert.deepEqual(authReply, Buffer.from([0x05, 0x00]))

      const domain = Buffer.from('local.verify.example', 'utf8')
      const portBuf = Buffer.allocUnsafe(2)
      portBuf.writeUInt16BE(targetPort, 0)
      socket.write(
        Buffer.concat([
          Buffer.from([0x05, 0x01, 0x00, 0x03, domain.length]),
          domain,
          portBuf,
        ]),
      )

      const connectReply = await new Promise((resolve) => socket.once('data', resolve))
      assert.equal(connectReply[1], 0x00)
      socket.write(
        'GET / HTTP/1.1\r\nHost: local.verify.example\r\nConnection: close\r\n\r\n',
      )
      const body = await new Promise((resolve) => {
        const chunks = []
        socket.on('data', (chunk) => chunks.push(chunk))
        socket.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
      })
      assert.match(body, /ok-target/)
      assert.equal(mockUpstream.requests.length, 1)
      assert.equal(mockUpstream.requests[0].atyp, 0x03)
      assert.equal(mockUpstream.requests[0].host, 'local.verify.example')
    } finally {
      await daemon.close()
      await mockUpstream.close()
      await new Promise((resolve) => httpServer.close(() => resolve()))
    }
  })

  it('survives browser Native Messaging stdin close when spawned detached', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cvr-daemon-test-'))
    const pidFile = path.join(tmpDir, 'daemon.json')
    const port = await getFreePort()
    const upstream = startMockSocks5Node()
    const upstreamPort = await upstream.start()

    const scriptPath = path.resolve(
      process.cwd(),
      'scripts/lib/browser-extension-daemon.mjs',
    )
    const nmProc = spawn(
      process.execPath,
      [
        scriptPath,
        '--native-messaging',
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--mode',
        'dual_listener',
        '--upstream-port',
        String(upstreamPort),
        '--pid-file',
        pidFile,
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    )

    let daemonPid = 0
    try {
      await new Promise((resolve, reject) => {
        let buf = Buffer.alloc(0)
        const timer = setTimeout(
          () => reject(new Error('Native messaging startup timeout')),
          5000,
        )
        nmProc.stdout.on('data', (chunk) => {
          buf = Buffer.concat([buf, chunk])
          if (buf.length >= 4) {
            const len = buf.readUInt32LE(0)
            if (buf.length >= 4 + len) {
              const payload = JSON.parse(buf.subarray(4, 4 + len).toString('utf8'))
              daemonPid = payload.daemonPid
              clearTimeout(timer)
              resolve()
            }
          }
        })
      })

      assert.ok(daemonPid > 0)
      await waitForPort(port)

      // Simulate browser closing stdin pipe
      nmProc.stdin.end()
      await new Promise((resolve) => nmProc.once('exit', resolve))

      // Daemon port must stay alive after Native Messaging host exits
      const raw = await fs.readFile(pidFile, 'utf8')
      const state = JSON.parse(raw)
      assert.equal(state.pid, daemonPid)
      assert.equal(state.port, port)

      const sock = net.connect({ host: '127.0.0.1', port })
      await new Promise((resolve, reject) => {
        sock.once('connect', () => {
          sock.end()
          resolve()
        })
        sock.once('error', reject)
      })
    } finally {
      if (daemonPid > 0) {
        try {
          process.kill(daemonPid, 'SIGTERM')
        } catch {
          // ignore if already exited
        }
      }
      await upstream.close()
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('passes real Mihomo v1.19.35 entry mode, dual_listener mode, and no-resolve DNS check when binary exists', async (t) => {
    const mihomoBin = '/tmp/mihomo-verify/mihomo'
    try {
      await fs.access(mihomoBin)
    } catch {
      t.skip('Real Mihomo binary not present at /tmp/mihomo-verify/mihomo')
      return
    }

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cvr-mihomo-e2e-'))
    const httpServer = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      res.end('mihomo-verified')
    })
    const targetPort = await getFreePort()
    await new Promise((resolve) => httpServer.listen(targetPort, '127.0.0.1', resolve))

    const tokyo = startMockSocks5Node()
    const tokyoPort = await tokyo.start()
    const dns = await startMockDnsServer()

    const processes = []
    const daemons = []
    try {
      // 1. Entry mode with real Mihomo + persistent daemon
      const entryDaemon = await startBrowserExtensionDaemon({
        host: '127.0.0.1',
        port: await getFreePort(),
        mode: 'entry',
      })
      daemons.push(entryDaemon)
      const entryMixedPort = await getFreePort()
      const entryDir = path.join(tmpDir, 'entry')
      await fs.mkdir(entryDir, { recursive: true })
      const ipRule = appendNoResolveToRule('IP-CIDR,1.2.3.4/32,Proxy')
      await fs.writeFile(
        path.join(entryDir, 'config.yaml'),
        [
          `mixed-port: ${entryMixedPort}`,
          'mode: rule',
          'dns:',
          '  enable: true',
          '  enhanced-mode: redir-host',
          '  nameserver:',
          `    - 127.0.0.1:${dns.port}`,
          'proxies:',
          '  - name: Browser-Extension',
          '    type: socks5',
          '    server: 127.0.0.1',
          `    port: ${entryDaemon.port}`,
          '  - name: Tokyo-01',
          '    type: socks5',
          '    server: 127.0.0.1',
          `    port: ${tokyoPort}`,
          '    dialer-proxy: Browser-Extension',
          'proxy-groups:',
          '  - name: Proxy',
          '    type: select',
          '    proxies: [Tokyo-01]',
          'rules:',
          `  - ${ipRule}`,
          '  - MATCH,Proxy',
          '',
        ].join('\n'),
      )

      const entryProc = spawn(mihomoBin, ['-d', entryDir], { stdio: 'ignore' })
      processes.push(entryProc)
      await waitForPort(entryMixedPort)

      const entryRes = await httpGetViaHttpProxy({
        proxyHost: '127.0.0.1',
        proxyPort: entryMixedPort,
        url: `http://leaked-check.invalid:${targetPort}/entry`,
      })
      assert.equal(entryRes.status, 200)
      assert.equal(entryRes.body, 'mihomo-verified')
      assert.equal(entryDaemon.stats.requests > 0, true)
      assert.equal(tokyo.requests.at(-1)?.atyp, 0x03)
      assert.equal(dns.queries.length, 0)

      // 2. Dual-listener mode with real Mihomo + persistent daemon
      const dualDaemonPort = await getFreePort()
      const dualUpstreamPort = await getFreePort()
      const dualDaemon = await startBrowserExtensionDaemon({
        host: '127.0.0.1',
        port: dualDaemonPort,
        mode: 'dual_listener',
        upstreamPort: dualUpstreamPort,
      })
      daemons.push(dualDaemon)

      const dualMixedPort = await getFreePort()
      const dualDir = path.join(tmpDir, 'dual')
      await fs.mkdir(dualDir, { recursive: true })
      await fs.writeFile(
        path.join(dualDir, 'config.yaml'),
        [
          `mixed-port: ${dualMixedPort}`,
          'listeners:',
          '  - name: ext-up-in',
          '    type: socks',
          '    listen: 127.0.0.1',
          `    port: ${dualUpstreamPort}`,
          '    udp: true',
          '    proxy: Tokyo-01',
          'mode: rule',
          'dns:',
          '  enable: true',
          '  enhanced-mode: redir-host',
          '  nameserver:',
          `    - 127.0.0.1:${dns.port}`,
          'proxies:',
          '  - name: Browser-Extension',
          '    type: socks5',
          '    server: 127.0.0.1',
          `    port: ${dualDaemon.port}`,
          '  - name: Tokyo-01',
          '    type: socks5',
          '    server: 127.0.0.1',
          `    port: ${tokyoPort}`,
          'proxy-groups:',
          '  - name: Proxy',
          '    type: select',
          '    proxies: [Browser-Extension]',
          'rules:',
          `  - ${ipRule}`,
          '  - MATCH,Proxy',
          '',
        ].join('\n'),
      )

      const dualProc = spawn(mihomoBin, ['-d', dualDir], { stdio: 'ignore' })
      processes.push(dualProc)
      await waitForPort(dualMixedPort)
      await waitForPort(dualUpstreamPort)

      const dualRes = await httpGetViaHttpProxy({
        proxyHost: '127.0.0.1',
        proxyPort: dualMixedPort,
        url: `http://dual-check.invalid:${targetPort}/dual`,
      })
      assert.equal(dualRes.status, 200)
      assert.equal(dualRes.body, 'mihomo-verified')
      assert.equal(dualDaemon.stats.requests > 0, true)
      assert.equal(tokyo.requests.at(-1)?.atyp, 0x03)
      assert.equal(tokyo.requests.at(-1)?.host, 'dual-check.invalid')
      assert.equal(dns.queries.length, 0)
    } finally {
      for (const proc of processes) {
        proc.kill('SIGTERM')
      }
      for (const daemon of daemons) {
        await daemon.close()
      }
      await dns.close()
      await tokyo.close()
      await new Promise((resolve) => httpServer.close(() => resolve()))
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })
})
