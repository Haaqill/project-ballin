import { CONFIG } from "./settings.js";
import { SOUNDS } from "./audioDefs.js";
import { playStep } from "./Synth.js";
import { MusicPlayer } from "./MusicPlayer.js";
import { AudioDirector } from "./AudioDirector.js";

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// TLDR WebAudio engine. Graph: voices -> channel gain (music/sfx/ui/ambient) -> master gain -> speakers.
// Recipes live in audioDefs.js, music in musicDefs.js, bus reactions in audioEvents.js, all tuning in audioConfig.js.
export class Audio {
  constructor(bus = null, storage = null, { random = Math.random } = {}) {
    this.bus = bus;
    this.storage = storage;
    this.random = random;
    this.ctx = null;
    this.masterGain = null;
    this.channelNodes = {};
    this.music = null;
    this.musicId = null;
    this.duckId = null;
    this.listener = null;
    this.voices = [];
    this.lastPlayed = new Map();
    this.volume = this.loadVolume();
    this.mix = this.loadMix();
    this.muted = CONFIG.audio.muted;
    this.unlocked = false;
    this.director = bus ? new AudioDirector(this, bus) : null;
  }

  // ---- Persistence ----

  // TLDR Saved master volume if valid, else the configured default.
  loadVolume() {
    const raw = this.storage?.getItem(CONFIG.audio.volumeKey);
    const value = raw == null ? NaN : Number(raw);
    return value >= 0 && value <= 1 ? value : CONFIG.audio.masterVolume;
  }

  // TLDR Per-channel {volume, muted}: configured defaults overlaid with the saved mix.
  loadMix() {
    const mix = {};
    let saved = {};
    try {
      saved = JSON.parse(this.storage?.getItem(CONFIG.audio.mixKey) ?? "{}") ?? {};
    } catch {
      saved = {};
    }
    for (const [name, defaults] of Object.entries(CONFIG.audio.channels)) {
      const entry = saved[name] ?? {};
      mix[name] = {
        volume: Number.isFinite(entry.volume) ? clamp(entry.volume, 0, 1) : defaults.volume,
        muted: typeof entry.muted === "boolean" ? entry.muted : defaults.muted,
      };
    }
    return mix;
  }

  persist(key, text) {
    try {
      this.storage?.setItem(key, text);
    } catch {
      // TLDR Storage full or blocked: settings last for this session only.
    }
  }

  // ---- Master and channel controls ----

  // TLDR Move volume by whole steps and remember it.
  // v = v + dir*step, rounded to whole percent
  stepVolume(direction) {
    const step = CONFIG.audio.volumeStep;
    this.setVolume(Math.round((this.volume + direction * step) * 100) / 100);
    this.persist(CONFIG.audio.volumeKey, String(this.volume));
    this.play("uiVolume", { strength: this.volume });
  }

  setVolume(value) {
    this.volume = clamp(value, 0, 1);
    this.applyMaster();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.applyMaster();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    if (!this.muted) this.play("uiToggle");
    return this.muted;
  }

  applyMaster() {
    if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : this.volume;
  }

  setChannelVolume(name, value) {
    if (!this.mix[name]) return;
    this.mix[name].volume = clamp(value, 0, 1);
    this.applyChannel(name);
    this.persist(CONFIG.audio.mixKey, JSON.stringify(this.mix));
  }

  setChannelMuted(name, muted) {
    if (!this.mix[name]) return;
    this.mix[name].muted = Boolean(muted);
    this.applyChannel(name);
    this.persist(CONFIG.audio.mixKey, JSON.stringify(this.mix));
  }

  toggleChannel(name) {
    this.setChannelMuted(name, !this.mix[name]?.muted);
    if (!this.mix[name]?.muted) this.play("uiToggle");
    return Boolean(this.mix[name]?.muted);
  }

  get musicMuted() {
    return Boolean(this.mix.music?.muted);
  }

  applyChannel(name) {
    const node = this.channelNodes[name];
    if (node) node.gain.value = this.mix[name].muted ? 0 : this.mix[name].volume;
  }

