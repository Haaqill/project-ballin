// TLDR Background music as data. Add a track = add an entry to TRACKS and route it in CONFIG.audio.music.
//
// Track: { bpm, root (MIDI of degree 0), scale, progression:[chord root degree per bar], layers, loop?, swing?,
//          stepsPerBeat? (4), stepsPerBar? (16) }
// Layers (all share the bar grid; `bars` cycle when shorter than the progression):
//   drum : { kind:"drum",  drum, bars:["x... .... X... g..."], gain }   x=hit  X=accent  g=ghost  .=rest
//   notes: { kind:"notes", voice, bars:["0 . 2 . ..."],  follow, octave, len, gain }   one token per step, "." rest
//   chord: { kind:"chord", voice, shape:[0,2,4],         follow, octave, len, gain }   sustained on each bar start
//   follow: transpose by the bar's progression degree. octave: shift in octaves. len: note length in steps.

const tone = (freq, endFreq, duration, type, gain, delay = 0) => ({ kind: "tone", freq, endFreq, duration, type, gain, delay });
const noise = (duration, gain, delay = 0, filter = null) => ({ kind: "noise", duration, gain, delay, filter });
const filt = (type, freq, endFreq = null, q = null) => ({ type, freq, endFreq, q });

export const SCALES = Object.freeze({
  minor: Object.freeze([0, 2, 3, 5, 7, 8, 10]),
  major: Object.freeze([0, 2, 4, 5, 7, 9, 11]),
  dorian: Object.freeze([0, 2, 3, 5, 7, 9, 10]),
  phrygian: Object.freeze([0, 1, 3, 5, 7, 8, 10]),
});

// TLDR Melodic voices. sustain scales the note length; detune (cents) stacks one oscillator per entry.
export const VOICES = Object.freeze({
  sub: { type: "sine", gain: 0.3, attack: 0.01, sustain: 0.9 },
  bass: { type: "sawtooth", gain: 0.16, attack: 0.008, sustain: 0.85, filter: filt("lowpass", 520, null, 1) },
  pluck: { type: "triangle", gain: 0.14, attack: 0.004, sustain: 0.8, filter: filt("lowpass", 3200) },
  arp: { type: "square", gain: 0.045, attack: 0.004, sustain: 0.7, filter: filt("lowpass", 3600) },
  lead: { type: "square", gain: 0.06, attack: 0.01, sustain: 0.85, filter: filt("lowpass", 2600) },
  saw: { type: "sawtooth", gain: 0.05, attack: 0.008, sustain: 0.8, detune: [-8, 8], filter: filt("lowpass", 3000) },
  bell: { type: "sine", gain: 0.1, attack: 0.003, sustain: 1.8 },
  pad: { type: "sawtooth", gain: 0.03, attack: 0.45, sustain: 1, detune: [-7, 7], filter: filt("lowpass", 1100) },
  softPad: { type: "triangle", gain: 0.06, attack: 0.5, sustain: 1, detune: [-4, 4] },
});

// TLDR Percussion as SFX step lists (Synth.js format).
export const DRUMS = Object.freeze({
  kick: [tone(140, 42, 0.16, "sine", 0.55)],
  kickSoft: [tone(120, 45, 0.14, "sine", 0.35)],
  snare: [noise(0.13, 0.22, 0, filt("highpass", 1800)), tone(200, 120, 0.08, "triangle", 0.18)],
  clap: [noise(0.02, 0.2, 0, filt("bandpass", 1500, null, 1)), noise(0.1, 0.16, 0.02, filt("bandpass", 1500, null, 1))],
  hat: [noise(0.035, 0.09, 0, filt("highpass", 7000))],
  openHat: [noise(0.16, 0.09, 0, filt("highpass", 6500))],
  tom: [tone(180, 90, 0.14, "sine", 0.3)],
  rim: [tone(1700, null, 0.02, "square", 0.06)],
  clank: [tone(420, 300, 0.06, "square", 0.07), noise(0.05, 0.1, 0, filt("bandpass", 2200, null, 3))],
});

