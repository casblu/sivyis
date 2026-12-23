import * as THREE from 'three'
import { fibonacciSphere } from './genreBall.ts'
import {
  MELODY_PATHS,
  OUTER_NODES,
  OUTER_REGIONS,
  OUTER_SHELL_HALF,
  OUTER_SHELL_RADIUS,
  type OuterNode,
  type OuterRegion,
} from './outerShellData.ts'

/**
 * Outer educational shell: chunked smoke, soft nodes, and glowing melody paths.
 * Hidden until the camera nears the band; fly-through is free.
 */
const CHUNKS = 48
const PER_CHUNK = 640
const CHUNK_VIS_DIST = 980
const FADE_FAR = 720
const FADE_NEAR = 80
const NODE_VIS = 420

function smooth(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function hash(i: number, s: number): number {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453
  return x - Math.floor(x)
}

function smokeTexture(): THREE.CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  for (let i = 0; i < 7; i++) {
    const x = size * (0.3 + hash(i, 1) * 0.4)
    const y = size * (0.3 + hash(i, 2) * 0.4)
    const r = size * (0.18 + hash(i, 3) * 0.22)
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, 'rgba(255,255,255,0.55)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, size, size)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function glowTexture(): THREE.CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62)
  gr.addColorStop(0, 'rgba(255,255,255,0.95)')
  gr.addColorStop(0.22, 'rgba(255,255,255,0.45)')
  gr.addColorStop(0.55, 'rgba(255,255,255,0.12)')
  gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function colorAt(d: THREE.Vector3, out: THREE.Color): THREE.Color {
  let r = 0, g = 0, b = 0, w = 0
  const tmp = new THREE.Color()
  for (const p of OUTER_REGIONS) {
    const dot = d.x * p.dir[0] + d.y * p.dir[1] + d.z * p.dir[2]
    const k = Math.exp((dot - 1) * 3.6)
    tmp.setHex(p.color)
    r += tmp.r * k; g += tmp.g * k; b += tmp.b * k; w += k
  }
  return out.setRGB(r / w, g / w, b / w)
}

function dirVec(dir: [number, number, number], radius: number): THREE.Vector3 {
  return new THREE.Vector3(...dir).normalize().multiplyScalar(radius)
}

type Chunk = { points: THREE.Points; center: THREE.Vector3; mat: THREE.ShaderMaterial }

export type OuterNodeHandle = {
  node: OuterNode
  sprite: THREE.Sprite
  position: THREE.Vector3
}

export class OuterShell {
  readonly group = new THREE.Group()
  readonly nodes: OuterNodeHandle[] = []
  private chunks: Chunk[] = []
  private paths = new THREE.Group()
  private uTime = { value: 0 }
  private drawCount = PER_CHUNK
  private regionCenters = OUTER_REGIONS.map((p) => dirVec(p.dir, OUTER_SHELL_RADIUS))
  proximity = 0
  private glow: THREE.Mesh
  private glowMat!: THREE.ShaderMaterial
  private nodeTex: THREE.CanvasTexture
  selectedId: string | null = null

  constructor(scene: THREE.Scene) {
    const tex = smokeTexture()
    this.nodeTex = glowTexture()
    const dirs = fibonacciSphere(CHUNKS, 1).map((d) => new THREE.Vector3(...d))
    const cellAngle = Math.sqrt((4 * Math.PI) / CHUNKS) * 0.78
    const d = new THREE.Vector3()
    const tA = new THREE.Vector3()
    const tB = new THREE.Vector3()
    const col = new THREE.Color()
    dirs.forEach((cd, ci) => {
      tA.set(0, 1, 0)
      if (Math.abs(cd.y) > 0.9) tA.set(1, 0, 0)
      tA.cross(cd).normalize()
      tB.crossVectors(cd, tA).normalize()
      const pos = new Float32Array(PER_CHUNK * 3)
      const colr = new Float32Array(PER_CHUNK * 3)
      const size = new Float32Array(PER_CHUNK)
      const seed = new Float32Array(PER_CHUNK)
      for (let i = 0; i < PER_CHUNK; i++) {
        const k = ci * PER_CHUNK + i
        const a = hash(k, 1) * Math.PI * 2
        const rr = Math.sqrt(hash(k, 2)) * cellAngle
        d.copy(cd).addScaledVector(tA, Math.cos(a) * rr).addScaledVector(tB, Math.sin(a) * rr).normalize()
        const band = (hash(k, 3) + hash(k, 4) + hash(k, 5) - 1.5) / 1.5
        const r = OUTER_SHELL_RADIUS + band * OUTER_SHELL_HALF
        pos[i * 3] = d.x * r
        pos[i * 3 + 1] = d.y * r
        pos[i * 3 + 2] = d.z * r
        colorAt(d, col)
        col.offsetHSL((hash(k, 6) - 0.5) * 0.025, -0.04, (hash(k, 7) - 0.5) * 0.08)
        colr[i * 3] = col.r
        colr[i * 3 + 1] = col.g
        colr[i * 3 + 2] = col.b
        size[i] = hash(k, 8) < 0.28 ? 140 + hash(k, 9) * 180 : 5 + hash(k, 9) * 8
        seed[i] = hash(k, 10) * 100
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('color', new THREE.BufferAttribute(colr, 3))
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
      geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
      geo.computeBoundingSphere()
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: this.uTime,
          uRest: { value: 0.05 },
          uOpacity: { value: 0 },
          uMap: { value: tex },
          uScale: { value: window.innerHeight * 0.5 },
        },
        vertexShader: /* glsl */ `
          attribute float aSize; attribute float aSeed; attribute vec3 color;
          uniform float uTime; uniform float uScale; uniform float uRest;
          varying vec3 vColor; varying float vFade; varying float vRot;
          void main() {
            vec3 p = position;
            float t = uTime * 0.04 + aSeed;
            p += vec3(sin(t * 1.2), cos(t * 0.85), sin(t * 1.05 + 1.7)) * (aSize > 30.0 ? 22.0 : 8.0);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            float dist = -mv.z;
            gl_PointSize = clamp(aSize * uScale / max(dist, 1.0), 0.0, aSize > 30.0 ? 240.0 : 26.0);
            vFade = smoothstep(6.0, 48.0, dist) * (aSize > 30.0 ? 0.65 : 1.0) * uRest;
            vColor = color;
            vRot = aSeed + uTime * 0.015;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap; uniform float uOpacity;
          varying vec3 vColor; varying float vFade; varying float vRot;
          void main() {
            vec2 c = gl_PointCoord - 0.5;
            float s = sin(vRot), co = cos(vRot);
            c = mat2(co, -s, s, co) * c;
            vec4 tx = texture2D(uMap, c + 0.5);
            float a = tx.a * uOpacity * vFade;
            if (a < 0.003) discard;
            gl_FragColor = vec4(vColor * 1.45, a);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
      const points = new THREE.Points(geo, mat)
      points.visible = false
      points.renderOrder = -1
      this.group.add(points)
      this.chunks.push({ points, center: cd.clone().multiplyScalar(OUTER_SHELL_RADIUS), mat })
    })

    this.spawnNodes()
    this.spawnMelodyPaths()
    this.group.add(this.paths)
    this.group.visible = false
    scene.add(this.group)
    this.glow = this.makeGlow()
    scene.add(this.glow)
  }

  private spawnNodes(): void {
    for (const node of OUTER_NODES) {
      const position = dirVec(node.dir, OUTER_SHELL_RADIUS)
      const mat = new THREE.SpriteMaterial({
        map: this.nodeTex,
        color: node.color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
        fog: false,
      })
      const sprite = new THREE.Sprite(mat)
      sprite.position.copy(position)
      sprite.scale.setScalar(38)
      sprite.userData.outerNodeId = node.id
      sprite.renderOrder = 2
      this.group.add(sprite)
      this.nodes.push({ node, sprite, position })
    }
  }

  private spawnMelodyPaths(): void {
    const melody = OUTER_REGIONS.find((r) => r.id === 'melodies')!
    const origin = new THREE.Vector3(...melody.dir).normalize()
    const up = new THREE.Vector3(0, 1, 0)
    if (Math.abs(origin.y) > 0.9) up.set(1, 0, 0)
    const tangent = new THREE.Vector3().crossVectors(up, origin).normalize()
    const bitangent = new THREE.Vector3().crossVectors(origin, tangent).normalize()

    MELODY_PATHS.forEach((path, pi) => {
      const node = OUTER_NODES.find((n) => n.id === path.nodeId)
      const anchor = node ? new THREE.Vector3(...node.dir).normalize() : origin
      const pts: THREE.Vector3[] = []
      const n = path.degrees.length
      path.degrees.forEach((deg, i) => {
        const u = (i / Math.max(1, n - 1) - 0.5) * 0.34
        const v = deg * 0.018 + (path.id === 'path-response' ? -0.06 : path.id === 'path-call' ? 0.06 : 0)
        const p = anchor.clone()
          .addScaledVector(tangent, u + (pi - 2) * 0.012)
          .addScaledVector(bitangent, v)
          .normalize()
          .multiplyScalar(OUTER_SHELL_RADIUS + 18)
        pts.push(p)
      })
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35)
      const linePts = curve.getPoints(Math.max(48, n * 10))
      const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts)
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({
        color: path.color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }))
      line.userData.pathLine = true
      line.renderOrder = 1
      this.paths.add(line)
      const beads = curve.getPoints(Math.max(28, n * 6))
      beads.forEach((bp, bi) => {
        const bead = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.nodeTex,
          color: path.color,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0,
          fog: false,
        }))
        bead.position.copy(bp)
        const end = bi === 0 || bi === beads.length - 1
        bead.scale.setScalar(end ? 28 : 20)
        bead.userData.bead = true
        bead.renderOrder = 2
        this.paths.add(bead)
      })
    })
  }

  private makeGlow(): THREE.Mesh {
    const dirs = OUTER_REGIONS.map((p) => new THREE.Vector3(...p.dir))
    const cols = OUTER_REGIONS.map((p) => new THREE.Color(p.color))
    this.glowMat = new THREE.ShaderMaterial({
      uniforms: {
        uDirs: { value: dirs },
        uCols: { value: cols },
        uOpacity: { value: 0.003 },
        uTime: this.uTime,
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir; varying vec3 vWorld;
        void main() {
          vDir = normalize(position);
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uDirs[${OUTER_REGIONS.length}]; uniform vec3 uCols[${OUTER_REGIONS.length}];
        uniform float uOpacity; uniform float uTime;
        varying vec3 vDir; varying vec3 vWorld;
        void main() {
          vec3 c = vec3(0.0); float w = 0.0;
          for (int i = 0; i < ${OUTER_REGIONS.length}; i++) {
            float k = exp((dot(vDir, uDirs[i]) - 1.0) * 3.6);
            c += uCols[i] * k; w += k;
          }
          c /= w;
          float n = 0.62 + 0.38 * sin(vDir.x * 7.0 + uTime * 0.02) * sin(vDir.y * 6.0 - uTime * 0.015) * sin(vDir.z * 8.0);
          vec3 view = normalize(vWorld - cameraPosition);
          float rim = 0.5 + 0.5 * (1.0 - abs(dot(view, vDir)));
          gl_FragColor = vec4(c * 0.9, uOpacity * n * rim);
        }`,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
    const m = new THREE.Mesh(new THREE.SphereGeometry(OUTER_SHELL_RADIUS + OUTER_SHELL_HALF * 0.55, 40, 28), this.glowMat)
    m.renderOrder = -3
    m.frustumCulled = false
    return m
  }

  setQuality(q: 0 | 1 | 2): void {
    this.drawCount = q === 2 ? PER_CHUNK : q === 1 ? 420 : 280
    for (const c of this.chunks) c.points.geometry.setDrawRange(0, this.drawCount)
    this.paths.visible = true
  }

  resize(): void {
    for (const c of this.chunks) c.mat.uniforms.uScale.value = window.innerHeight * 0.5
  }

  update(t: number, cam: THREE.Vector3): void {
    this.uTime.value = t
    const surf = Math.abs(cam.length() - OUTER_SHELL_RADIUS)
    this.proximity = smooth(FADE_FAR, FADE_NEAR, surf)
    const inside = smooth(OUTER_SHELL_HALF * 1.7, OUTER_SHELL_HALF * 0.45, surf)
    this.glowMat.uniforms.uOpacity.value = 0.004 + 0.034 * inside + 0.014 * this.proximity
    this.glow.visible = true
    if (this.proximity <= 0.001) {
      if (this.group.visible) this.group.visible = false
      return
    }
    this.group.visible = true
    const base = 2.15 * this.proximity
    const rest = 0.16 + 0.36 * inside
    for (const c of this.chunks) c.mat.uniforms.uRest.value = rest
    for (const c of this.chunks) {
      const d = cam.distanceTo(c.center)
      const vis = d < CHUNK_VIS_DIST
      c.points.visible = vis
      if (vis) c.mat.uniforms.uOpacity.value = base * smooth(CHUNK_VIS_DIST, CHUNK_VIS_DIST * 0.5, d)
    }
    const nodeOp = this.proximity
    for (const h of this.nodes) {
      const d = cam.distanceTo(h.position)
      const near = smooth(NODE_VIS, 70, d)
      const mat = h.sprite.material as THREE.SpriteMaterial
      const sel = this.selectedId === h.node.id ? 1.35 : 1
      mat.opacity = nodeOp * (0.18 + 0.72 * near) * sel
      const pulse = 1 + Math.sin(t * 1.6 + h.position.x * 0.01) * 0.06
      h.sprite.scale.setScalar((34 + 28 * near) * pulse * sel)
      h.sprite.visible = mat.opacity > 0.02
    }
    const pathOp = this.proximity * (0.35 + 0.65 * Math.max(inside, 0.45))
    this.paths.traverse((obj) => {
      const sprite = obj as THREE.Sprite
      if (sprite.isSprite && sprite.userData.bead) {
        const mat = sprite.material as THREE.SpriteMaterial
        const nearFade = smooth(10, 36, cam.distanceTo(sprite.position))
        mat.opacity = pathOp * 0.88 * (0.35 + 0.65 * nearFade)
        sprite.visible = mat.opacity > 0.02
        return
      }
      const line = obj as THREE.Line
      if (line.userData.pathLine) {
        const mat = line.material as THREE.LineBasicMaterial
        mat.opacity = pathOp * 0.7
      }
    })
  }

  entryPoint(dir: THREE.Vector3): THREE.Vector3 {
    return dir.clone().normalize().multiplyScalar(OUTER_SHELL_RADIUS - 20)
  }

  nodePoint(id: string): THREE.Vector3 | null {
    const h = this.nodes.find((n) => n.node.id === id)
    return h ? h.position.clone() : null
  }

  nearestRegion(cam: THREE.Vector3): { region: OuterRegion; center: THREE.Vector3; distance: number } | null {
    if (this.proximity < 0.12) return null
    let bi = 0, bd = Infinity
    this.regionCenters.forEach((c, i) => {
      const d = cam.distanceTo(c)
      if (d < bd) { bd = d; bi = i }
    })
    return { region: OUTER_REGIONS[bi], center: this.regionCenters[bi], distance: bd }
  }

  nearestNode(cam: THREE.Vector3): { handle: OuterNodeHandle; distance: number } | null {
    if (this.proximity < 0.08) return null
    let best: OuterNodeHandle | null = null
    let bd = Infinity
    for (const h of this.nodes) {
      const d = cam.distanceTo(h.position)
      if (d < bd) { bd = d; best = h }
    }
    return best ? { handle: best, distance: bd } : null
  }

  pickScreen(x: number, y: number, radiusPx: number, camera: THREE.Camera): OuterNode | null {
    if (this.proximity < 0.08) return null
    const w = window.innerWidth
    const h = window.innerHeight
    const v = new THREE.Vector3()
    let best: OuterNode | null = null
    let bestScore = Infinity
    for (const handle of this.nodes) {
      if (!handle.sprite.visible) continue
      v.copy(handle.position).project(camera)
      if (v.z < -1 || v.z > 1) continue
      const sx = (v.x * 0.5 + 0.5) * w
      const sy = (-v.y * 0.5 + 0.5) * h
      const d = Math.hypot(sx - x, sy - y)
      if (d > radiusPx) continue
      const score = d + v.z * 4
      if (score < bestScore) {
        bestScore = score
        best = handle.node
      }
    }
    return best
  }
}