  // ---- Lifecycle ----

  get active() {
    return Boolean(this.ctx && this.masterGain && !this.muted && CONFIG.audio.enabled);
  }

  // TLDR Browsers need a user gesture before audio may start. Safe to call repeatedly.
  unlock() {
    if (!CONFIG.audio.enabled) return;
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      for (const name of Object.keys(CONFIG.audio.channels)) {
        const node = this.ctx.createGain();
        node.connect(this.masterGain);
        this.channelNodes[name] = node;
        this.applyChannel(name);
      }
      this.applyMaster();
      this.music = new MusicPlayer(this.ctx, this.channelNodes.music);
      if (this.duckId) this.music.duck(this.duckId);
      if (this.musicId) this.music.play(this.musicId);
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    this.unlocked = true;
  }

  // TLDR Call once per rendered frame: feeds the music scheduler.
  update() {
    this.music?.update();
  }

  // ---- Music ----

  playMusic(id) {
    this.musicId = id;
    this.music?.play(id);
  }

  stopMusic() {
    this.musicId = null;
    this.music?.stop();
  }

  duckMusic(name) {
    this.duckId = name;
    this.music?.duck(name);
  }

  // ---- Sound effects ----

  // TLDR Where world sounds are heard from ({x,y} or null for "everywhere").
  setListener(position) {
    this.listener = position;
  }

  // TLDR {gain, pan} for a world position, or null when it is out of earshot.
  spatialFor(at, range) {
    if (!at || !this.listener) return { gain: 1, pan: 0 };
    const s = CONFIG.audio.spatial;
    const max = range ?? s.maxDistance;
    const distance = Math.hypot(at.x - this.listener.x, at.y - this.listener.y);
    if (distance >= max) return null;
    const gain = (1 - distance / max) ** s.falloff;
    if (gain < s.minGain) return null;
    return { gain, pan: clamp((at.x - this.listener.x) / s.panRange, -1, 1) * s.maxPan };
  }

  // TLDR True when a sound at `at` would be heard (cheap pre-check for callers).
  audibleAt(at, range = null) {
    return this.spatialFor(at, range) !== null;
  }

  // TLDR Play a named recipe. options: {at?, gain?, rate?, strength?, key?}. Returns true if it started.
  // Skipped when muted, in cooldown, out of earshot, or the voice budget is full (low priority only).
  play(name, options = {}) {
    if (!this.active) return false;
    const def = SOUNDS[name];
    if (!def) return false;
    const meta = { ...CONFIG.audio.soundDefaults, ...def };
    const now = this.ctx.currentTime;
    const key = options.key ?? name;
    if (now - (this.lastPlayed.get(key) ?? -Infinity) < meta.cooldown) return false;
    const spatial = this.spatialFor(options.at, meta.range);
    if (!spatial) return false;
    this.voices = this.voices.filter((end) => end > now);
    if (this.voices.length >= CONFIG.audio.maxVoices && meta.priority < 1) return false;

    const destination = this.voiceOutput(meta.channel, meta.gain * (options.gain ?? 1) * spatial.gain, spatial.pan);
    const rate = (options.rate ?? 1) * (1 + (this.random() * 2 - 1) * meta.jitter);
    const steps = typeof def.steps === "function" ? def.steps(options) : def.steps;
    let end = now;
    for (const step of steps) end = Math.max(end, playStep(this.ctx, destination, step, now, rate));
    this.voices.push(end);
    this.lastPlayed.set(key, now);
    return true;
  }

  // TLDR One gain (+ optional stereo pan) per play, feeding the channel.
  voiceOutput(channel, gain, pan) {
    const out = this.ctx.createGain();
    out.gain.value = gain;
    let tail = out;
    if (pan && this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = pan;
      out.connect(panner);
      tail = panner;
    }
    tail.connect(this.channelNodes[channel] ?? this.masterGain);
    return out;
  }

  destroy() {
    this.director?.destroy();
    this.director = null;
  }
}
