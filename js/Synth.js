import { CONFIG } from "./settings.js";

// TLDR Pure WebAudio voice rendering shared by SFX and music. No state besides a noise-buffer cache.
// tone : {kind:"tone", freq, endFreq?, duration, type, gain, delay?, attack?, detune?, filter?}
// noise: {kind:"noise", duration, gain, delay?, attack?, curve?:"linear"|"exp", filter?}
// filter: {type, freq, endFreq?, q?}

const noiseBuffers = new WeakMap();

export const midiToHz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// TLDR One shared white-noise buffer per context; voices start at a random offset.
function sharedNoise(ctx) {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    const count = Math.floor(ctx.sampleRate * CONFIG.audio.noiseBufferSeconds);
    buffer = ctx.createBuffer(1, count, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < count; i += 1) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

function makeFilter(ctx, spec, start, duration) {
  const filter = ctx.createBiquadFilter();
  filter.type = spec.type;
  filter.frequency.setValueAtTime(spec.freq, start);
  if (spec.endFreq != null) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(CONFIG.audio.toneMinFreq, spec.endFreq), start + duration);
  }
  if (spec.q != null) filter.Q.value = spec.q;
  return filter;
}

// TLDR Chain nodes source -> (filter) -> env -> dest; returns env.
function chain(ctx, source, env, dest, filterSpec, start, duration) {
  if (filterSpec) {
    const filter = makeFilter(ctx, filterSpec, start, duration);
    source.connect(filter);
    filter.connect(env);
  } else {
    source.connect(env);
  }
  env.connect(dest);
}

function playTone(ctx, dest, step, when, rate) {
  const a = CONFIG.audio;
  const s = { ...a.toneDefaults, ...step };
  const start = when + s.delay;
  const attack = Math.min(s.attack ?? a.toneAttack, s.duration * 0.5);
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = s.type;
  osc.frequency.setValueAtTime(s.freq * rate, start);
  if (s.endFreq != null) osc.frequency.exponentialRampToValueAtTime(Math.max(a.toneMinFreq, s.endFreq * rate), start + s.duration);
  if (s.detune) osc.detune.value = s.detune;
  env.gain.setValueAtTime(a.toneFloor, start);
  env.gain.linearRampToValueAtTime(s.gain, start + attack);
  env.gain.exponentialRampToValueAtTime(a.toneFloor, start + s.duration);
  chain(ctx, osc, env, dest, s.filter, start, s.duration);
  osc.start(start);
  osc.stop(start + s.duration + a.toneStopPad);
  return start + s.duration + a.toneStopPad;
}

function playNoise(ctx, dest, step, when) {
  const a = CONFIG.audio;
  const s = { ...a.noiseDefaults, delay: 0, ...step };
  const start = when + s.delay;
  const source = ctx.createBufferSource();
  const env = ctx.createGain();
  const buffer = sharedNoise(ctx);
  source.buffer = buffer;
  const offset = Math.random() * Math.max(0, buffer.duration - s.duration);
  const attack = Math.min(s.attack, s.duration * 0.5);
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(s.gain, start + attack);
  if (s.curve === "exp") env.gain.exponentialRampToValueAtTime(a.toneFloor, start + s.duration);
  else env.gain.linearRampToValueAtTime(0, start + s.duration);
  chain(ctx, source, env, dest, s.filter, start, s.duration);
  source.start(start, offset, s.duration);
  return start + s.duration;
}

// TLDR Schedule one step at `when` (context time); `rate` scales pitch. Returns its end time.
export function playStep(ctx, dest, step, when, rate = 1) {
  return step.kind === "noise" ? playNoise(ctx, dest, step, when) : playTone(ctx, dest, step, when, rate);
}
