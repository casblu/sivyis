/**
 * Payment zap overlay.
 *
 * Established look: lightning streaks rush in past the view, the artist's star
 * sits in a glowing ring, then bolts burst outward with a short flash.
 * Paths are built once. Each frame only advances eased progress from elapsed
 * time, so bolts travel instead of popping on and off.
 */
type Pt = [number, number]

interface Streak {
  pts: Pt[]
  branches: Pt[][]
  delay: number
  travel: number
  fade: number
  w: number
  outward: boolean
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

/** Total zap length incl. the eased fade-out (ms). Profile fade-in is timed against this. */
export const ZAP_HOLD_MS = 1100
export const ZAP_FADE_MS = 800

let activeStop: (() => void) | null = null

function mulberry32(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function jag(a: Pt, b: Pt, depth: number, disp: number, rnd: () => number, out: Pt[]): void {
  if (depth === 0) {
    out.push(b)
    return
  }
  const m: Pt = [
    (a[0] + b[0]) / 2 + (rnd() - 0.5) * disp,
    (a[1] + b[1]) / 2 + (rnd() - 0.5) * disp,
  ]
  jag(a, m, depth - 1, disp / 2, rnd, out)
  jag(m, b, depth - 1, disp / 2, rnd, out)
}

function makeStreak(
  W: number,
  H: number,
  cx: number,
  cy: number,
  R: number,
  rnd: () => number,
  outward: boolean,
  delay: number,
): Streak {
  const side = Math.floor(rnd() * 4)
  const t = rnd()
  const edge: Pt = side === 0 ? [t * W, -10] : side === 1 ? [W + 10, t * H] : side === 2 ? [t * W, H + 10] : [-10, t * H]
  const ang = Math.atan2(edge[1] - cy, edge[0] - cx) + (rnd() - 0.5) * 0.45
  const rim: Pt = [cx + Math.cos(ang) * R * (0.92 + rnd() * 0.16), cy + Math.sin(ang) * R * (0.92 + rnd() * 0.16)]
  const a = outward ? rim : edge
  const b = outward ? edge : rim
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const pts: Pt[] = [a]
  jag(a, b, 5, len * 0.22, rnd, pts)
  const branches: Pt[][] = []
  const nb = 1 + Math.floor(rnd() * 2)
  for (let i = 0; i < nb; i++) {
    const s = pts[Math.min(pts.length - 2, 3 + Math.floor(rnd() * Math.max(1, pts.length - 6)))]
    const ba = ang + (outward ? 0 : Math.PI) + (rnd() - 0.5) * 1.2
    const bl = len * (0.1 + rnd() * 0.16)
    const e: Pt = [s[0] + Math.cos(ba) * bl, s[1] + Math.sin(ba) * bl]
    const bp: Pt[] = [s]
    jag(s, e, 3, bl * 0.3, rnd, bp)
    branches.push(bp)
  }
  return {
    pts,
    branches,
    delay,
    travel: outward ? 180 : 240,
    fade: outward ? 280 : 200,
    w: 1.4 + rnd() * 1.4,
    outward,
  }
}

function tracePartial(ctx: CanvasRenderingContext2D, pts: Pt[], t: number): boolean {
  if (pts.length < 2 || t <= 0) return false
  const last = (pts.length - 1) * Math.min(1, t)
  const iEnd = Math.floor(last)
  const frac = last - iEnd
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i <= iEnd; i++) ctx.lineTo(pts[i][0], pts[i][1])
  if (iEnd < pts.length - 1 && frac > 0) {
    const a = pts[iEnd]
    const b = pts[iEnd + 1]
    ctx.lineTo(a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac)
  }
  return true
}

function strokePartial(ctx: CanvasRenderingContext2D, pts: Pt[], t: number): void {
  if (!tracePartial(ctx, pts, t)) return
  ctx.stroke()
}

export function playScreenZap(opts: { color?: number; name?: string; star?: boolean } = {}): void {
  activeStop?.()
  activeStop = null

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const HOLD = reduced ? 900 : ZAP_HOLD_MS
  const DUR = HOLD + ZAP_FADE_MS
  const col = opts.color ?? 0x9fd8ff
  // Keep the established baby-blue bolt, pulled toward white so a hot artist color cannot flash red.
  let r = (col >> 16) & 255
  let g = (col >> 8) & 255
  let b = col & 255
  if (r > 180 && g < 120 && b < 120) {
    r = 170
    g = 210
    b = 255
  }
  const rgb = `${Math.round(r * 0.45 + 160)},${Math.round(g * 0.45 + 200)},${Math.round(b * 0.35 + 255)}`

  const cv = document.createElement('canvas')
  cv.className = 'screen-zap'
  cv.setAttribute('aria-hidden', 'true')
  const ctx = cv.getContext('2d', { alpha: true })
  if (!ctx) {
    cv.remove()
    return
  }

  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const W = window.innerWidth
  const H = window.innerHeight
  const phone = coarse || Math.min(W, H) < 700
  // Cap phone backing store at 1.5x. A 3x canvas is what dropped frames on a slower CPU.
  const dpr = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2)
  cv.width = Math.round(W * dpr)
  cv.height = Math.round(H * dpr)
  // Pin the CSS size. An unconstrained canvas uses its backing-store pixels as
  // layout size, which widens a phone viewport mid-zap and makes the bolts jump.
  cv.style.width = `${W}px`
  cv.style.height = `${H}px`
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const cx = W / 2
  const cy = H / 2
  const R = Math.min(W, H) * 0.28
  const rnd = mulberry32(0x2a11)
  const inboundN = reduced ? 0 : phone ? 5 : 7
  const outboundN = reduced ? 0 : phone ? 4 : 5
  const streaks: Streak[] = []
  for (let i = 0; i < inboundN; i++) {
    streaks.push(makeStreak(W, H, cx, cy, R, rnd, false, i * 28))
  }
  for (let i = 0; i < outboundN; i++) {
    streaks.push(makeStreak(W, H, cx, cy, R, rnd, true, 260 + i * 36))
  }

