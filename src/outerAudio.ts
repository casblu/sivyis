/**
 * Procedural Web Audio cues for the outer sound shell.
 * Short educational demonstrations — not recordings.
 */

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

export class OuterAudio {
  private ctx: AudioContext | null = null
  private dest: AudioNode | null = null
  private noise: AudioBuffer | null = null
  private lastCue = ''
  private lastAt = 0
  muted = false

  attach(ctx: AudioContext, dest: AudioNode): void {
    this.ctx = ctx
    this.dest = dest
    this.noise = makeNoise(ctx)
  }

  setMuted(muted: boolean): void {
    this.muted = muted
  }

  /** Quiet approach cue; throttled so fly-through stays calm. */
  approach(cue: string): void {
    const now = performance.now()
    if (cue === this.lastCue && now - this.lastAt < 2400) return
    this.play(cue, 0.22)
  }

  play(cue: string, gain = 0.55): void {
    if (this.muted || !this.ctx || !this.dest) return
    this.lastCue = cue
    this.lastAt = performance.now()
    const t0 = this.ctx.currentTime + 0.02
    const g = Math.max(0.04, Math.min(0.8, gain))
    switch (cue) {
      case 'heartbeat': this.heartbeat(t0, g); break
      case 'breath': this.breath(t0, g); break
      case 'footsteps': this.footsteps(t0, g); break
      case 'rain': this.rain(t0, g); break
      case 'thunder': this.thunder(t0, g); break
      case 'wind': this.wind(t0, g); break
      case 'birds': this.birds(t0, g); break
      case 'voice': this.voice(t0, g); break
      case 'clap': this.clap(t0, g); break
      case 'stones': this.stones(t0, g); break
      case 'drums': this.drums(t0, g); break
      case 'flute': this.flute(t0, g); break
      case 'chant': this.chant(t0, g); break
      case 'contour': this.melody(t0, g, [60, 62, 64, 67, 69, 67, 64, 62, 60], 0.16); break
      case 'repetition': this.melody(t0, g, [64, 67, 69, 67, 64, 67, 69, 67], 0.14); break
      case 'motif': this.melody(t0, g, [67, 67, 70, 67, 74, 70, 67], 0.15); break
      case 'tension': this.tension(t0, g); break
      case 'call': this.callResponse(t0, g); break
      case 'scales': this.melody(t0, g, [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60], 0.11); break
      case 'modes': this.modes(t0, g); break
      case 'intervals': this.intervals(t0, g); break
      case 'harmony': this.harmony(t0, g); break
      case 'rhythm': this.rhythmDemo(t0, g); break
      case 'overtones': this.overtones(t0, g); break
      case 'pythagoras': this.pythagoras(t0, g); break
      case 'spheres': this.spheres(t0, g); break
      case 'tuning': this.tuning(t0, g); break
      default: this.tone(t0, 440, 0.4, g * 0.4, 'sine')
    }
  }

