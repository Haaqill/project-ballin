import { CONFIG } from "./settings.js";
import { SOUNDS, EVENT_SOUNDS } from "./audioDefs.js";

// TLDR Procedural WebAudio engine: plays recipes from audioDefs.js, mute/volume, unlock on gesture.
export class Audio {
  constructor(bus = null) {
    this.bus = bus;
    this.ctx = null;
    this.masterGain = null;
    this.volume = CONFIG.audio.masterVolume;
    this.muted = CONFIG.audio.muted;
    this.unlocked = false;
    this.unsubscribers = [];
    if (this.bus) this.bindEvents();
  }

  bindEvents() {
    for (const [event, soundsFor] of Object.entries(EVENT_SOUNDS)) {
      this.unsubscribers.push(this.bus.on(event, (payload) => soundsFor(payload).forEach((name) => this.play(name))));
    }
  }

  get active() {
    return Boolean(this.ctx && this.masterGain && !this.muted && CONFIG.audio.enabled);
  }

  unlock() {
    if (!CONFIG.audio.enabled) return;
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    this.unlocked = true;
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && !this.muted) this.masterGain.gain.value = this.volume;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : this.volume;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // TLDR One oscillator with attack/decay envelope; optional exponential pitch glide.
  tone(step) {
    if (!this.active) return;
    const a = CONFIG.audio;
    const { freq, endFreq, duration, type, gain, delay } = { ...a.toneDefaults, ...step };
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq != null) osc.frequency.exponentialRampToValueAtTime(Math.max(a.toneMinFreq, endFreq), now + duration);
    env.gain.setValueAtTime(a.toneFloor, now);
    env.gain.linearRampToValueAtTime(gain, now + a.toneAttack);
    env.gain.exponentialRampToValueAtTime(a.toneFloor, now + duration);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + a.toneStopPad);
  }

  // TLDR White noise burst fading linearly to silence.
  noise(duration = CONFIG.audio.noiseDefaults.duration, gain = CONFIG.audio.noiseDefaults.gain) {
    if (!this.active) return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const env = this.ctx.createGain();
    env.gain.value = gain;
    source.connect(env);
    env.connect(this.masterGain);
    source.start();
  }

  play(effect, options = {}) {
    if (!this.ctx || this.muted || !CONFIG.audio.enabled) return;
    const recipe = SOUNDS[effect];
    if (!recipe) return;
    const steps = typeof recipe === "function" ? recipe(options) : recipe;
    for (const step of steps) {
      if (step.kind === "noise") this.noise(step.duration, step.gain);
      else this.tone(step);
    }
  }

  destroy() {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }
}
