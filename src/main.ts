import { ARTISTS } from "./artists.ts"
import { wallet } from './wallet.ts'
import { playScreenZap, ZAP_FADE_MS, ZAP_HOLD_MS } from './screenZap.ts'
import { announceLocalZap, subscribeLiveZaps } from './zapLive.ts'
import './style.css'
import * as THREE from 'three'
import {
  GENRES,
  CLASSICAL_GENRE,
} from './artists.ts'
import { CLASSICAL_PERIODS } from './classicalData.ts'
import { OUTER_NODE_BY_ID, OUTER_REGION_BY_ID, type OuterNode } from './outerShellData.ts'
import { OuterAudio } from './outerAudio.ts'
import {
  GENRE_LABEL_RADIUS,
  HEARING_RADIUS,
  getArtistProfile,
} from './artists.ts'
import { ProximityAudio } from './audio.ts'
import { FlyControls } from './controls.ts'
import { GalaxyScene } from './scene.ts'
import { UI } from './ui.ts'
import { MusicPlayer } from './player.ts'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('#app missing')

document.documentElement.style.touchAction = 'none'
document.body.style.touchAction = 'none'
document.body.style.overscrollBehavior = 'none'
window.addEventListener(
  'touchmove',
  (e) => {
    const t = e.target as Node
    const panel = app.querySelector('#panel')
    const search = app.querySelector('#search-box')
    const phil = app.querySelector('#philosophy-view')
    const hist = app.querySelector('#history-view')
    const profile = app.querySelector('#profile-view')
    const wallet = app.querySelector('#wallet-drawer')
    const nav = app.querySelector('#bottom-nav')
    const playerBar = app.querySelector('#player-bar')
    const playerLyrics = app.querySelector('#player-lyrics')
    if (panel?.classList.contains('open') && panel.contains(t)) return
    if (search?.contains(t)) return
    if (phil && !phil.classList.contains('hidden') && phil.contains(t)) return
    if (hist && !hist.classList.contains('hidden') && hist.contains(t)) return
    if (profile && !profile.classList.contains('hidden') && profile.contains(t)) return
    if (wallet?.classList.contains('open') && wallet.contains(t)) return
    if (nav?.contains(t)) return
    if (playerBar && !playerBar.classList.contains('hidden') && playerBar.contains(t)) return
    if (playerLyrics && !playerLyrics.classList.contains('hidden') && playerLyrics.contains(t)) return
    e.preventDefault()
  },
  { passive: false },
)

const ui = new UI(app)
const canvas = app.querySelector<HTMLCanvasElement>('#view')
if (!canvas) throw new Error('#view missing')
canvas.tabIndex = 0

const galaxy = new GalaxyScene(canvas)
const fly = new FlyControls(galaxy.camera, canvas)
fly.snapToOverview()
const audio = new ProximityAudio()
const outerAudio = new OuterAudio()

const ndc = new THREE.Vector2()
const projected = new THREE.Vector3()
const labelPos = new THREE.Vector3()
const genrePos = new THREE.Vector3()
const zoomTarget = new THREE.Vector3()
const tmpArtistPos = new THREE.Vector3()
let running = false
/** True once desktop fly has captured the mouse, until the user releases it with Escape. */
let navLockHeld = false
let escapeRelease = false
let swallowGen = 0

/** Swallow the single click Chrome synthesizes when pointer lock ends. */
function armSuppressClick(): void {
  const gen = ++swallowGen
  const swallow = (e: Event) => {
    if (gen !== swallowGen) return
    swallowGen++
    document.removeEventListener('click', swallow, true)
    e.preventDefault()
    e.stopPropagation()
  }
  document.addEventListener('click', swallow, true)
  window.setTimeout(() => {
    if (gen !== swallowGen) return
    swallowGen++
    document.removeEventListener('click', swallow, true)
  }, 400)
}

function panelIsOpen(): boolean {
  return !!document.getElementById('panel')?.classList.contains('open')
}

ui.onEnter = async () => {
  await audio.start()
  const ctx = audio.getContext()
  const master = audio.getMaster()
  if (ctx && master) outerAudio.attach(ctx, master)
  running = true
  fly.enabled = true
  // Start zoomed out: full nebula overview. Toggle/gesture enters fly.
  fly.snapToOverview()
  ui.setNavMode('overview')
  ui.entered(fly.isTouch)
  canvas.focus()
}

