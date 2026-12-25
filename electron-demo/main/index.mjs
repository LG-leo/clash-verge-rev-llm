import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { app, BrowserWindow, ipcMain, session } from 'electron'

import {
  ELECTRON_IPC_CHANNELS,
  ELECTRON_SECURITY_BASELINE,
  isAllowedSenderOrigin,
} from '../shared/contract.mjs'
import { createIpcRouter, SidecarSupervisor } from './router.mjs'

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url))
const PRELOAD_PATH = path.join(CURRENT_DIR, '../preload/index.mjs')
const RENDERER_INDEX = path.join(CURRENT_DIR, '../renderer/index.html')

const CSP_HEADER =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' http://127.0.0.1:3000; img-src 'self' data:;"

const createMainWindow = (supervisor) => {
  const win = new BrowserWindow({
    width: 1120,
    height: 760,
    title: 'CVR Electron Architecture Verification Demo',
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: ELECTRON_SECURITY_BASELINE.contextIsolation,
      nodeIntegration: ELECTRON_SECURITY_BASELINE.nodeIntegration,
      sandbox: ELECTRON_SECURITY_BASELINE.sandbox,
      webSecurity: ELECTRON_SECURITY_BASELINE.webSecurity,
      allowRunningInsecureContent:
        ELECTRON_SECURITY_BASELINE.allowRunningInsecureContent,
    },
  })

  const emitEvent = (event, payload) => {
    if (!win.isDestroyed()) {
      win.webContents.send(ELECTRON_IPC_CHANNELS.event, { event, payload })
    }
  }

  const router = createIpcRouter(supervisor, emitEvent)
  ipcMain.handle(ELECTRON_IPC_CHANNELS.invoke, (evt, request) =>
    router.handleInvoke(evt.senderFrame?.url ?? evt.sender.getURL(), request),
  )

  const streamTimers = new Map()
  ipcMain.on(ELECTRON_IPC_CHANNELS.streamOpen, (evt, request) => {
    const senderUrl = evt.senderFrame?.url ?? evt.sender.getURL()
    if (!isAllowedSenderOrigin(senderUrl)) return
    const streamId = request?.streamId
    if (typeof streamId !== 'string' || !streamId) return
    let tick = 0
    const timer = setInterval(() => {
      if (win.isDestroyed()) {
        clearInterval(timer)
        streamTimers.delete(streamId)
        return
      }
      tick += 1
      evt.sender.send(ELECTRON_IPC_CHANNELS.streamData, {
        streamId,
        data: { tick, state: supervisor.state, ts: Date.now() },
      })
      if (tick >= 5) {
        clearInterval(timer)
        streamTimers.delete(streamId)
      }
    }, 500)
    streamTimers.set(streamId, timer)
  })

  ipcMain.on(ELECTRON_IPC_CHANNELS.streamClose, (_evt, request) => {
    const streamId = request?.streamId
    const timer = streamTimers.get(streamId)
    if (timer) {
      clearInterval(timer)
      streamTimers.delete(streamId)
    }
  })

  win.on('closed', () => {
    for (const timer of streamTimers.values()) clearInterval(timer)
    streamTimers.clear()
    ipcMain.removeHandler(ELECTRON_IPC_CHANNELS.invoke)
  })

  const targetUrl = process.env.CVR_DEMO_URL
  if (targetUrl && isAllowedSenderOrigin(targetUrl)) {
    void win.loadURL(targetUrl)
  } else {
    void win.loadFile(RENDERER_INDEX)
  }
  return win
}

const isDirectElectronBoot =
  Boolean(process.versions?.electron) && Boolean(app?.requestSingleInstanceLock)

if (isDirectElectronBoot) {
  const locked = app.requestSingleInstanceLock()
  if (!locked) {
    app.quit()
  } else {
    const supervisor = new SidecarSupervisor()
    app.whenReady().then(() => {
      session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [CSP_HEADER],
          },
        })
      })
      supervisor.start()
      createMainWindow(supervisor)
    })

    app.on('before-quit', () => {
      supervisor.stop()
    })

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') app.quit()
    })
  }
}

export { createMainWindow, SidecarSupervisor }
