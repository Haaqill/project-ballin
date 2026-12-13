import { CONFIG } from "./settings.js";
import { TRACKS, VOICES, DRUMS, SCALES } from "./musicDefs.js";
import { playStep, midiToHz } from "./Synth.js";

const ACCENT = Object.freeze({ x: 0.75, X: 1, g: 0.4 });
const REST = ".";
const LOOKAHEAD_START = 0.05;
const STOP_PAD = 0.1;

const compiled = new WeakMap();

// TLDR Parse layer pattern strings once per track: drum bars -> char arrays, note bars -> token arrays.
function compile(track) {
  let layers = compiled.get(track);
  if (!layers) {
    layers = track.layers.map((layer) => ({
      ...layer,
      parsed: (layer.bars ?? []).map((bar) => (layer.kind === "drum" ? [...bar.replace(/\s+/g, "")] : bar.trim().split(/\s+/))),
    }));
    compiled.set(track, layers);
  }
  return layers;
}

// TLDR Scale degree (may be negative or above one octave) -> MIDI note.
function degreeToMidi(track, degree) {
  const scale = SCALES[track.scale];
  const size = scale.length;
  const octave = Math.floor(degree / size);
  return track.root + scale[((degree % size) + size) % size] + 12 * octave;
}

// TLDR Plays TRACKS with a lookahead scheduler on the audio clock. update() must be called every frame.
// Signal path per track: run.out -> cutoff filter -> duck gain -> destination (music channel).
export class MusicPlayer {
  constructor(ctx, destination) {
    this.ctx = ctx;
    this.cutoff = ctx.createBiquadFilter();
    this.cutoff.type = "lowpass";
    this.cutoff.frequency.value = CONFIG.audio.music.openCutoff;
    this.duckGain = ctx.createGain();
    this.cutoff.connect(this.duckGain);
    this.duckGain.connect(destination);
    this.current = null;
    this.retiring = [];
    this.duckRelease = null;
  }

  get currentId() {
    return this.current?.id ?? null;
  }

  // TLDR Start a track with a crossfade. Same id still playing = no-op.
  play(id) {
    const cfg = CONFIG.audio.music;
    const track = TRACKS[id];
    if (!cfg.enabled || !track) return;
    if (this.current?.id === id && !this.current.finished) return;
    this.retire(this.current);
    const now = this.ctx.currentTime;
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(cfg.trackGain, now + cfg.fadeIn);
    out.connect(this.cutoff);
    this.current = {
      id,
      track,
      layers: compile(track),
      out,
      step: 0,
      nextTime: now + LOOKAHEAD_START,
      stepSeconds: 60 / track.bpm / (track.stepsPerBeat ?? 4),
      finished: false,
    };
  }

  stop() {
    this.retire(this.current);
    this.current = null;
  }

  retire(run) {
    if (!run) return;
    const now = this.ctx.currentTime;
    const fade = CONFIG.audio.music.fadeOut;
    run.out.gain.cancelScheduledValues(now);
    run.out.gain.setValueAtTime(run.out.gain.value, now);
    run.out.gain.linearRampToValueAtTime(0, now + fade);
    run.stopAt = now + fade + STOP_PAD;
    this.retiring.push(run);
  }

  // TLDR Duck by preset name (CONFIG.audio.music.duck) or release with null.
  duck(name) {
    const now = this.ctx.currentTime;
    const cfg = CONFIG.audio.music;
    const preset = name ? cfg.duck[name] : null;
    const gain = preset ? preset.gain : 1;
    const cutoff = preset ? preset.cutoff : cfg.openCutoff;
    const constant = (preset?.time ?? 0.12) / 3;
    this.duckGain.gain.setTargetAtTime(gain, now, constant);
    this.cutoff.frequency.setTargetAtTime(cutoff, now, constant);
    this.duckRelease = preset?.hold != null ? now + preset.hold : null;
  }

  update() {
    const now = this.ctx.currentTime;
    if (this.duckRelease != null && now >= this.duckRelease) this.duck(null);
    this.retiring = this.retiring.filter((run) => {
      if (now < run.stopAt) return true;
      run.out.disconnect();
      return false;
    });
    const run = this.current;
    if (!run || run.finished) return;
    const cfg = CONFIG.audio.music;
    if (run.nextTime < now - cfg.resyncGap) run.nextTime = now + LOOKAHEAD_START;
    const horizon = now + cfg.lookahead;
    while (!run.finished && run.nextTime < horizon) {
      this.scheduleStep(run);
      run.nextTime += run.stepSeconds;
      run.step += 1;
    }
  }

  scheduleStep(run) {
    const { track } = run;
    const perBar = track.stepsPerBar ?? 16;
    const bar = Math.floor(run.step / perBar);
    if (track.loop === false && bar >= track.progression.length) {
      run.finished = true;
      return;
    }
    const position = run.step % perBar;
    const chordRoot = track.progression[bar % track.progression.length];
    const swing = position % 2 === 1 ? (track.swing ?? 0) * run.stepSeconds : 0;
    const when = run.nextTime + swing;
    for (const layer of run.layers) {
      if (layer.kind === "drum") this.playDrum(run, layer, bar, position, when);
      else if (layer.kind === "notes") this.playNotes(run, layer, bar, position, when, chordRoot);
      else if (position === 0) this.playChord(run, layer, when, chordRoot, perBar);
    }
  }

  playDrum(run, layer, bar, position, when) {
    const pattern = layer.parsed[bar % layer.parsed.length];
    const level = ACCENT[pattern[position]];
    if (level == null) return;
    for (const step of DRUMS[layer.drum]) {
      playStep(this.ctx, run.out, { ...step, gain: step.gain * level * (layer.gain ?? 1) }, when);
    }
  }

  playNotes(run, layer, bar, position, when, chordRoot) {
    const pattern = layer.parsed[bar % layer.parsed.length];
    const token = pattern[position];
    if (token === undefined || token === REST) return;
    const degree = Number(token) + (layer.follow ? chordRoot : 0);
    this.playNote(run, layer, degree, when, layer.len ?? 1);
  }

  playChord(run, layer, when, chordRoot, perBar) {
    const length = layer.len ?? perBar;
    for (const offset of layer.shape) this.playNote(run, layer, offset + (layer.follow ? chordRoot : 0), when, length);
  }

  playNote(run, layer, degree, when, length) {
    const voice = VOICES[layer.voice];
    const midi = degreeToMidi(run.track, degree) + 12 * (layer.octave ?? 0);
    const duration = length * run.stepSeconds * voice.sustain;
    for (const detune of voice.detune ?? [0]) {
      playStep(this.ctx, run.out, {
        kind: "tone",
        freq: midiToHz(midi),
        duration,
        type: voice.type,
        gain: voice.gain * (layer.gain ?? 1),
        attack: voice.attack,
        filter: voice.filter,
        detune,
      }, when);
    }
  }
}