  // Full-screen sprite blits were the dropped frames: each vignette, ring, and
  // flash drawImage cost about 10ms on a software rasterizer. The veil is CSS,
  // and the ring and flash are drawn as paths.
  const root = document.createElement('div')
  root.className = 'screen-zap-root'
  root.setAttribute('aria-hidden', 'true')
  // Opaque base so the galaxy can pause under the overlay without the page showing through.
  root.style.background = `radial-gradient(circle at 50% 50%, rgba(4, 8, 24, 0.55) 0%, rgba(4, 8, 24, 0.55) ${Math.round(R * 0.45)}px, rgba(0, 0, 10, 0.92) 72%), #02010a`
  root.appendChild(cv)
  document.body.appendChild(root)

  // Start the clock on the first painted frame. A late first frame should not
  // skip the streaks that rush in at the start.
  let t0 = 0
  let fading = false
  let dead = false
  let raf = 0
  const stop = () => {
    dead = true
    cancelAnimationFrame(raf)
    root.remove()
    if (activeStop === stop) activeStop = null
  }
  activeStop = stop

  const frame = (now: number) => {
    if (dead) return
    if (!t0) t0 = now
    const el = now - t0
    if (el > DUR + 40) {
      stop()
      return
    }
    if (!fading && el >= HOLD) {
      fading = true
      root.style.transition = `opacity ${ZAP_FADE_MS}ms cubic-bezier(0.33, 1, 0.68, 1)`
      root.style.opacity = '0'
    }

    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, W, H)