ui.onMute = (muted) => {
  audio.setMuted(muted)
  outerAudio.setMuted(muted)
  player.audio.muted = muted
}
ui.onClosePanel = () => {
  galaxy.setSelected(null)
  galaxy.outerShell.selectedId = null
  galaxy.setViewShift(0, 0)
  // Closing the profile with the pointer (the × button) is a user gesture, so
  // fly mode can take the mouse back without a second click. Escape clears
  // navLockHeld first and leaves the cursor free.
  if (navLockHeld && fly.navMode === 'fly' && fly.finePointer && !fly.isTouch && !fly.pointerLocked) {
    fly.lock()
  }
}
/** While the payment overlay is up, the galaxy skips its WebGL frame so the bolts keep the display cadence. */
let paymentZapUntil = 0

/** Full-screen lightning + star strike. Same timing as the pre-Energy zap (6ff01a4 / aec4eca). */
function playEnergyZap(artist: { id: string; name: string; color: number; position: [number, number, number] }): void {
  const panel = document.getElementById('panel')
  galaxy.setViewShift(0, 0)
  tmpArtistPos.set(...artist.position)
  fly.lookAtArtist(tmpArtistPos.clone())
  panel?.classList.add('zapping')
  // Profile fades back in (CSS opacity, ease-out cubic) as the lightning fades out.
  window.setTimeout(() => {
    panel?.classList.add('settling')
    panel?.classList.remove('zapping')
  }, ZAP_HOLD_MS)
  window.setTimeout(() => {
    panel?.classList.remove('settling')
  }, ZAP_HOLD_MS + ZAP_FADE_MS + 100)
  galaxy.setLite(true)
  galaxy.zapArtist(artist.id)
  // The overlay draws the shaking star. Pausing the galaxy keeps a slow GPU
  // from stalling the lightning, which shares this thread.
  paymentZapUntil = performance.now() + ZAP_HOLD_MS
  canvas!.style.visibility = 'hidden'
  playScreenZap({ color: artist.color, name: artist.name, star: true })
  announceLocalZap(artist.id)
  window.setTimeout(() => {
    canvas!.style.visibility = ''
  }, ZAP_HOLD_MS)
  window.setTimeout(() => galaxy.setLite(false), ZAP_HOLD_MS + ZAP_FADE_MS + 120)
}

// Other tabs of this browser, and other people via the public Nostr relays.
subscribeLiveZaps((event) => {
  galaxy.showDistantZap(event.artistId)
  if (location.search.includes('debug')) {
    const w = window as unknown as { __liveZaps?: string[]; __liveZapAt?: number[] }
    w.__liveZaps = [...(w.__liveZaps ?? []), event.artistId]
    w.__liveZapAt = [...(w.__liveZapAt ?? []), Date.now()]
  }
})

function noteEnergy(
  artist: { id: string; name: string; color: number; position: [number, number, number] },
  kind: 'play' | 'zap' | 'album',
): void {
  galaxy.pulseEnergy(artist.id, kind)
  galaxy.syncEnergy(wallet.receivedMap())
  if (kind === 'zap') playEnergyZap(artist)
}

const playerHost = app.querySelector<HTMLElement>('#player-host') ?? app
const player = new MusicPlayer(playerHost, {
  onPlayCue: (artist, index) => {
    void audio.start()
    audio.playTrackCue(artist, index)
  },
  onEnergy: noteEnergy,
  onRealAudioStart: () => {
    void audio.start()
    audio.stopAll()
  },
  onRealAudioEnd: () => {
    /* proximity ambience resumes via frame loop */
  },
})
ui.onSelectTrack = (artist, index) => {
  void audio.start()
  player.playTrack(artist, index)
}

ui.onToggleMode = () => {
  if (!running) return
  if (fly.navMode === 'fly') {
    fly.returnToOverview()
  } else {
    fly.enterFly({ lock: true })
    ui.setNavMode('fly')
  }
}

ui.onLookAt = (artist) => {
  if (!running) return
  tmpArtistPos.set(...artist.position)
  fly.lookAtArtist(tmpArtistPos)
  galaxy.setSelected(artist.id)
  ui.fadeGestureHint()
}

