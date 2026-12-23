/**
 * Zap events that other views of this same browser can see.
 *
 * Cosmoly has no shared server. Wallet zaps live in this browser's localStorage.
 * BroadcastChannel plus the storage event carries a zap to other tabs of this
 * origin. It does not reach another person's phone or computer.
 */
export type LiveZap = {
  artistId: string
  at: number
  nonce: string
}

const CHANNEL = 'cosmoly-zap-live'
const STORE = 'cosmoly-zap-live'
/** Nonces this tab just sent. A second BroadcastChannel on the same page hears them, and that must not replay the strike. */
const localNonces = new Set<string>()

function parse(raw: unknown): LiveZap | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Partial<LiveZap>
  if (typeof v.artistId !== 'string' || !v.artistId) return null
  if (typeof v.at !== 'number' || typeof v.nonce !== 'string') return null
  return { artistId: v.artistId, at: v.at, nonce: v.nonce }
}

/** Tell other tabs in this browser that this tab just zapped a star. */
export function announceLocalZap(artistId: string): void {
  const event: LiveZap = {
    artistId,
    at: Date.now(),
    nonce: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  }
  localNonces.add(event.nonce)
  if (localNonces.size > 40) localNonces.clear()
  try {
    const ch = new BroadcastChannel(CHANNEL)
    ch.postMessage(event)
    ch.close()
  } catch {
    /* BroadcastChannel unavailable */
  }
  try {
    localStorage.setItem(STORE, JSON.stringify(event))
  } catch {
    /* private mode */
  }
}

/** Hear zaps announced by other tabs of this browser. The sending tab does not hear itself. */
export function subscribeLiveZaps(onZap: (event: LiveZap) => void): () => void {
  const seen = new Set<string>()
  const deliver = (raw: unknown) => {
    const event = parse(raw)
    if (!event || seen.has(event.nonce) || localNonces.has(event.nonce)) return
    seen.add(event.nonce)
    if (seen.size > 40) seen.clear()
    onZap(event)
  }
  let channel: BroadcastChannel | null = null
  try {
    channel = new BroadcastChannel(CHANNEL)
    channel.onmessage = (msg) => deliver(msg.data)
  } catch {
    channel = null
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORE || !e.newValue) return
    try {
      deliver(JSON.parse(e.newValue))
    } catch {
      /* ignore malformed */
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    channel?.close()
    window.removeEventListener('storage', onStorage)
  }
}