  private env(gain: GainNode, t0: number, a: number, hold: number, r: number, peak: number): void {
    const p = gain.gain
    p.cancelScheduledValues(t0)
    p.setValueAtTime(0.0001, t0)
    p.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a)
    p.setValueAtTime(Math.max(0.0002, peak), t0 + a + hold)
    p.exponentialRampToValueAtTime(0.0001, t0 + a + hold + r)
  }

  private tone(t0: number, hz: number, dur: number, peak: number, type: OscillatorType, dest?: AudioNode): void {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(hz, t0)
    this.env(g, t0, 0.02, Math.max(0.02, dur - 0.12), 0.1, peak)
    osc.connect(g)
    g.connect(dest ?? this.dest!)
    osc.start(t0)
    osc.stop(t0 + dur + 0.05)
  }

  private burst(t0: number, dur: number, peak: number, hp: number, lp: number): void {
    const ctx = this.ctx!
    if (!this.noise) return
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f1 = ctx.createBiquadFilter()
    f1.type = 'highpass'
    f1.frequency.value = hp
    const f2 = ctx.createBiquadFilter()
    f2.type = 'lowpass'
    f2.frequency.value = lp
    const g = ctx.createGain()
    this.env(g, t0, 0.005, Math.max(0.01, dur * 0.3), dur * 0.7, peak)
    src.connect(f1)
    f1.connect(f2)
    f2.connect(g)
    g.connect(this.dest!)
    src.start(t0)
    src.stop(t0 + dur + 0.05)
  }

  private heartbeat(t0: number, g: number): void {
    const thump = (t: number, hz: number, peak: number) => {
      const ctx = this.ctx!
      const osc = ctx.createOscillator()
      const gn = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(hz, t)
      osc.frequency.exponentialRampToValueAtTime(hz * 0.55, t + 0.12)
      this.env(gn, t, 0.008, 0.04, 0.16, peak)
      osc.connect(gn)
      gn.connect(this.dest!)
      osc.start(t)
      osc.stop(t + 0.28)
    }
    thump(t0, 72, 0.55 * g)
    thump(t0 + 0.18, 58, 0.38 * g)
    thump(t0 + 0.92, 72, 0.5 * g)
    thump(t0 + 1.1, 58, 0.34 * g)
  }

  private breath(t0: number, g: number): void {
    this.burst(t0, 1.1, 0.18 * g, 200, 1400)
    this.burst(t0 + 1.25, 1.3, 0.14 * g, 180, 900)
  }

  private footsteps(t0: number, g: number): void {
    for (let i = 0; i < 6; i++) this.burst(t0 + i * 0.38, 0.09, (i % 2 ? 0.28 : 0.34) * g, 80, 600)
  }

  private rain(t0: number, g: number): void {
    for (let i = 0; i < 28; i++) {
      this.burst(t0 + i * 0.045 + Math.random() * 0.02, 0.04, 0.06 * g, 1800, 7000)
    }
    this.burst(t0, 1.4, 0.08 * g, 1200, 5000)
  }

  private thunder(t0: number, g: number): void {
    this.burst(t0, 0.18, 0.45 * g, 40, 400)
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const gn = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(48, t0)
    osc.frequency.exponentialRampToValueAtTime(28, t0 + 1.6)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 180
    this.env(gn, t0, 0.04, 0.4, 1.3, 0.28 * g)
    osc.connect(f)
    f.connect(gn)
    gn.connect(this.dest!)
    osc.start(t0)
    osc.stop(t0 + 1.9)
  }

  private wind(t0: number, g: number): void {
    const ctx = this.ctx!
    if (!this.noise) return
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.setValueAtTime(420, t0)
    f.frequency.linearRampToValueAtTime(780, t0 + 1.1)
    f.frequency.linearRampToValueAtTime(360, t0 + 2.2)
    f.Q.value = 0.7
    const gn = ctx.createGain()
    this.env(gn, t0, 0.3, 1.4, 0.6, 0.2 * g)
    src.connect(f)
    f.connect(gn)
    gn.connect(this.dest!)
    src.start(t0)
    src.stop(t0 + 2.4)
  }

  private birds(t0: number, g: number): void {
    const chirp = (t: number, a: number, b: number) => {
      const ctx = this.ctx!
      const osc = ctx.createOscillator()
      const gn = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(a, t)
      osc.frequency.exponentialRampToValueAtTime(b, t + 0.09)
      this.env(gn, t, 0.01, 0.04, 0.06, 0.22 * g)
      osc.connect(gn)
      gn.connect(this.dest!)
      osc.start(t)
      osc.stop(t + 0.14)
    }
    chirp(t0, 1800, 2400)
    chirp(t0 + 0.16, 2100, 1600)
    chirp(t0 + 0.42, 1900, 2600)
    chirp(t0 + 0.7, 1500, 2200)
    chirp(t0 + 0.86, 2300, 1700)
  }

  private voice(t0: number, g: number): void {
    // Soft vowel-like formant stack
    const freqs = [220, 440, 660]
    freqs.forEach((hz, i) => this.tone(t0, hz, 1.1, (0.16 - i * 0.04) * g, i === 0 ? 'sine' : 'triangle'))
    this.tone(t0 + 0.15, 246, 0.9, 0.1 * g, 'sine')
  }

  private clap(t0: number, g: number): void {
    for (let i = 0; i < 4; i++) this.burst(t0 + i * 0.28, 0.07, 0.4 * g, 800, 4500)
  }

  private stones(t0: number, g: number): void {
    const ping = (t: number, hz: number) => {
      this.tone(t, hz, 0.45, 0.22 * g, 'sine')
      this.tone(t, hz * 2.71, 0.22, 0.08 * g, 'sine')
    }
    ping(t0, 620)
    ping(t0 + 0.22, 880)
    ping(t0 + 0.5, 540)
  }

  private drums(t0: number, g: number): void {
    const hit = (t: number, hz: number, peak: number) => {
      const ctx = this.ctx!
      const osc = ctx.createOscillator()
      const gn = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(hz, t)
      osc.frequency.exponentialRampToValueAtTime(hz * 0.45, t + 0.18)
      this.env(gn, t, 0.004, 0.03, 0.2, peak)
      osc.connect(gn)
      gn.connect(this.dest!)
      osc.start(t)
      osc.stop(t + 0.28)
      this.burst(t, 0.05, peak * 0.35, 200, 1800)
    }
    hit(t0, 140, 0.5 * g)
    hit(t0 + 0.4, 110, 0.38 * g)
    hit(t0 + 0.8, 140, 0.48 * g)
    hit(t0 + 1.05, 110, 0.32 * g)
    hit(t0 + 1.2, 140, 0.42 * g)
  }

  private flute(t0: number, g: number): void {
    const notes = [67, 69, 71, 72, 71, 69]
    notes.forEach((m, i) => {
      this.tone(t0 + i * 0.22, midiToHz(m), 0.28, 0.18 * g, 'sine')
      this.burst(t0 + i * 0.22, 0.08, 0.04 * g, 2000, 6000)
    })
  }

  private chant(t0: number, g: number): void {
    ;[0, 0.08, -0.06].forEach((det, i) => {
      this.tone(t0, 196 * (1 + det), 1.8, 0.1 * g, i === 0 ? 'sine' : 'triangle')
      this.tone(t0 + 0.9, 220 * (1 + det), 1.2, 0.09 * g, 'sine')
    })
  }

  private melody(t0: number, g: number, midis: number[], step: number): void {
    midis.forEach((m, i) => this.tone(t0 + i * step, midiToHz(m), step * 1.15, 0.2 * g, 'triangle'))
  }

  private tension(t0: number, g: number): void {
    this.melody(t0, g, [60, 64, 67, 71], 0.22)
    this.tone(t0 + 0.95, midiToHz(71), 0.55, 0.22 * g, 'triangle')
    this.tone(t0 + 1.5, midiToHz(72), 0.7, 0.24 * g, 'sine')
    this.tone(t0 + 1.5, midiToHz(67), 0.7, 0.12 * g, 'sine')
    this.tone(t0 + 1.5, midiToHz(64), 0.7, 0.1 * g, 'sine')
  }

  private callResponse(t0: number, g: number): void {
    this.melody(t0, g, [67, 71, 74, 71], 0.18)
    this.melody(t0 + 0.95, g * 0.9, [71, 67, 64, 67, 71], 0.16)
  }

  private modes(t0: number, g: number): void {
    // Dorian then Mixolydian color
    this.melody(t0, g, [62, 64, 65, 67, 69, 71, 72, 74], 0.12)
    this.melody(t0 + 1.15, g * 0.9, [67, 69, 71, 72, 74, 76, 77, 79], 0.12)
  }

  private intervals(t0: number, g: number): void {
    const pair = (t: number, a: number, b: number) => {
      this.tone(t, midiToHz(a), 0.45, 0.18 * g, 'sine')
      this.tone(t + 0.28, midiToHz(b), 0.5, 0.18 * g, 'sine')
    }
    pair(t0, 60, 61)
    pair(t0 + 0.85, 60, 64)
    pair(t0 + 1.7, 60, 67)
    pair(t0 + 2.55, 60, 72)
  }

  private harmony(t0: number, g: number): void {
    const chord = (t: number, ns: number[], dur: number) => {
      ns.forEach((m) => this.tone(t, midiToHz(m), dur, 0.1 * g, 'sine'))
    }
    chord(t0, [60, 64, 67], 0.7)
    chord(t0 + 0.75, [65, 69, 72], 0.7)
    chord(t0 + 1.5, [67, 71, 74], 0.55)
    chord(t0 + 2.1, [60, 64, 67], 0.9)
  }

  private rhythmDemo(t0: number, g: number): void {
    for (let i = 0; i < 8; i++) this.burst(t0 + i * 0.22, 0.05, 0.28 * g, 400, 2400)
    const sync = [0, 0.33, 0.5, 0.83, 1.0, 1.33]
    sync.forEach((s) => this.burst(t0 + 1.9 + s, 0.05, 0.32 * g, 600, 2800))
  }

  private overtones(t0: number, g: number): void {
    const fund = 110
    for (let n = 1; n <= 8; n++) {
      this.tone(t0 + (n - 1) * 0.28, fund * n, 1.6 - n * 0.08, (0.16 / Math.sqrt(n)) * g, 'sine')
    }
  }

  private pythagoras(t0: number, g: number): void {
    const a = 220
    this.tone(t0, a, 0.7, 0.2 * g, 'sine')
    this.tone(t0 + 0.75, a * 1.5, 0.7, 0.2 * g, 'sine') // 3:2
    this.tone(t0 + 1.5, a, 0.9, 0.16 * g, 'sine')
    this.tone(t0 + 1.5, a * 1.5, 0.9, 0.16 * g, 'sine')
    this.tone(t0 + 2.5, a * 2, 0.9, 0.2 * g, 'sine') // 2:1
  }

  private spheres(t0: number, g: number): void {
    const ratios = [1, 9 / 8, 4 / 3, 3 / 2, 2]
    ratios.forEach((r, i) => this.tone(t0 + i * 0.35, 130 * r, 1.8, 0.1 * g, 'sine'))
  }

  private tuning(t0: number, g: number): void {
    const a = 220
    this.tone(t0, a, 0.8, 0.16 * g, 'sine')
    this.tone(t0, a * 1.5, 0.8, 0.16 * g, 'sine')
    const et = a * Math.pow(2, 7 / 12)
    this.tone(t0 + 1.0, a, 0.8, 0.16 * g, 'sine')
    this.tone(t0 + 1.0, et, 0.8, 0.16 * g, 'sine')
    this.tone(t0 + 2.0, a * 1.5, 1.0, 0.14 * g, 'sine')
    this.tone(t0 + 2.0, et, 1.0, 0.14 * g, 'sine')
  }
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const len = ctx.sampleRate * 2
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1
    last = (last + 0.02 * white) / 1.02
    data[i] = last * 3.5
  }
  return buffer
}