ui.onEnergy = noteEnergy
galaxy.syncEnergy(wallet.receivedMap())
wallet.subscribe(() => galaxy.syncEnergy(wallet.receivedMap()))
;(window as unknown as { __sivyis?: unknown }).__sivyis = {
  galaxy,
  fly,
  zap: (id: string) => galaxy.zapArtist(id),
  seeZap: (id: string) => galaxy.showDistantZap(id),
  open: (id: string) => { const a = ARTISTS.find((x) => x.id === id); if (a) openArtist(a) },
}

ui.onClassical = (periodId) => {
  if (!running) return
  const p = periodId ? CLASSICAL_PERIODS.find((x) => x.id === periodId) : null
  // Default: head outward the way the camera is looking (or straight out from where it is).
  const dir = p ? new THREE.Vector3(...p.dir) : galaxy.camera.getWorldDirection(new THREE.Vector3())
  if (!p && dir.dot(galaxy.camera.position) < 0 && galaxy.camera.position.lengthSq() > 1) dir.copy(galaxy.camera.position).normalize()
  galaxy.setSelected(null)
  fly.flyToArtist(galaxy.classicalShell.entryPoint(dir))
  ui.fadeGestureHint()
}

ui.onOuter = (target) => {
  if (!running) return
  galaxy.setSelected(null)
  galaxy.outerShell.selectedId = target?.nodeId ?? null
  if (target?.nodeId) {
    const pt = galaxy.outerShell.nodePoint(target.nodeId)
    if (pt) {
      fly.flyToArtist(pt, () => {
        const node = OUTER_NODE_BY_ID[target.nodeId!]
        if (node) openLore(node)
      }, 120)
      ui.fadeGestureHint()
      return
    }
  }
  if (!target?.regionId) {
    const pt = galaxy.outerShell.nodePoint('contour')
    if (pt) {
      fly.flyToArtist(pt, undefined, 150)
      ui.fadeGestureHint()
      return
    }
  }
  const region = OUTER_REGION_BY_ID[(target?.regionId as keyof typeof OUTER_REGION_BY_ID) ?? 'melodies']
  const dir = new THREE.Vector3(...region.dir)
  fly.flyToArtist(galaxy.outerShell.entryPoint(dir), undefined, 120)
  ui.fadeGestureHint()
}

ui.onPlayOuterCue = (cue) => {
  void audio.start().then(() => {
    const ctx = audio.getContext()
    const master = audio.getMaster()
    if (ctx && master) outerAudio.attach(ctx, master)
    outerAudio.play(cue, 0.62)
  })
}

ui.onFlyTo = (artist) => {
  if (!running) return
  tmpArtistPos.set(...artist.position)
  fly.flyToArtist(tmpArtistPos, () => {
    openArtist(artist)
  })
  galaxy.setSelected(artist.id)
  ui.fadeGestureHint()
}

ui.onTabChange = (tab) => {
  if (tab !== 'galaxy') {
    navLockHeld = false
    if (fly.pointerLocked) fly.unlock()
    ui.showRecapture(false)
  }
}

fly.onModeChange = (mode) => {
  ui.setNavMode(mode)
  if (mode === 'overview') {
    navLockHeld = false
    ui.hidePanel()
    galaxy.setSelected(null)
    ui.showRecapture(false)
  } else {
    requestAnimationFrame(() => {
      ui.showRecapture(fly.navMode === 'fly' && fly.finePointer && !fly.pointerLocked)
    })
  }
}

fly.onGesture = () => ui.fadeGestureHint()

let pendingTap: ReturnType<typeof setTimeout> | null = null

fly.onTap = (result) => {
  if (!running) return
  // Mouse clicks are handled by the canvas 'click' listener.
  if (!fly.isTouch && result.pointerType === 'mouse') return
  const lore = pickLore(result.x, result.y, true)
  const artist = lore ? null : pickAt(result.x, result.y, true)

  if (result.kind === 'doubletap') {
    if (pendingTap) {
      clearTimeout(pendingTap)
      pendingTap = null
    }
    if (lore) {
      const pt = galaxy.outerShell.nodePoint(lore.id)
      if (pt) fly.zoomToward(pt)
      return
    }
    if (artist) {
      // Double-tap on a star: keep the profile, just zoom in.
      zoomTarget.set(...artist.position)
      fly.zoomToward(zoomTarget)
      return
    }
    ui.hidePanel()
    galaxy.setSelected(null)
    const near = galaxy.nearest(galaxy.camera.position)
    if (near) {
      zoomTarget.set(...near.artist.position)
      fly.zoomToward(zoomTarget)
    }
    return
  }

  // Single tap on a star opens its profile immediately.
  if (lore) {
    openLore(lore)
    return
  }
  if (artist) openArtist(artist)
}

