/**
 * Payment-screen energy zap.
 *
 * The reference reel is a high-definition energy portal: a bright core, a
 * smoothly rotating particle vortex, expanding rings, and radial filaments
 * whose brightness breathes instead of popping. This draws that motion on one
 * canvas with requestAnimationFrame. Positions come from elapsed time (no
 * per-frame random, no allocations), glow is pre-rendered sprites, and the
 * fade-out is a single compositor opacity transition.
 *
 * Palette: black void, white core, champagne gold from the reference, plus the
 * app's baby blue, lavender, and light green. Hot red is not used.
 */
type Pt = [number, number]

const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}
const smoothRange = (a: number, b: number, t: number) => smooth((t - a) / (b - a))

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

function disc(size: number, stops: readonly [number, string][]): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const h = size / 2
  const grd = g.createRadialGradient(h, h, 0, h, h, h)
  for (const [at, color] of stops) grd.addColorStop(at, color)
  g.fillStyle = grd
  g.fillRect(0, 0, size, size)
  return c
}

/** Fold a hot red artist color into pale champagne so the field never strobes red. */
function coreTint(color: number): [number, number, number] {
  let r = (color >> 16) & 255
  let g = (color >> 8) & 255
  let b = color & 255
  if (r > 170 && g < 130 && b < 130) {
    r = 255
    g = 214
    b = 170
  }
  return [
    Math.round(r * 0.22 + 255 * 0.78),
    Math.round(g * 0.22 + 228 * 0.78),
    Math.round(b * 0.22 + 196 * 0.78),
  ]
}

