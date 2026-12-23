// Tiny synthesized sound for Lantern Bay Grand Prix: no audio files, only WebAudio
// oscillators and filtered noise, started after the first user gesture.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try {
      this.ctx = new AudioContext();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  setEngine(speedRatio, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const target = this.muted || !racing ? 0 : 0.018 + speedRatio * 0.03;
    this.engineGain.gain.setTargetAtTime(target, t, 0.08);
    this.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.08);
  }

  tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  countBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.1);
  }

  pickup() {
    this.tone(660, 0.1, 'triangle', 0.14);
    this.tone(880, 0.1, 'triangle', 0.14, 0.07);
    this.tone(1320, 0.16, 'triangle', 0.12, 0.14);
  }

  coin() {
    this.tone(1560, 0.07, 'sine', 0.08);
    this.tone(2090, 0.12, 'sine', 0.07, 0.05);
  }

  boost() {
    this.tone(220, 0.5, 'sawtooth', 0.1, 0, 880);
  }

  bump() {
    this.tone(120, 0.16, 'square', 0.14, 0, 60);
  }

  spin() {
    this.tone(700, 0.5, 'triangle', 0.12, 0, 140);
  }

  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.14, i * 0.14));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}