function pickAt(x: number, y: number, touch: boolean) {
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1)
  return galaxy.pick(ndc) ?? galaxy.pickScreen(x, y, touch ? 46 : 26)
}

function pickLore(x: number, y: number, touch: boolean): OuterNode | null {
  return galaxy.outerShell.pickScreen(x, y, touch ? 52 : 32, galaxy.camera)
}

let downXY: [number, number, number] = [0, 0, 0]
canvas.addEventListener('pointerdown', (e) => { downXY = [e.clientX, e.clientY, performance.now()] })
canvas.addEventListener('click', (e) => {
  if (!running) return
  if (fly.isTouch) return
  // Ignore the click that ends a drag (orbit/look) — only real clicks open a star.
  if (!fly.pointerLocked && Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 8) return
  const lore = loreFromEvent(e)
  if (lore) {
    openLore(lore)
    return
  }
  const artist = artistFromEvent(e)
  if (artist) {
    openArtist(artist)
    return
  }
  // Profile is open and the crosshair is on empty space: free the cursor so
  // the panel can be used. Fly mode stays armed and the close button re-locks.
  if (fly.pointerLocked && panelIsOpen()) {
    armSuppressClick()
    fly.unlock()
    return
  }
  if (fly.navMode === 'fly' && !fly.pointerLocked && !fly.recentlyUnlocked()) fly.lock()
})

document.addEventListener('pointerlockchange', () => {
  document.body.classList.toggle('pointer-locked', fly.pointerLocked)
  if (fly.pointerLocked) {
    navLockHeld = true
    escapeRelease = false
  } else {
    armSuppressClick()
    if (escapeRelease) navLockHeld = false
  }
  if (!running || !fly.finePointer) return
  ui.showRecapture(fly.navMode === 'fly' && !fly.pointerLocked && !panelIsOpen())
})

document.addEventListener('pointerlockerror', () => {
  if (!running || !fly.finePointer) return
  ui.showRecapture(fly.navMode === 'fly')
})

window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return

  if (e.key === 'Tab' && fly.pointerLocked && panelIsOpen()) {
    // Free the cursor to use the profile. Escape still releases look on its own.
    e.preventDefault()
    armSuppressClick()
    fly.unlock()
    document.getElementById('panel-close')?.focus({ preventScroll: true })
    return
  }
  if (e.key === 'Escape') {
    if (fly.pointerLocked) {
      // First Escape only releases the mouse (the browser does this too).
      // The profile stays open so it can be used. A second Escape closes it.
      escapeRelease = true
      armSuppressClick()
      fly.unlock()
      return
    }
    galaxy.setSelected(null)
    ui.hidePanel()
    ui.closeWallet()
  }
  if (e.key === 'm' || e.key === 'M') {
    const next = !audio.muted
    audio.setMuted(next)
    outerAudio.setMuted(next)
    ui.muted = next
    const btn = app.querySelector('#mute')
    if (btn) {
      btn.textContent = next ? 'Sound off' : 'Sound on'
      btn.setAttribute('aria-pressed', String(!next))
    }
  }
  if ((e.key === 'o' || e.key === 'O') && running) {
    if (fly.navMode === 'fly') fly.returnToOverview()
    else fly.enterFly({ lock: true })
  }
})

function artistFromEvent(e: MouseEvent) {
  if (fly.pointerLocked) return pickAt(window.innerWidth / 2, window.innerHeight / 2, false)
  return pickAt(e.clientX, e.clientY, false)
}

function loreFromEvent(e: MouseEvent) {
  if (fly.pointerLocked) return pickLore(window.innerWidth / 2, window.innerHeight / 2, false)
  return pickLore(e.clientX, e.clientY, false)
}

