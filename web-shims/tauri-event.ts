export type UnlistenFn = () => void

export interface Event<T> {
  event: string
  id: number
  payload: T
}

export type EventCallback<T> = (event: Event<T>) => void

type StoredListener = (event: Event<unknown>) => void

const listenersByEvent = new Map<string, Set<StoredListener>>()
let nextListenerId = 1

export async function listen<T>(
  event: string,
  handler: EventCallback<T>,
): Promise<UnlistenFn> {
  let set = listenersByEvent.get(event)
  if (!set) {
    set = new Set()
    listenersByEvent.set(event, set)
  }
  const wrapped: StoredListener = (ev) => {
    handler(ev as Event<T>)
  }
  set.add(wrapped)
  return () => {
    const current = listenersByEvent.get(event)
    if (!current) return
    current.delete(wrapped)
    if (current.size === 0) listenersByEvent.delete(event)
  }
}

export async function once<T>(
  event: string,
  handler: EventCallback<T>,
): Promise<UnlistenFn> {
  let unlisten: UnlistenFn | null = null
  unlisten = await listen<T>(event, (ev) => {
    unlisten?.()
    handler(ev)
  })
  return unlisten
}

export async function emit<T>(event: string, payload?: T): Promise<void> {
  const set = listenersByEvent.get(event)
  if (!set || set.size === 0) return
  const ev: Event<unknown> = {
    event,
    id: nextListenerId++,
    payload: payload ?? null,
  }
  for (const listener of [...set]) {
    try {
      listener(ev)
    } catch (error) {
      console.error(`[web-shim:event] listener failed for ${event}:`, error)
    }
  }
}

export async function emitTo<T>(
  _target: string,
  event: string,
  payload?: T,
): Promise<void> {
  return emit(event, payload)
}
