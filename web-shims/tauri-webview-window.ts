import { getCurrentWindow, type Window as BrowserWindow } from './tauri-window'

export type WebviewWindow = BrowserWindow

export function getCurrentWebviewWindow(): WebviewWindow {
  return getCurrentWindow()
}