function openLore(node: OuterNode): void {
  galaxy.setSelected(null)
  galaxy.outerShell.selectedId = node.id
  ui.openLore(node)
  outerAudio.play(node.cue, 0.58)
  if (fly.pointerLocked) {
    armSuppressClick()
    fly.unlock()
  }
}

function openArtist(artist: NonNullable<ReturnType<GalaxyScene['pick']>>): void {
  const keepLock = fly.pointerLocked && fly.finePointer
  const profile = getArtistProfile(artist.id)
  galaxy.outerShell.selectedId = null
  galaxy.setSelected(profile.baseId)
  ui.openPanel(profile)
  frameSelected(artist)
  // Opening the profile used to call exitPointerLock, which dropped mouse-look
  // and forced a recapture click. Stay locked. If the open itself released the
  // lock (focus), take it back in this same click.
  if (keepLock && !fly.pointerLocked) fly.lock()
}

function frame(): void {
  requestAnimationFrame(frame)
  const dt = galaxy.dt
  fly.update(dt)
  if (!document.getElementById('panel')?.classList.contains('open')) galaxy.setViewShift(0, 0)
  galaxy.tickQuality(dt)

  const origin = galaxy.camera.position
  const near = galaxy.nearby(origin, HEARING_RADIUS)
  audio.update(near, galaxy.camera, fly.boost)
  galaxy.setPlaying(audio.playingId, audio.amplitude)

  const closest = galaxy.nearest(origin)
  const loreNear = galaxy.outerShell.nearestNode(origin)
  if (loreNear && loreNear.distance < 280 && (!closest || loreNear.distance < closest.distance)) {
    ui.setNearestLore(loreNear.handle.node.name, OUTER_REGION_BY_ID[loreNear.handle.node.regionId].name, loreNear.distance)
    if (loreNear.distance < 90) outerAudio.approach(loreNear.handle.node.cue)
  } else if (closest) ui.setNearest(closest.artist, closest.distance)
  else ui.setNearest(null, null)

  const nearGenre = galaxy.nearestGenre(origin)
  if (nearGenre) {
    const depth = 1 - Math.min(1, nearGenre.distance / (nearGenre.genre.radius * 1.4))
    audio.setGenreAmbient(nearGenre.genre, depth)
  } else {
    audio.setGenreAmbient(null, 0)
  }

  // Sticky now-playing / nearest label
  const stickyArtist =
    (audio.playingId ? galaxy.getArtist(audio.playingId) : null) ?? closest?.artist ?? null
  if (stickyArtist && (fly.navMode === 'fly' || (closest && closest.distance < 28))) {
    labelPos.set(...stickyArtist.position)
    galaxy.worldToScreen(labelPos, projected)
    const behind = projected.z > 1 || projected.z < -1
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight
    const onscreen =
      !behind && projected.x > -1.05 && projected.x < 1.05 && projected.y > -1.05 && projected.y < 1.05
    ui.setNowPlaying(stickyArtist, x, y - 28, onscreen, behind)
  } else {
    ui.setNowPlaying(null, 0, 0, false, false)
  }

  if (closest && closest.distance < 14 && fly.navMode === 'fly') {
    labelPos.set(...closest.artist.position)
    galaxy.worldToScreen(labelPos, projected)
    const onscreen = projected.z > -1 && projected.z < 1
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight - 28
    ui.setFloatLabel(closest.artist, x, y, onscreen)
  } else {
    ui.setFloatLabel(null, 0, 0, false)
  }

  // Genre labels: overview shows all; fly shows nearest nebula label
  if (fly.navMode === 'overview') {
    ui.setGenreLabel(null, 0, 0, false)
    for (const g of GENRES) {
      genrePos.set(...g.center)
      galaxy.worldToScreen(genrePos, projected)
      const onscreen = projected.z > -1 && projected.z < 1
      const x = (projected.x * 0.5 + 0.5) * window.innerWidth
      const y = (-projected.y * 0.5 + 0.5) * window.innerHeight
      ui.updateOverviewGenreLabel(g.id, x, y, onscreen)
    }
  } else {
    for (const g of GENRES) ui.updateOverviewGenreLabel(g.id, 0, 0, false)
    if (nearGenre && nearGenre.distance < GENRE_LABEL_RADIUS) {
      genrePos.set(...nearGenre.genre.center)
      galaxy.worldToScreen(genrePos, projected)
      const onscreen = projected.z > -1 && projected.z < 1
      const x = (projected.x * 0.5 + 0.5) * window.innerWidth
      const y = (-projected.y * 0.5 + 0.5) * window.innerHeight - 48
      const hideForArtist = closest !== null && closest.distance < 10
      ui.setGenreLabel(nearGenre.genre, x, y, onscreen && !hideForArtist)
    } else {
      // Classical outer shell: label the period (and subgenre) region when near the smoke band.
      const outerRegion = galaxy.outerShell.nearestRegion(origin)
      const region = galaxy.classicalShell.nearestRegion(origin)
      if (outerRegion) {
        galaxy.worldToScreen(outerRegion.center, projected)
        const onscreen = projected.z > -1 && projected.z < 1
        const x = (projected.x * 0.5 + 0.5) * window.innerWidth
        const y = (-projected.y * 0.5 + 0.5) * window.innerHeight - 48
        const name = `Outer shell · ${outerRegion.region.name}`
        const hideForArtist = closest !== null && closest.distance < 10
        ui.setGenreLabel({ ...CLASSICAL_GENRE, name, color: outerRegion.region.color }, x, y, onscreen && !hideForArtist)
      } else if (region) {
        galaxy.worldToScreen(region.center, projected)
        const onscreen = projected.z > -1 && projected.z < 1
        const x = (projected.x * 0.5 + 0.5) * window.innerWidth
        const y = (-projected.y * 0.5 + 0.5) * window.innerHeight - 48
        const name = `Classical · ${region.period.name} (${region.period.years})${region.sub ? ' · ' + region.sub : ''}`
        const hideForArtist = closest !== null && closest.distance < 10
        ui.setGenreLabel({ ...CLASSICAL_GENRE, name, color: region.period.color }, x, y, onscreen && !hideForArtist)
      } else {
        ui.setGenreLabel(null, 0, 0, false)
      }
    }
  }

  // Distant zaps still render in this pass. The payment overlay pauses the
  // galaxy for its hold, then the scene comes back as the overlay fades.
  if (performance.now() >= paymentZapUntil) galaxy.render(performance.now() * 0.001)
}

