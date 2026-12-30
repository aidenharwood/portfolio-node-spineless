/** Every sound is made here out of noise and sine waves */
export class Sound {
  private ctx: AudioContext | null = null
  private out!: GainNode
  private music!: GainNode
  private noise!: AudioBuffer
  private spray: GainNode | null = null
  private nextNote = 0
  private nextChirp = 0
  private bar = 0
  muted = localStorage.getItem('spineless-muted') === '1'

  /** Browsers only allow sound after a click */
  start() {
    if (this.ctx) { void this.ctx.resume(); return }
    const c = (this.ctx = new AudioContext())
    this.out = c.createGain()
    this.out.gain.value = this.muted ? 0 : 0.8
    const squash = c.createDynamicsCompressor()
    this.out.connect(squash).connect(c.destination)
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1

    this.music = c.createGain()
    this.music.gain.value = 0.32
    const echo = c.createDelay(1), back = c.createGain(), soft = c.createBiquadFilter()
    echo.delayTime.value = 0.42
    back.gain.value = 0.38
    soft.type = 'lowpass'
    soft.frequency.value = 1500
    this.music.connect(this.out)
    this.music.connect(echo).connect(soft).connect(back).connect(echo)
    back.connect(this.out)

    // The room: a fridge somewhere, and the pump for nothing in particular
    const hum = c.createBufferSource(), low = c.createBiquadFilter(), level = c.createGain()
    hum.buffer = this.noise
    hum.loop = true
    low.type = 'lowpass'
    low.frequency.value = 170
    level.gain.value = 0.05
    hum.connect(low).connect(level).connect(this.out)
    hum.start()
    this.nextNote = c.currentTime + 1.5
  }

  mute(on: boolean) {
    this.muted = on
    localStorage.setItem('spineless-muted', on ? '1' : '0')
    if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 0.8, this.ctx.currentTime, 0.05)
  }

  private tone(f: number, at: number, long: number, gain: number, type: OscillatorType = 'sine', to = f, into: AudioNode = this.out) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, at)
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(gain, at + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, at + long)
    o.connect(g).connect(into)
    o.start(at)
    o.stop(at + long + 0.05)
  }
  private hiss(at: number, long: number, gain: number, f: number, q = 1, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx!, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain()
    s.buffer = this.noise
    b.type = type
    b.frequency.value = f
    b.Q.value = q
    g.gain.setValueAtTime(gain, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + long)
    s.connect(b).connect(g).connect(this.out)
    s.start(at, Math.random())
    s.stop(at + long + 0.02)
  }

  play(name: 'click' | 'catch' | 'crunch' | 'post' | 'cash' | 'pop' | 'hatch' | 'moult' | 'hiss' | 'shutter' | 'note' | 'scoop' | 'drop' | 'brush' | 'open') {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime
    switch (name) {
      case 'click': this.hiss(t, 0.03, 0.12, 2600, 2); break
      case 'open': this.hiss(t, 0.09, 0.08, 900, 1); this.tone(330, t, 0.12, 0.05); break
      case 'catch': this.hiss(t, 0.07, 0.35, 1400, 1.5); this.tone(180, t, 0.09, 0.2, 'triangle', 70); break
      case 'crunch': for (let i = 0; i < 6; i++) this.hiss(t + i * 0.11, 0.05, 0.2, 1800 + Math.random() * 900, 3); break
      case 'post': this.hiss(t, 0.12, 0.2, 700, 1); this.tone(140, t + 0.1, 0.12, 0.2, 'triangle', 80); break
      case 'cash': [1318, 1760].forEach((f, i) => this.tone(f, t + i * 0.07, 0.35, 0.09, 'triangle')); break
      case 'pop': this.tone(420, t, 0.08, 0.16, 'sine', 900); break
      case 'hatch': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, t + i * 0.09, 0.4, 0.08, 'sine')); break
      case 'moult': for (let i = 0; i < 9; i++) this.hiss(t + i * 0.09 + Math.random() * 0.04, 0.05, 0.11, 3200, 4); this.tone(392, t + 0.6, 0.9, 0.08); this.tone(587, t + 0.75, 1, 0.08); break
      case 'hiss': this.hiss(t, 0.5, 0.2, 4200, 0.8); break
      case 'shutter': this.hiss(t, 0.03, 0.4, 3000, 1); this.hiss(t + 0.07, 0.05, 0.3, 1900, 1); break
      case 'note': [659, 880, 1108].forEach((f, i) => this.tone(f, t + 0.12 + i * 0.08, 0.5, 0.09, 'triangle')); break
      case 'scoop': this.hiss(t, 0.16, 0.18, 1100, 0.7); break
      case 'drop': this.hiss(t, 0.06, 0.14, 500, 1); this.tone(260, t, 0.07, 0.1, 'sine', 120); break
      case 'brush': this.hiss(t, 0.2, 0.08, 2400, 0.6); break
    }
  }

  /** The spray bottle, for as long as it's held */
  misting(on: boolean) {
    if (!this.ctx) return
    if (!this.spray) {
      const s = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter()
      s.buffer = this.noise
      s.loop = true
      b.type = 'highpass'
      b.frequency.value = 3400
      this.spray = this.ctx.createGain()
      this.spray.gain.value = 0
      s.connect(b).connect(this.spray).connect(this.out)
      s.start()
    }
    this.spray.gain.setTargetAtTime(on ? 0.13 : 0, this.ctx.currentTime, 0.03)
  }

  /** Keeps the tune and the crickets going. `chirps` is how many crickets are awake. */
  tick(night: boolean, chirps: number) {
    const c = this.ctx
    if (!c || this.muted || c.state !== 'running') return
    if (c.currentTime > this.nextNote) {
      // A thumb piano, in no hurry, going round four chords
      const scale = night ? [196, 233.1, 261.6, 293.7, 349.2, 392, 466.2] : [220, 246.9, 277.2, 329.6, 370, 440, 493.9, 554.4]
      const root = [0, 3, 1, 4][Math.floor(this.bar / 8) % 4]!
      const beat = night ? 0.52 : 0.4
      const f = scale[(root + [0, 2, 4, 2, 5, 4, 2, 1][this.bar % 8]!) % scale.length]!
      if (Math.random() < (this.bar % 4 === 0 ? 0.95 : 0.42)) { this.tone(f, c.currentTime + 0.02, 1.5, 0.12, 'sine', f, this.music); this.tone(f * 3.01, c.currentTime + 0.02, 0.18, 0.03, 'sine', f * 3.01, this.music) }
      if (this.bar % 16 === 0) this.tone(scale[root]! / 2, c.currentTime + 0.02, 3.6, 0.13, 'triangle', scale[root]! / 2, this.music)
      this.bar++
      this.nextNote = Math.max(c.currentTime, this.nextNote) + beat * (Math.random() < 0.08 ? 3 : 1)
    }
    if (chirps && c.currentTime > this.nextChirp) {
      const f = 4100 + Math.random() * 300
      for (let i = 0; i < 3; i++) this.tone(f, c.currentTime + i * 0.055, 0.045, 0.014, 'sine')
      this.nextChirp = c.currentTime + (0.7 + Math.random() * 2.4) / Math.min(4, chirps)
    }
  }
}
