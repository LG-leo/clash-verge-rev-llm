import { contextBridge, ipcRenderer } from 'electron'

import {
  ELECTRON_BRIDGE_GLOBAL,
  ELECTRON_IPC_CHANNELS,
  ELECTRON_SECURITY_BASELINE,
  isAllowedCommand,
  isAllowedEvent,
} from '../shared/contract.mjs'

let nextStreamId = 1

const bridge = {
  runtime: 'electron-demo',
  security: ELECTRON_SECURITY_BASELINE,
  async invoke(command, payload = {}) {
    if (!isAllowedCommand(command)) {
      return {
        ok: false,
        error: {
          code: 'COMMAND_NOT_ALLOWED',
          message: `Blocked unallowlisted IPC command: ${String(command)}`,
        },
      }
    }
    return ipcRenderer.invoke(ELECTRON_IPC_CHANNELS.invoke, {
      command,
      payload,
    })
  },
  subscribe(event, listener) {
    if (!isAllowedEvent(event) || typeof listener !== 'function') {
      return () => {}
    }
    const wrapped = (_evt, message) => {
      if (message?.event === event) {
        listener(message.payload)
      }
    }
    ipcRenderer.on(ELECTRON_IPC_CHANNELS.event, wrapped)
    return () => {
      ipcRenderer.removeListener(ELECTRON_IPC_CHANNELS.event, wrapped)
    }
  },
  openStream(channel, payload, onData) {
    const streamId = `stream-${nextStreamId++}`
    const handleData = (_evt, message) => {
      if (message?.streamId === streamId) {
        onData(message.data)
      }
    }
    ipcRenderer.on(ELECTRON_IPC_CHANNELS.streamData, handleData)
    ipcRenderer.send(ELECTRON_IPC_CHANNELS.streamOpen, {
      streamId,
      channel,
      payload,
    })
    return () => {
      ipcRenderer.removeListener(ELECTRON_IPC_CHANNELS.streamData, handleData)
      ipcRenderer.send(ELECTRON_IPC_CHANNELS.streamClose, { streamId })
    }
  },
}

contextBridge.exposeInMainWorld(ELECTRON_BRIDGE_GLOBAL, Object.freeze(bridge))
