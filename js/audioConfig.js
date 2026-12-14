// TLDR Every audio tunable: engine, mixer channels, spatial falloff, music routing, steps, player cues.
// Merged into CONFIG.audio by settings.js. No audio value lives anywhere else.
export const AUDIO_CONFIG = Object.freeze({
  enabled: true,
  muted: false,

  // Synth envelope constants (shared by SFX and music).
  toneAttack: 0.008,
  toneFloor: 0.001,
  toneMinFreq: 20,
  toneStopPad: 0.01,
  toneDefaults: Object.freeze({ freq: 440, endFreq: null, duration: 0.1, type: "square", gain: 0.2, delay: 0 }),
  noiseDefaults: Object.freeze({ duration: 0.12, gain: 0.18, attack: 0.002, curve: "linear" }),
  noiseBufferSeconds: 2,

  // Master volume (what the - / = keys change) and persistence.
  masterVolume: 0.35,
  volumeStep: 0.1,
  volumeKey: "unitb.volume.v1",
  mixKey: "unitb.audio.mix.v1",

  // Mixer channels. volume 0..1 is the default; the player's saved mix overrides it.
  channels: Object.freeze({
    music: Object.freeze({ volume: 0.55, muted: false }),
    sfx: Object.freeze({ volume: 1, muted: false }),
    ui: Object.freeze({ volume: 0.8, muted: false }),
    ambient: Object.freeze({ volume: 0.55, muted: false }),
  }),

  // Applied to every sound entry that omits a field. See audioDefs.js.
  soundDefaults: Object.freeze({ channel: "sfx", cooldown: 0.03, jitter: 0, priority: 0, gain: 1, range: null }),
  maxVoices: 40,

  // World sounds fade with distance to the listener (the player) and pan by x offset.
  spatial: Object.freeze({ maxDistance: 240, falloff: 1.4, panRange: 160, maxPan: 0.8, minGain: 0.02 }),

  music: Object.freeze({
    enabled: true,
    lookahead: 0.25,
    resyncGap: 0.1,
    fadeIn: 1.2,
    fadeOut: 0.9,
    trackGain: 1,
    openCutoff: 18000,
    // Scene id -> track id. Scenes not listed keep the current track.
    sceneTracks: Object.freeze({ menu: "menu", levels: "menu", credits: "credits", win: "victory", lose: "defeat" }),
    // Level meta.theme -> track id. fallbackTrack covers unknown themes.
    themeTracks: Object.freeze({
      warehouse: "warehouse",
      cryo: "cryo",
      neon: "neon",
      foundry: "foundry",
      overdrive: "overdrive",
      toxic: "foundry",
      sunset: "neon",
      void: "overdrive",
    }),
    fallbackTrack: "warehouse",
    // Named duck presets: music level multiplier, lowpass cutoff (Hz), ramp time (s), optional auto-release hold (s).
    duck: Object.freeze({
      paused: Object.freeze({ gain: 0.35, cutoff: 700, time: 0.12, hold: null }),
      stinger: Object.freeze({ gain: 0.2, cutoff: 3000, time: 0.05, hold: 1.4 }),
      death: Object.freeze({ gain: 0.3, cutoff: 1200, time: 0.05, hold: 0.9 }),
    }),
  }),

  // Footsteps: one step per `stride` px travelled while grounded.
  steps: Object.freeze({
    minSpeed: 20,
    stride: Object.freeze({ biped: 26, orb: 30 }),
    footRate: Object.freeze([0.94, 1.06]),
    defaultSurface: "metal",
    // level meta.theme -> floor surface
    themeSurface: Object.freeze({ warehouse: "metal", cryo: "ice", neon: "tech", foundry: "grate", overdrive: "grate" }),
    // entity type under the feet -> surface (wins over theme)
    entitySurface: Object.freeze({ Conveyor: "conveyor", Crate: "crate", CrumblePlatform: "grate", BlinkBlock: "tech" }),
    // surface -> sound name (audioDefs.js)
    sounds: Object.freeze({
      metal: "stepMetal",
      grate: "stepGrate",
      ice: "stepIce",
      tech: "stepTech",
      conveyor: "stepConveyor",
      crate: "stepCrate",
    }),
    orbRollSound: "orbRoll",
    feetTolerance: 2,
  }),

  // Player state cues (PlayerAudio.js).
  player: Object.freeze({
    jumpGroundGrace: 0.14,
    landMinSpeed: 120,
    landMaxSpeed: 420,
    landMinGain: 0.35,
    glidePulse: 0.22,
    aimPulse: 0.07,
    aimMinMove: 1,
    comboRateStep: 0.07,
    comboRateMaxSteps: 8,
  }),

  // Entity observer (EntityAudio.js).
  world: Object.freeze({
    interval: 1 / 30,
  }),
});