frame()

// Opt-in test hook (?debug) for headless visual checks; inert otherwise.
if (new URLSearchParams(location.search).has('debug')) {
  ;(window as unknown as Record<string, unknown>).__cosmoly = { galaxy, fly }
}

// Debug hook for automated screenshots: add ?debug to the URL.
if (location.search.includes('debug')) Object.assign(window, { __galaxy: galaxy, __fly: fly, __ui: ui, __outerAudio: outerAudio })

/** Keep the selected star visible in the part of the screen not covered by the profile panel. */
function panelShift(): [number, number] {
  const panel = document.getElementById('panel')
  if (!panel || !panel.classList.contains('open')) return [0, 0]
  const r = panel.getBoundingClientRect()
  const w = window.innerWidth
  const h = window.innerHeight
  void r; void w; void h
  return [0, 0] // full-screen profile
  if (r.width < w * 0.9) return [Math.round(Math.min(r.width, w - r.left) / 2), 0] // side panel: centre in left area
  const covered = Math.max(0, h - Math.max(0, r.top))
  return [0, Math.round(covered / 2)] // bottom sheet: centre in top area
}

function frameSelected(artist: { position: [number, number, number] }): void {
  // Panel transitions in; measure on next frame using final geometry.
  requestAnimationFrame(() => {
    const panel = document.getElementById('panel')
    const w = window.innerWidth
    let sx = 0
    let sy = 0
    if (panel) {
      const cs = getComputedStyle(panel)
      const pw = panel.offsetWidth
      const ph = panel.offsetHeight
      void cs; void pw; void ph; void w // profile is full-screen now: star sits centred behind it
    }
    galaxy.setViewShift(sx, sy)
    tmpArtistPos.set(...artist.position)
    const d = galaxy.camera.position.distanceTo(tmpArtistPos)
    if (d > 22 || d < 3) fly.flyToArtist(tmpArtistPos.clone())
    else fly.lookAtArtist(tmpArtistPos.clone())
  })
}
void panelShift
window.addEventListener('resize', () => {
  if (document.getElementById('panel')?.classList.contains('open')) {
    const [x, y] = panelShift()
    galaxy.setViewShift(x, y)
  }
})
