export enum Theme {
  Light = 'light',
  Dark = 'dark',
}

type Unlisten = () => void

const systemPrefersDark = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches

let isDecoratedState = true
let isMaximizedState = false

const browserWindow = {
  label: 'main',
  isVisible: async () =>
    typeof document === 'undefined' || document.visibilityState === 'visible',
  isMinimized: async () => false,
  isMaximized: async () => isMaximizedState,
  isDecorated: async () => isDecoratedState,
  setDecorations: async (decorated: boolean) => {
    isDecoratedState = decorated
  },
  setMinimizable: async () => {},
  minimize: async () => {},
  maximize: async () => {
    isMaximizedState = true
  },
  unmaximize: async () => {
    isMaximizedState = false
  },
  toggleMaximize: async () => {
    isMaximizedState = !isMaximizedState
  },
  close: async () => {},
  theme: async (): Promise<Theme> =>
    systemPrefersDark() ? Theme.Dark : Theme.Light,
  setTheme: async (_theme: Theme | null) => {},
  setBackgroundColor: async (_color: string) => {},
  onResized: async (
    handler: (event: { payload: { width: number; height: number } }) => void,
  ): Promise<Unlisten> => {
    const listener = () => {
      handler({
        payload: { width: window.innerWidth, height: window.innerHeight },
      })
    }
    window.addEventListener('resize', listener)
    return () => window.removeEventListener('resize', listener)
  },
  onFocusChanged: async (
    handler: (event: { payload: boolean }) => void,
  ): Promise<Unlisten> => {
    const onFocus = () => handler({ payload: true })
    const onBlur = () => handler({ payload: false })
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
    }
  },
  onCloseRequested: async (): Promise<Unlisten> => () => {},
  onThemeChanged: async (
    handler: (event: { payload: 'light' | 'dark' }) => void,
  ): Promise<Unlisten> => {
    if (typeof window.matchMedia !== 'function') return () => {}
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (e: MediaQueryListEvent) => {
      handler({ payload: e.matches ? 'dark' : 'light' })
    }
    mq.addEventListener('change', listener)
    return () => mq.removeEventListener('change', listener)
  },
  onDragDropEvent: async (): Promise<Unlisten> => () => {},
}

export function getCurrentWindow() {
  return browserWindow
}

export type Window = typeof browserWindow