export function playScreenZap(opts: { color?: number; name?: string } = {}): void {
  activeStop?.()
  activeStop = null

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const HOLD = reduced ? 900 : ZAP_HOLD_MS
  const DUR = HOLD + ZAP_FADE_MS
  const [tr, tg, tb] = coreTint(opts.color ?? 0xf3e6c4)
  const tint = `${tr},${tg},${tb}`

  const cv = document.createElement('canvas')
  cv.className = 'screen-zap'
  cv.setAttribute('aria-hidden', 'true')
  document.body.appendChild(cv)
  const ctx = cv.getContext('2d', { alpha: true })
  if (!ctx) {
    cv.remove()
    return
  }

  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const W = window.innerWidth
  const H = window.innerHeight
  const light = coarse || Math.min(W, H) < 700
  // Crisp on desktop retina; capped on phones so the overlay stays light.
  const dpr = Math.min(window.devicePixelRatio || 1, light ? 1.5 : 2)
  cv.width = Math.round(W * dpr)
  cv.height = Math.round(H * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const cx = W / 2
  const cy = H / 2
  const R = Math.min(W, H) * 0.26
  const rnd = mulberry32(0x51e7)

  const white = disc(128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,250,240,0.7)'], [1, 'rgba(255,255,255,0)']])
  const gold = disc(128, [[0, `rgba(${tint},1)`], [0.4, `rgba(${tint},0.35)`], [1, `rgba(${tint},0)`]])
  const blue = disc(96, [[0, 'rgba(190,236,255,0.95)'], [0.45, 'rgba(122,240,255,0.28)'], [1, 'rgba(122,240,255,0)']])
  const lilac = disc(96, [[0, 'rgba(232,224,255,0.95)'], [0.45, 'rgba(198,186,255,0.3)'], [1, 'rgba(198,186,255,0)']])
  const mint = disc(96, [[0, 'rgba(226,255,236,0.9)'], [0.5, 'rgba(176,236,198,0.22)'], [1, 'rgba(176,236,198,0)']])
  const sprites = [white, gold, blue, lilac, mint]

  const vortexN = reduced ? 48 : light ? 90 : 220
  const vAng = new Float32Array(vortexN)
  const vSpeed = new Float32Array(vortexN)
  const vRad = new Float32Array(vortexN)
  const vSize = new Float32Array(vortexN)
  const vKind = new Uint8Array(vortexN)
  const reach = Math.hypot(W, H) * 0.48
  for (let i = 0; i < vortexN; i++) {
    const arm = i % 3
    const along = (i % Math.ceil(vortexN / 3)) / (vortexN / 3)
    vAng[i] = arm * ((Math.PI * 2) / 3) + along * 5.2 + rnd() * 0.15
    vRad[i] = R * 0.18 + Math.pow(along, 0.72) * reach
    // Inner dust orbits faster, so the field shears like the reference spiral.
    vSpeed[i] = (reduced ? 0.08 : 0.28) + (1 - along) * (reduced ? 0.12 : 0.95)
    vSize[i] = (light ? 10 : 14) + rnd() * (light ? 16 : 28) * (0.45 + along)
    vKind[i] = rnd() < 0.42 ? 1 : rnd() < 0.62 ? 2 : rnd() < 0.78 ? 3 : rnd() < 0.9 ? 4 : 0
  }

  const streakN = reduced ? 0 : light ? 12 : 22
  const sAng = new Float32Array(streakN)
  const sDelay = new Float32Array(streakN)
  const sLen = new Float32Array(streakN)
  const sKind = new Uint8Array(streakN)
  for (let i = 0; i < streakN; i++) {
    sAng[i] = (i / streakN) * Math.PI * 2 + rnd() * 0.08
    sDelay[i] = rnd() * 0.22
    sLen[i] = reach * (0.35 + rnd() * 0.75)
    sKind[i] = i % 5 === 0 ? 2 : i % 7 === 0 ? 3 : 1
  }

  const hairN = reduced ? 20 : light ? 40 : 72
  const hAng = new Float32Array(hairN)
  const hLen = new Float32Array(hairN)
  for (let i = 0; i < hairN; i++) {
    hAng[i] = (i / hairN) * Math.PI * 2 + rnd() * 0.02
    hLen[i] = R * (0.55 + rnd() * 1.35)
  }

  type Bolt = { pts: Pt[]; life: number; hue: number }
  const boltN = reduced ? 0 : light ? 4 : 8
  const bolts: Bolt[] = []
  for (let i = 0; i < boltN; i++) {
    const ang = (i / boltN) * Math.PI * 2 + rnd() * 0.2
    const inner = R * (0.72 + rnd() * 0.2)
    const outer = inner + R * (0.9 + rnd() * 1.3)
    const a: Pt = [cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer]
    const b: Pt = [cx + Math.cos(ang + (rnd() - 0.5) * 0.35) * inner, cy + Math.sin(ang + (rnd() - 0.5) * 0.35) * inner]
    const pts: Pt[] = [a]
    jag(a, b, light ? 4 : 5, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.16, rnd, pts)
    bolts.push({ pts, life: 0.15 + (i / boltN) * 0.35, hue: i % 3 })
  }

  const [vig] = (() => {
    const c = document.createElement('canvas')
    c.width = Math.max(2, Math.round(W * dpr))
    c.height = Math.max(2, Math.round(H * dpr))
    const g = c.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const grd = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, Math.max(W, H) * 0.72)
    grd.addColorStop(0, 'rgba(5,1,13,0)')
    grd.addColorStop(0.55, 'rgba(5,1,13,0.18)')
    grd.addColorStop(1, 'rgba(5,1,13,0.62)')
    g.fillStyle = grd
    g.fillRect(0, 0, W, H)
    return [c] as const
  })()

  const label = document.createElement('canvas')
  label.width = Math.round(R * 2 * dpr)
  label.height = Math.round(R * 0.7 * dpr)
  const lg = label.getContext('2d')!
  lg.setTransform(dpr, 0, 0, dpr, 0, 0)
  lg.textAlign = 'center'
  lg.textBaseline = 'middle'
  lg.lineJoin = 'round'
  const nameSize = Math.round(Math.max(18, R * 0.16))
  const nameY = R * 0.22
  lg.font = `600 ${nameSize}px "Exo 2", sans-serif`
  lg.strokeStyle = 'rgba(6,4,16,0.72)'
  lg.lineWidth = 5
  if (opts.name) {
    lg.strokeText(opts.name, R, nameY)
    lg.fillStyle = 'rgba(255,252,248,0.96)'
    lg.fillText(opts.name, R, nameY)
  }
  const subY = nameY + nameSize * 0.85
  lg.font = `500 ${Math.round(Math.max(11, R * 0.07))}px "Exo 2", sans-serif`
  lg.lineWidth = 4
  lg.strokeText('ENERGY SENT', R, subY)
  lg.fillStyle = `rgba(${tint},0.95)`
  lg.fillText('ENERGY SENT', R, subY)

  const sparks = light ? 3 : 5
  const ringStyles: readonly [number, string, number][] = [
    [R * 0.98, `rgba(${tint},0.55)`, 3],
    [R * 1.18, 'rgba(190,230,255,0.38)', 2],
    [R * 1.42, 'rgba(210,200,255,0.28)', 1.5],
    [R * 1.7, 'rgba(198,236,210,0.22)', 1.25],
  ]
  const hairColors: readonly [number, string, number, number][] = [
    [light ? 4 : 6, `rgba(${tint},0.16)`, 0.7, 0.7],
    [1.4, 'rgba(214,228,255,0.28)', 0.45, 0.42],
  ]
  const t0 = performance.now()
  const profile = new URLSearchParams(location.search).has('debug')
  const drawMs: number[] = []
  let fading = false
  let dead = false
  let raf = 0

  const stop = () => {
    dead = true
    cancelAnimationFrame(raf)
    cv.remove()
    if (activeStop === stop) activeStop = null
  }
  activeStop = stop

  const frame = (now: number) => {
    if (dead) return
    const el = now - t0
    if (el > DUR + 40) {
      stop()
      return
    }
    if (!fading && el >= HOLD) {
      fading = true
      cv.style.transition = `opacity ${ZAP_FADE_MS}ms cubic-bezier(0.33, 1, 0.68, 1)`
      cv.style.opacity = '0'
    }
    const drawAt = profile ? performance.now() : 0
    const u = Math.min(1, el / HOLD)
    const t = el / 1000
    const intro = smoothRange(0, 0.14, u)
    const streakEnv = reduced ? 0 : intro * (1 - smoothRange(0.28, 0.62, u))
    const hairEnv = smoothRange(0.2, 0.48, u) * (0.82 + 0.18 * Math.sin(t * 2.2))

    ctx.clearRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = intro
    ctx.drawImage(vig, 0, 0, W, H)

    ctx.globalCompositeOperation = 'lighter'

    // Radial rush, like the opening of the reference. Length grows on a fixed clock.
    if (streakEnv > 0.02) {
      for (let i = 0; i < streakN; i++) {
        const local = smoothRange(sDelay[i], sDelay[i] + 0.45, u)
        if (local <= 0) continue
        const ang = sAng[i]
        const len = sLen[i] * 0.62 * easeOutCubic(local)
        const thick = (light ? 16 : 22) * (0.7 + 0.3 * (1 - local))
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(ang)
        ctx.globalAlpha = streakEnv * (1 - local * 0.35) * 0.85
        ctx.drawImage(sprites[sKind[i]], len * 0.15, -thick / 2, len, thick)
        ctx.restore()
      }
    }

    // Spiral galaxy. Angle is elapsed × speed, so a dropped frame doesn't jump twice.
    ctx.globalAlpha = 1
    for (let i = 0; i < vortexN; i++) {
      const ang = vAng[i] + t * vSpeed[i]
      const breathe = 1 + 0.035 * Math.sin(t * 0.9 + vAng[i])
      const rad = vRad[i] * breathe * (0.82 + 0.18 * intro)
      const x = cx + Math.cos(ang) * rad
      const y = cy + Math.sin(ang) * rad * 0.96
      const s = vSize[i] * (0.9 + 0.1 * Math.sin(t * 1.4 + vAng[i]))
      const falloff = 1 - Math.min(1, rad / (reach * 1.05))
      ctx.globalAlpha = intro * (0.28 + falloff * 0.55)
      ctx.drawImage(sprites[vKind[i]], x - s / 2, y - s / 2, s, s)
    }

    // Orbiting sparks (the reference's satellite lights).
    for (let i = 0; i < sparks; i++) {
      const ang = t * (0.7 + i * 0.08) + (i / sparks) * Math.PI * 2
      const rad = R * (0.55 + (i % 3) * 0.28)
      const x = cx + Math.cos(ang) * rad
      const y = cy + Math.sin(ang) * rad
      const s = (light ? 18 : 28) + (i % 2) * 10
      ctx.globalAlpha = intro * (0.55 + 0.25 * Math.sin(t * 2 + i))
      ctx.drawImage(i % 2 === 0 ? white : gold, x - s / 2, y - s / 2, s, s)
    }

    // Soft concentric portal rings. Rotation is slow and continuous.
    const ringA = intro * (0.55 + 0.2 * Math.sin(t * 1.6))
    for (let i = 0; i < ringStyles.length; i++) {
      const [radius, color, width] = ringStyles[i]
      const rot = t * (0.25 + i * 0.07) * (i % 2 === 0 ? 1 : -1)
      ctx.globalAlpha = ringA
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.arc(cx, cy, radius, rot, rot + Math.PI * (1.15 + i * 0.12))
      ctx.stroke()
    }
    const rip = (u * 1.15) % 1
    ctx.globalAlpha = (1 - rip) * intro * 0.45
    ctx.strokeStyle = `rgba(${tint},0.7)`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, R * (0.4 + rip * 1.8), 0, Math.PI * 2)
    ctx.stroke()

    // Radial filament corona. One path per pass, alpha eased — not a strobe.
    if (hairEnv > 0.02) {
      const spin = t * (reduced ? 0.05 : 0.18)
      for (let pass = 0; pass < hairColors.length; pass++) {
        const [width, color, alpha, lenMul] = hairColors[pass]
        ctx.globalAlpha = hairEnv * alpha
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.beginPath()
        for (let i = 0; i < hairN; i++) {
          const a = hAng[i] + spin
          const len = hLen[i] * lenMul * (0.82 + 0.18 * Math.sin(t * 1.7 + i * 0.37))
          const x0 = cx + Math.cos(a) * R * 0.82
          const y0 = cy + Math.sin(a) * R * 0.82
          ctx.moveTo(x0, y0)
          ctx.lineTo(x0 + Math.cos(a) * len, y0 + Math.sin(a) * len)
        }
        ctx.stroke()
      }
    }

    // A few branching bolts. Geometry is fixed; only a slow shimmer moves them.
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i]
      const appear = smoothRange(b.life, b.life + 0.28, u)
      if (appear <= 0) continue
      const shimmer = 0.72 + 0.28 * Math.sin(t * (4.2 + (i % 4) * 0.4) + i)
      ctx.globalAlpha = appear * shimmer * intro
      const hue = b.hue === 0 ? 'rgba(186,230,255,0.28)' : b.hue === 1 ? 'rgba(214,206,255,0.32)' : 'rgba(198,240,214,0.28)'
      ctx.strokeStyle = hue
      ctx.lineWidth = light ? 5 : 7
      ctx.beginPath()
      strokeBolt(ctx, b.pts, t, i)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255,252,248,0.92)'
      ctx.lineWidth = 1.35
      ctx.beginPath()
      strokeBolt(ctx, b.pts, t, i)
      ctx.stroke()
    }

    // Core bloom. Scale eases in; the pulse is slow enough that it doesn't flicker.
    const grow = 0.72 + 0.28 * easeOutCubic(Math.min(1, u / 0.34))
    const pulse = 1 + 0.04 * Math.sin(t * 3.2)
    const core = R * 1.55 * grow * pulse
    ctx.globalAlpha = intro * 0.95
    ctx.drawImage(gold, cx - core, cy - core, core * 2, core * 2)
    const mid = core * 0.62
    ctx.globalAlpha = intro
    ctx.drawImage(white, cx - mid, cy - mid, mid * 2, mid * 2)
    const hot = core * 0.22
    ctx.drawImage(white, cx - hot, cy - hot, hot * 2, hot * 2)

    const nameA = smoothRange(0.16, 0.4, u)
    if (nameA > 0) {
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = nameA
      const lw = R * 2
      const lh = R * 0.7
      ctx.drawImage(label, cx - lw / 2, cy - lh / 2, lw, lh)
    }
    ctx.globalAlpha = 1
    if (profile) {
      drawMs.push(performance.now() - drawAt)
      const hook = window as unknown as { __zapDrawMs?: number[]; __zapShots?: string[] }
      hook.__zapDrawMs = drawMs
      // A few stills for review. toDataURL is not on the steady-state path.
      const marks = [200, 620, 980]
      hook.__zapShots ??= []
      if (hook.__zapShots.length < marks.length && el >= marks[hook.__zapShots.length]) {
        hook.__zapShots.push(cv.toDataURL('image/jpeg', 0.8))
      }
    }

    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
}

function strokeBolt(ctx: CanvasRenderingContext2D, pts: Pt[], t: number, i: number): void {
  const wob = 1.4
  ctx.moveTo(pts[0][0] + Math.sin(t * 2.2 + i) * wob, pts[0][1] + Math.cos(t * 2.2 + i) * wob)
  for (let k = 1; k < pts.length; k++) {
    const w = Math.sin(t * 2.2 + i + k * 0.6) * wob
    ctx.lineTo(pts[k][0] + w, pts[k][1] + w * 0.65)
  }
}
