/**
 * Cross-device live zaps over the public Nostr relays already named in Cosmoly's catalog.
 *
 * A completed payment publishes a small ephemeral event: artist id, timestamp, nonce.
 * No wallet secret, invoice, amount, or personal identity is included. The signing key
 * is generated for this page session and is never stored.
 */
import { SimplePool, finalizeEvent, generateSecretKey, getPublicKey } from 'nostr-tools'
import type { Event } from 'nostr-tools'
import type { LiveZap } from './zapLive.ts'

/** Relays already referenced by artist zap splits and profiles in the shipped catalog. */
export const ZAP_RELAYS = [
  'wss://relay.damus.io',
  'wss://relay.primal.net',
  'wss://nostrelay.circum.space',
  'wss://fanfares.nostr1.com',
]

/** Ephemeral kind: relays are not asked to keep these as history. */
export const ZAP_KIND = 24101
const ZAP_TAG = 'cosmoly-zap'
/** Older than this is not a live zap. Covers relay delay without replaying a previous session. */
export const ZAP_MAX_AGE_MS = 12_000

const ARTIST_ID = /^[a-z0-9][a-z0-9-]{0,79}$/

let secretKey: Uint8Array | null = null
let publicKey = ''
let pool: SimplePool | null = null

function keys(): { secretKey: Uint8Array; publicKey: string } {
  if (!secretKey) {
    secretKey = generateSecretKey()
    publicKey = getPublicKey(secretKey)
  }
  return { secretKey, publicKey }
}

function getPool(): SimplePool {
  // Default connect wait is 3s, and a first failure is not retried by the pool.
  // Live zaps need the subscription to come back if a relay is slow to open.
  if (!pool) {
    pool = new SimplePool({ enableReconnect: true })
    pool.maxWaitForConnection = 8_000
  }
  return pool
}

function parseContent(raw: string): LiveZap | null {
  try {
    const v = JSON.parse(raw) as Partial<LiveZap>
    if (typeof v.artistId !== 'string' || !ARTIST_ID.test(v.artistId)) return null
    if (typeof v.at !== 'number' || !Number.isFinite(v.at)) return null
    if (typeof v.nonce !== 'string' || v.nonce.length < 4 || v.nonce.length > 80) return null
    return { artistId: v.artistId, at: v.at, nonce: v.nonce }
  } catch {
    return null
  }
}

export function isFreshZap(at: number, now = Date.now()): boolean {
  const age = now - at
  return age >= -5_000 && age <= ZAP_MAX_AGE_MS
}

/** Publish a completed zap. Failures stay local; the payment animation does not wait on the relay. */
export function publishZap(event: LiveZap): void {
  const { secretKey: sk } = keys()
  const signed = finalizeEvent(
    {
      kind: ZAP_KIND,
      created_at: Math.floor(event.at / 1000),
      tags: [
        ['t', ZAP_TAG],
        ['artist', event.artistId],
      ],
      content: JSON.stringify({ artistId: event.artistId, at: event.at, nonce: event.nonce }),
    },
    sk,
  )
  try {
    for (const pending of getPool().publish(ZAP_RELAYS, signed)) {
      void pending.catch(() => {
        /* relay refused or timed out */
      })
    }
  } catch {
    /* offline */
  }
}

/** Hear fresh zaps from other sessions. This session's own events are ignored. */
export function subscribeNostrZaps(onZap: (event: LiveZap, id: string) => void): () => void {
  const { publicKey: mine } = keys()
  let stopped = false
  let sub: { close: () => void } | null = null
  let retryTimer = 0

  const listen = () => {
    if (stopped) return
    const since = Math.floor((Date.now() - ZAP_MAX_AGE_MS) / 1000)
    try {
      sub = getPool().subscribeMany(
        ZAP_RELAYS,
        { kinds: [ZAP_KIND], '#t': [ZAP_TAG], since },
        {
          onevent(event: Event) {
            if (event.pubkey === mine) return
            if (event.kind !== ZAP_KIND) return
            const parsed = parseContent(event.content)
            if (!parsed || !isFreshZap(parsed.at)) return
            onZap(parsed, event.id)
          },
          onclose() {
            // subscribeMany closes only after every relay has dropped.
            if (stopped || retryTimer) return
            retryTimer = window.setTimeout(() => {
              retryTimer = 0
              listen()
            }, 1200)
          },
        },
      )
    } catch {
      sub = null
      if (!stopped && !retryTimer) {
        retryTimer = window.setTimeout(() => {
          retryTimer = 0
          listen()
        }, 1200)
      }
    }
  }

  listen()
  return () => {
    stopped = true
    if (retryTimer) window.clearTimeout(retryTimer)
    sub?.close()
  }
}
