/**
 * Pure Web Audio API spatial feedback synthesizer.
 * Zero external asset dependencies; gracefully handles browser autoplay policies.
 */
class SpatialAudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private muted = false
  private lastHoverAt = 0

  private ensureContext(): AudioContext | null {
    if (this.muted) return null
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx()
        this.masterGain = this.ctx.createGain()
        this.masterGain.gain.value = 0.24
        this.masterGain.connect(this.ctx.destination)
      } catch {
        return null
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.24, this.ctx.currentTime, 0.03)
    }
  }

  isMuted(): boolean {
    return this.muted
  }

  /**
   * Plays a soft, stereo-panned crystalline chime when hovering over a 3D file star.
   * @param panX Normalized stereo pan [-1 (left) .. +1 (right)]
   * @param pitchNorm Normalized pitch scalar [0..1]
   */
  playHover(panX = 0, pitchNorm = 0.5): void {
    const nowMs = performance.now()
    if (nowMs - this.lastHoverAt < 65) return
    this.lastHoverAt = nowMs

    const ctx = this.ensureContext()
    if (!ctx || !this.masterGain || ctx.state !== 'running') return

    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null

    // Pentatonic-inspired cosmic frequencies
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]
    const idx = Math.min(scale.length - 1, Math.max(0, Math.floor(pitchNorm * scale.length)))
    const freq = scale[idx]

    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, t + 0.08)

    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(0.08, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)

    osc.connect(gain)
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, panX)), t)
      gain.connect(panner)
      panner.connect(this.masterGain)
    } else {
      gain.connect(this.masterGain)
    }

    osc.start(t)
    osc.stop(t + 0.15)
  }

  playSelect(panX = 0): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.masterGain) return
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }

    const t = ctx.currentTime
    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null

    osc1.type = 'triangle'
    osc1.frequency.setValueAtTime(329.63, t)
    osc1.frequency.exponentialRampToValueAtTime(493.88, t + 0.09)

    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(659.25, t)
    osc2.frequency.exponentialRampToValueAtTime(987.77, t + 0.14)

    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(0.16, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)

    osc1.connect(gain)
    osc2.connect(gain)
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, panX)), t)
      gain.connect(panner)
      panner.connect(this.masterGain)
    } else {
      gain.connect(this.masterGain)
    }

    osc1.start(t)
    osc2.start(t)
    osc1.stop(t + 0.25)
    osc2.stop(t + 0.25)
  }

  playModeShift(mode: 'cosmos' | 'blast' | 'complexity' | 'health'): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.masterGain) return

    const t = ctx.currentTime
    const freqs =
      mode === 'blast'
        ? [220, 277.18, 329.63]
        : mode === 'complexity'
          ? [293.66, 369.99, 440]
          : mode === 'health'
            ? [329.63, 415.3, 493.88]
            : [261.63, 329.63, 392.0]

    freqs.forEach((f, idx) => {
      if (!this.masterGain) return
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(f, t + idx * 0.03)
      gain.gain.setValueAtTime(0.0001, t + idx * 0.03)
      gain.gain.linearRampToValueAtTime(0.075, t + idx * 0.03 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.03 + 0.28)
      osc.connect(gain)
      gain.connect(this.masterGain)
      osc.start(t + idx * 0.03)
      osc.stop(t + idx * 0.03 + 0.3)
    })
  }

  playTeleport(): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.masterGain) return

    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()

    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(140, t)
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.22)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(280, t)
    filter.frequency.exponentialRampToValueAtTime(1800, t + 0.22)

    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(0.11, t + 0.04)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)

    osc.start(t)
    osc.stop(t + 0.36)
  }
}

export const spatialAudio = new SpatialAudioEngine()
