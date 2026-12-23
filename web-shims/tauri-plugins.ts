export async function readText(): Promise<string> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
    return navigator.clipboard.readText().catch(() => '')
  }
  return ''
}

export async function writeText(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text).catch(() => {})
  }
}

export async function open(): Promise<string | string[] | null> {
  return null
}

export async function save(): Promise<string | null> {
  return null
}

export async function exists(): Promise<boolean> {
  return false
}

export async function readTextFile(): Promise<string> {
  return ''
}

export const fetch: typeof globalThis.fetch = (input, init) => {
  const browserInit: RequestInit = {}
  if (init) {
    browserInit.method = init.method
    browserInit.headers = init.headers
    browserInit.body = init.body
    browserInit.signal = init.signal
  }
  return globalThis.fetch(input, browserInit)
}

export async function openUrl(url: string): Promise<void> {
  if (typeof window !== 'undefined') {
    const link = document.createElement('a')
    link.href = url
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.click()
  }
}

export type Update = {
  available: boolean
  version: string
  currentVersion: string
  date?: string
  body?: string
  downloadAndInstall: () => Promise<void>
  close: () => Promise<void>
}

export async function check(): Promise<Update | null> {
  return null
}
