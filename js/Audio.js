import { CONFIG } from "./settings.js";

export class Audio {
  constructor(bus = null) {
    this.bus = bus;
    this.ctx = null;
    this.masterGain = null;
    this.volume = CONFIG.audio.masterVolume;
    this.muted = CONFIG.audio.muted;
    this.unlocked = false;
    this.unsubscribers = [];

    if (this.bus) {
      this.bindEvents();
    }
  }

  bindEvents() {
    this.unsubscribers.push(
      this.bus.on("mode:changed", () => this.play("transform")),
      this.bus.on("orb:launched", () => this.play("launch")),
      this.bus.on("orb:impact", (payload) => {
        if ((payload?.speed ?? 0) >= CONFIG.orb.attackSpeedThreshold) {
          this.play("impact");
        } else {
          this.play("bounce");
        }
      }),
      this.bus.on("enemy:defeated", () => this.play("enemyDefeat")),
      this.bus.on("player:died", () => this.play("death")),
      this.bus.on("checkpoint:activated", () => this.play("checkpoint")),
      this.bus.on("lever:changed", () => {
        this.play("lever");
        this.play("door");
      }),
      this.bus.on("impact-button:activated", () => {
        this.play("impact");
        this.play("door");
      }),
      this.bus.on("panel:broken", () => this.play("impact")),
      this.bus.on("collectible:collected", () => this.play("collectible")),
      this.bus.on("goal:reached", () => this.play("goal")),
    );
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
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && !this.muted) {
      this.masterGain.gain.value = this.volume;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  tone({ freq = 440, endFreq = null, duration = 0.1, type = "square", gain = 0.2, delay = 0 }) {
    if (!this.ctx || !this.masterGain || this.muted || !CONFIG.audio.enabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  noise(duration = 0.12, gain = 0.18) {
    if (!this.ctx || !this.masterGain || this.muted || !CONFIG.audio.enabled) return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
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
    switch (effect) {
      case "jump":
        this.tone({ freq: 240, endFreq: 480, duration: 0.11, type: "square", gain: 0.14 });
        break;
      case "land":
        this.noise(0.05, 0.1);
        break;
      case "transform":
        this.tone({ freq: 320, endFreq: 640, duration: 0.09, type: "triangle", gain: 0.18 });
        break;
      case "aimPull": {
        const strength = Math.max(0, Math.min(1, options.strength ?? 0.5));
        this.tone({ freq: 220 + strength * 360, duration: 0.04, type: "sine", gain: 0.08 });
        break;
      }
      case "launch":
        this.tone({ freq: 520, endFreq: 180, duration: 0.14, type: "sawtooth", gain: 0.18 });
        break;
      case "bounce":
        this.tone({ freq: 200, endFreq: 140, duration: 0.06, type: "triangle", gain: 0.14 });
        break;
      case "impact":
        this.noise(0.12, 0.22);
        this.tone({ freq: 140, endFreq: 55, duration: 0.12, type: "sawtooth", gain: 0.2 });
        break;
      case "enemyDefeat":
        this.noise(0.14, 0.2);
        this.tone({ freq: 420, endFreq: 840, duration: 0.12, type: "square", gain: 0.18 });
        break;
      case "death":
        this.noise(0.22, 0.24);
        this.tone({ freq: 300, endFreq: 70, duration: 0.24, type: "sawtooth", gain: 0.2 });
        break;
      case "checkpoint":
        this.tone({ freq: 440, duration: 0.08, type: "triangle", gain: 0.18, delay: 0 });
        this.tone({ freq: 660, duration: 0.12, type: "triangle", gain: 0.18, delay: 0.07 });
        break;
      case "lever":
        this.tone({ freq: 280, endFreq: 420, duration: 0.08, type: "square", gain: 0.15 });
        break;
      case "door":
        this.tone({ freq: 160, endFreq: 240, duration: 0.16, type: "triangle", gain: 0.16 });
        break;
      case "laser":
        this.tone({ freq: 720, endFreq: 360, duration: 0.08, type: "sawtooth", gain: 0.08 });
        break;
      case "projectile":
        this.tone({ freq: 560, endFreq: 260, duration: 0.07, type: "square", gain: 0.1 });
        break;
      case "collectible":
        this.tone({ freq: 587, duration: 0.07, type: "triangle", gain: 0.18, delay: 0 });
        this.tone({ freq: 880, duration: 0.14, type: "triangle", gain: 0.18, delay: 0.06 });
        break;
      case "goal":
        this.tone({ freq: 523, duration: 0.09, type: "triangle", gain: 0.2, delay: 0 });
        this.tone({ freq: 659, duration: 0.09, type: "triangle", gain: 0.2, delay: 0.09 });
        this.tone({ freq: 784, duration: 0.18, type: "triangle", gain: 0.22, delay: 0.18 });
        break;
      default:
        break;
    }
  }

  destroy() {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
  }
}