    const grow = easeOutCubic(el / 260)
    // Slow breath, about 1.1 Hz, so the ring glows without strobing.
    const pulse = 0.86 + 0.14 * Math.sin(el / 140) * (reduced ? 0.25 : 1)
    const sc = 0.88 + 0.12 * grow
    const ringR = R * sc
    // The galaxy pauses under this overlay so the bolts can paint every refresh.
    // The star still shakes here, on the same damped wave the scene used.
    if (opts.star !== false) {
      const shakeK = Math.max(0, 1 - el / 600)
      const amp = reduced ? 0 : Math.min(W, H) * 0.018 * shakeK * shakeK
      const wob = (el / 1000) * 36
      const sx = cx + Math.sin(wob) * amp
      const sy = cy + Math.cos(wob * 0.8) * amp * 0.65
      const core = Math.max(10, R * 0.16)
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, core * 2.4)
      glow.addColorStop(0, 'rgba(255,255,255,0.95)')
      glow.addColorStop(0.28, `rgba(${rgb},0.75)`)
      glow.addColorStop(1, 'rgba(140, 190, 255, 0)')
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = grow
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(sx, sy, core * 2.4, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = pulse * grow
    ctx.strokeStyle = `rgba(${rgb},0.28)`
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.88)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2)
    ctx.stroke()
    if (opts.name) {
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = pulse * grow
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      ctx.font = `600 ${Math.round(Math.max(16, R * 0.16))}px "Exo 2", sans-serif`
      ctx.lineWidth = 4
      ctx.strokeStyle = 'rgba(4, 8, 20, 0.65)'
      ctx.strokeText(opts.name, cx, cy)
      ctx.fillStyle = 'rgba(255,255,255,0.94)'
      ctx.fillText(opts.name, cx, cy)
      ctx.font = `500 ${Math.round(Math.max(11, R * 0.07))}px "Exo 2", sans-serif`
      ctx.fillStyle = `rgba(${rgb},0.92)`
      ctx.fillText('ENERGY SENT', cx, cy + R * 0.18)
      ctx.globalCompositeOperation = 'lighter'
    }

    for (const s of streaks) {
      const local = el - s.delay
      if (local <= 0) continue
      const travel = easeOutCubic(local / s.travel)
      const fade = local < s.travel ? 1 : 1 - smooth((local - s.travel) / s.fade)
      if (fade <= 0.01) continue
      ctx.globalAlpha = fade
      if (tracePartial(ctx, s.pts, travel)) {
        // Two strokes, traced once. A third wide pass pushed the busy part of
        // the zap past the frame budget on a slow rasterizer.
        ctx.strokeStyle = 'rgba(150, 200, 255, 0.42)'
        ctx.lineWidth = s.w * (phone ? 4.2 : 5.4)
        ctx.stroke()
        ctx.strokeStyle = 'rgba(245, 250, 255, 1)'
        ctx.lineWidth = s.w
        ctx.stroke()
      }
      if (travel > 0.55) {
        ctx.globalAlpha = fade * 0.7
        ctx.lineWidth = s.w * 0.7
        ctx.strokeStyle = 'rgba(220, 236, 255, 0.9)'
        for (const br of s.branches) strokePartial(ctx, br, (travel - 0.55) / 0.45)
      }
    }

    // One eased flash as the outward bolts leave the ring. Not a full-screen strobe.
    const flashT = el - 250
    if (!reduced && flashT > 0 && flashT < 420) {
      const up = flashT < 90 ? smooth(flashT / 90) : 1 - smooth((flashT - 90) / 330)
      ctx.globalAlpha = up * 0.55
      const flashR = Math.min(W, H) * (0.36 + 0.1 * easeOutCubic(flashT / 420))
      const flashGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, flashR)
      flashGrad.addColorStop(0, 'rgba(230, 242, 255, 0.85)')
      flashGrad.addColorStop(0.35, `rgba(${rgb}, 0.28)`)
      flashGrad.addColorStop(1, 'rgba(180, 210, 255, 0)')
      ctx.fillStyle = flashGrad
      ctx.beginPath()
      ctx.arc(cx, cy, flashR, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.globalAlpha = 1
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
}
