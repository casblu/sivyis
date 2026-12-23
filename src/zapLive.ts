/**
 * Zap events other views can see.
 *
 * BroadcastChannel and the storage event carry a zap to other tabs of this browser.
 * Public Nostr relays carry the same small event to other people's browsers.
 * The payload is only the artist id, a timestamp, and a nonce.
 */
import { isFreshZap, publishZap, subscribeNostrZaps } from './zapNostr.ts'

export type LiveZap = {
  artistId: string
  at: number
  nonce: string
}

const CHANNEL = 'cosmoly-zap-live'
const STORE = 'cosmoly-zap-live'
/** Nonces this tab just sent. A second BroadcastChannel on the same page hears them, and that must not replay the strike. */
const localNonces = new Map<string, number>()

function remember(map: Map<string, number>, nonce: string, now: number): boolean {
  for (const [key, at] of map) {
    if (now - at > 30_000) map.delete(key)
  }
  if (map.has(nonce)) return false
  map.set(nonce, now)
  return true
}

function parse(raw: unknown): LiveZap | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Partial<LiveZap>
  if (typeof v.artistId !== 'string' || !v.artistId) return null
  if (typeof v.at !== 'number' || typeof v.nonce !== 'string') return null
  return { artistId: v.artistId, at: v.at, nonce: v.nonce }
}

/** Tell other tabs, and other people's browsers, that this tab just zapped a star. */
export function announceLocalZap(artistId: string): void {
  const event: LiveZap = {
    artistId,
    at: Date.now(),
    nonce: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  }
  localNonces.set(event.nonce, event.at)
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
  publishZap(event)
}

/** Hear zaps from other tabs of this browser and from other people on the public relays. */
export function subscribeLiveZaps(onZap: (event: LiveZap) => void): () => void {
  const seen = new Map<string, number>()
  const deliver = (raw: unknown) => {
    const event = parse(raw)
    if (!event || localNonces.has(event.nonce)) return
    if (!isFreshZap(event.at)) return
    if (!remember(seen, event.nonce, Date.now())) return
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
  const stopNostr = subscribeNostrZaps((event) => deliver(event))
  return () => {
    channel?.close()
    window.removeEventListener('storage', onStorage)
    stopNostr()
  }
}