export const TRACKS = Object.freeze({
  menu: {
    bpm: 84, root: 57, scale: "minor", progression: [0, 5, 3, 4],
    layers: [
      { kind: "chord", voice: "softPad", shape: [0, 2, 4, 7], follow: true, octave: -1, gain: 1 },
      { kind: "notes", voice: "pluck", follow: true, octave: 0, len: 2, gain: 0.8, bars: ["0 . 2 . 4 . 2 . 7 . 4 . 2 . 4 ."] },
      { kind: "notes", voice: "sub", follow: true, octave: -2, len: 6, gain: 1, bars: ["0 . . . . . . . 0 . . . . . . ."] },
      { kind: "notes", voice: "bell", follow: false, octave: 1, len: 4, gain: 0.8, bars: [
        "4 . . . 2 . . . 0 . . . . . . .", ". . . . 4 . . . 5 . . . 4 . 2 .",
        "7 . . . 5 . . . 4 . . . . . . .", ". . . . 2 . . . 4 . . . 1 . . .",
      ] },
      { kind: "drum", drum: "kickSoft", gain: 1, bars: ["x....... x......."] },
      { kind: "drum", drum: "hat", gain: 0.7, bars: ["..x...x. ..x...x."] },
    ],
  },
  warehouse: {
    bpm: 108, root: 50, scale: "minor", progression: [0, 3, 5, 4],
    layers: [
      { kind: "drum", drum: "kick", gain: 1, bars: ["x...x...x...x..."] },
      { kind: "drum", drum: "snare", gain: 0.8, bars: ["....X.......X..."] },
      { kind: "drum", drum: "hat", gain: 0.9, bars: ["..x...x...x...xg"] },
      { kind: "notes", voice: "bass", follow: true, octave: -1, len: 2, gain: 1, bars: ["0 . 0 . . 0 . 0 . . 0 . 7 . . ."] },
      { kind: "notes", voice: "arp", follow: true, octave: 1, len: 1, gain: 1, bars: ["0 2 4 2 0 2 4 2 0 2 4 7 4 2 0 2"] },
      { kind: "chord", voice: "pad", shape: [0, 2, 4], follow: true, octave: 0, gain: 1 },
      { kind: "notes", voice: "lead", follow: false, octave: 1, len: 3, gain: 1, bars: [
        "0 . . 2 . . 4 . . . . . . . . .", ". . . . 5 . . 4 . . 2 . . . . .",
        "7 . . 5 . . 4 . . 2 . . . . . .", ". . 2 . . 1 . . 0 . . . . . . .",
      ] },
    ],
  },
  cryo: {
    bpm: 92, root: 52, scale: "dorian", progression: [0, 5, 3, 6],
    layers: [
      { kind: "chord", voice: "softPad", shape: [0, 2, 4, 6], follow: true, octave: 0, gain: 1 },
      { kind: "notes", voice: "bell", follow: true, octave: 1, len: 2, gain: 1, bars: ["0 . . 2 . . 4 . . 7 . . 4 . 2 ."] },
      { kind: "notes", voice: "sub", follow: true, octave: -2, len: 8, gain: 1, bars: ["0 . . . . . . . . . . . . . . ."] },
      { kind: "drum", drum: "kickSoft", gain: 1, bars: ["x....... ..x....."] },
      { kind: "drum", drum: "rim", gain: 1, bars: ["....x... ....x..."] },
      { kind: "drum", drum: "hat", gain: 0.6, bars: [".x.x.x.x .x.x.x.x"] },
      { kind: "notes", voice: "pluck", follow: false, octave: 1, len: 3, gain: 0.9, bars: [
        ". . . . 4 . . . . . 2 . . . . .", "5 . . . . . 4 . . . . . 2 . . .",
        ". . . 7 . . . . 5 . . . . . 4 .", "4 . . . . . 2 . . . 0 . . . . .",
      ] },
    ],
  },
  neon: {
    bpm: 120, root: 57, scale: "minor", progression: [0, 5, 2, 6],
    layers: [
      { kind: "drum", drum: "kick", gain: 1, bars: ["x...x...x...x..."] },
      { kind: "drum", drum: "clap", gain: 0.8, bars: ["....x.......x..."] },
      { kind: "drum", drum: "hat", gain: 0.8, bars: ["..x...x...x...x."] },
      { kind: "drum", drum: "openHat", gain: 0.6, bars: ["..x.......x....."] },
      { kind: "notes", voice: "bass", follow: true, octave: -2, len: 1, gain: 1, bars: ["0 . 0 0 . 0 . 0 0 . 0 . 0 0 . 0"] },
      { kind: "notes", voice: "arp", follow: true, octave: 1, len: 1, gain: 1, bars: ["0 4 7 4 2 4 7 4 0 4 7 9 7 4 2 4"] },
      { kind: "chord", voice: "pad", shape: [0, 2, 4], follow: true, octave: 0, gain: 1 },
      { kind: "notes", voice: "saw", follow: false, octave: 1, len: 3, gain: 1, bars: [
        "4 . . . . . 2 . 0 . . . . . . .", "4 . . 5 . . 4 . . . 2 . . . . .",
        "7 . . . 5 . . . 4 . . . . . . .", "2 . . 4 . . 5 . . . 7 . . . . .",
      ] },
    ],
  },
  foundry: {
    bpm: 100, root: 48, scale: "phrygian", progression: [0, 1, 0, 6],
    layers: [
      { kind: "drum", drum: "kick", gain: 1, bars: ["x..x..x...x.x..."] },
      { kind: "drum", drum: "snare", gain: 0.9, bars: ["....X.......X..."] },
      { kind: "drum", drum: "clank", gain: 0.9, bars: ["..x...x...x...x."] },
      { kind: "drum", drum: "tom", gain: 0.7, bars: ["................", "..............x."] },
      { kind: "notes", voice: "bass", follow: true, octave: -1, len: 2, gain: 1.1, bars: ["0 . . 0 . . 0 . . . 0 . 1 . . ."] },
      { kind: "chord", voice: "pad", shape: [0, 4], follow: true, octave: -1, gain: 1 },
      { kind: "notes", voice: "lead", follow: false, octave: 1, len: 2, gain: 1, bars: [
        "0 . . . 1 . . . 0 . . . . . . .", ". . . . 3 . . 1 . . 0 . . . . .",
        "4 . . . 3 . . . 1 . . . 0 . . .", ". . . 1 . . 0 . . . . . . . . .",
      ] },
    ],
  },
  overdrive: {
    bpm: 138, root: 52, scale: "minor", progression: [0, 0, 5, 6],
    layers: [
      { kind: "drum", drum: "kick", gain: 1, bars: ["x...x...x...x..."] },
      { kind: "drum", drum: "snare", gain: 0.9, bars: ["....X.......X..g"] },
      { kind: "drum", drum: "hat", gain: 0.8, bars: ["xxgxxxgxxxgxxxgx"] },
      { kind: "notes", voice: "bass", follow: true, octave: -2, len: 1, gain: 1, bars: ["0 0 . 0 0 . 0 0 0 0 . 0 0 . 7 0"] },
      { kind: "notes", voice: "arp", follow: true, octave: 1, len: 1, gain: 1, bars: ["0 2 4 7 4 2 0 2 4 7 9 7 4 2 0 2"] },
      { kind: "chord", voice: "pad", shape: [0, 2, 4], follow: true, octave: 0, gain: 1 },
      { kind: "notes", voice: "saw", follow: false, octave: 1, len: 2, gain: 1, bars: [
        "4 . 4 . 5 . 4 . 2 . . . . . . .", "4 . 4 . 7 . 5 . 4 . . . 2 . . .",
        "5 . 5 . 7 . 5 . 4 . . . . . . .", "6 . 6 . 7 . 9 . 7 . 4 . . . . .",
      ] },
    ],
  },
  credits: {
    bpm: 76, root: 60, scale: "major", progression: [0, 4, 5, 3],
    layers: [
      { kind: "chord", voice: "softPad", shape: [0, 2, 4, 7], follow: true, octave: -1, gain: 1 },
      { kind: "notes", voice: "pluck", follow: true, octave: 0, len: 3, gain: 0.8, bars: ["0 . . 2 . . 4 . . 2 . . 4 . . ."] },
      { kind: "notes", voice: "bell", follow: false, octave: 1, len: 4, gain: 0.8, bars: [
        "4 . . . . . 2 . . . 4 . . . . .", "4 . . . 5 . . . 4 . . . 2 . . .",
        "7 . . . . . 5 . . . 4 . . . . .", "5 . . . 4 . . . 2 . . . 0 . . .",
      ] },
      { kind: "notes", voice: "sub", follow: true, octave: -2, len: 8, gain: 1, bars: ["0 . . . . . . . . . . . . . . ."] },
      { kind: "drum", drum: "hat", gain: 0.4, bars: ["..x...x. ..x...x."] },
    ],
  },
  victory: {
    bpm: 124, root: 60, scale: "major", progression: [0, 4], loop: false,
    layers: [
      { kind: "notes", voice: "lead", follow: false, octave: 0, len: 2, gain: 1.2, bars: [
        "0 . 2 . 4 . 7 . . . 7 . 9 . . .", "9 . . . 7 . . . 4 . . . 7 . . .",
      ] },
      { kind: "chord", voice: "softPad", shape: [0, 2, 4], follow: true, octave: -1, gain: 1 },
      { kind: "drum", drum: "kick", gain: 0.9, bars: ["x...x...x...x...", "x..............."] },
      { kind: "drum", drum: "clap", gain: 0.6, bars: ["....x.......x...", "x..............."] },
    ],
  },
  defeat: {
    bpm: 70, root: 57, scale: "minor", progression: [0, 3], loop: false,
    layers: [
      { kind: "notes", voice: "bell", follow: false, octave: 0, len: 4, gain: 1, bars: [
        "4 . . . 2 . . . 0 . . . -1 . . .", "-3 . . . . . . . . . . . . . . .",
      ] },
      { kind: "chord", voice: "softPad", shape: [0, 2, 4], follow: true, octave: -1, gain: 1 },
      { kind: "notes", voice: "sub", follow: true, octave: -2, len: 8, gain: 1, bars: ["0 . . . . . . . . . . . . . . ."] },
    ],
  },
});
