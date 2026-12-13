// TLDR Every sound effect as data. Add a sound = add an entry; nothing else needs to change.
// entry: { steps | (options)=>steps, channel?, cooldown?, jitter?, priority?, gain?, range? }
// step : see Synth.js. Omitted entry fields fall back to CONFIG.audio.soundDefaults.
// range: max audible distance (px) for world sounds, overriding CONFIG.audio.spatial.maxDistance.

const tone = (freq, endFreq, duration, type, gain, delay = 0, extra = {}) => ({ kind: "tone", freq, endFreq, duration, type, gain, delay, ...extra });
const noise = (duration, gain, delay = 0, filter = null, extra = {}) => ({ kind: "noise", duration, gain, delay, filter, ...extra });
const filt = (type, freq, endFreq = null, q = null) => ({ type, freq, endFreq, q });

const sfx = (steps, meta = {}) => ({ steps, ...meta });
const ui = (steps, meta = {}) => ({ steps, channel: "ui", cooldown: 0.02, ...meta });
const ambient = (steps, meta = {}) => ({ steps, channel: "ambient", ...meta });

const clamp01 = (v) => Math.max(0, Math.min(1, v ?? 0.5));

export const SOUNDS = Object.freeze({
  // ---- Player: movement ----
  jump: sfx([tone(240, 480, 0.11, "square", 0.14)], { jitter: 0.03, cooldown: 0.05 }),
  doubleJump: sfx([tone(380, 760, 0.09, "square", 0.14), tone(560, 1000, 0.1, "triangle", 0.12, 0.05)], { cooldown: 0.05 }),
  wallJump: sfx([noise(0.05, 0.1, 0, filt("bandpass", 1800, null, 2)), tone(300, 620, 0.1, "square", 0.14)], { cooldown: 0.05 }),
  land: sfx([noise(0.07, 0.18, 0, filt("lowpass", 900, 300)), tone(110, 60, 0.07, "sine", 0.2)], { jitter: 0.04, cooldown: 0.06 }),
  slam: sfx([tone(500, 120, 0.18, "sawtooth", 0.2), noise(0.12, 0.1, 0, filt("highpass", 1500))]),
  slamImpact: sfx([noise(0.25, 0.3, 0, filt("lowpass", 1400, 200)), tone(90, 35, 0.25, "sine", 0.4)], { priority: 1 }),
  dash: sfx([noise(0.14, 0.18, 0, filt("bandpass", 600, 3000, 1.2)), tone(300, 900, 0.1, "sawtooth", 0.08)]),
  glide: sfx([noise(0.2, 0.06, 0, filt("bandpass", 1400, 900, 0.8))], { cooldown: 0.1 }),
  focusOn: sfx([tone(600, 150, 0.25, "sine", 0.16)]),
  focusOff: sfx([tone(150, 600, 0.2, "sine", 0.14)]),
  shieldPickup: sfx([tone(520, null, 0.08, "triangle", 0.16), tone(780, 1040, 0.2, "triangle", 0.16, 0.07), tone(1560, null, 0.25, "sine", 0.06, 0.1)]),
  shieldBreak: sfx([noise(0.2, 0.22, 0, filt("highpass", 1500)), tone(900, 200, 0.2, "sawtooth", 0.14)], { priority: 1 }),
  combo: sfx([tone(660, 990, 0.07, "triangle", 0.12)], { cooldown: 0.04 }),
  respawn: sfx([tone(300, 900, 0.18, "sine", 0.14), tone(900, 1200, 0.1, "triangle", 0.1, 0.14)], { priority: 1 }),

  // ---- Player: footsteps (one per surface; see CONFIG.audio.steps) ----
  stepMetal: sfx([noise(0.04, 0.12, 0, filt("bandpass", 1800, 900, 1.5)), tone(140, 90, 0.05, "triangle", 0.1)], { jitter: 0.05, cooldown: 0.08, gain: 0.8 }),
  stepGrate: sfx([noise(0.05, 0.14, 0, filt("bandpass", 2600, 1400, 2)), tone(220, 160, 0.04, "square", 0.05)], { jitter: 0.05, cooldown: 0.08, gain: 0.8 }),
  stepIce: sfx([tone(1400, 900, 0.04, "sine", 0.08), noise(0.03, 0.1, 0, filt("highpass", 4000))], { jitter: 0.08, cooldown: 0.08, gain: 0.8 }),
  stepTech: sfx([tone(520, 380, 0.04, "square", 0.06), noise(0.025, 0.08, 0, filt("highpass", 3000))], { jitter: 0.05, cooldown: 0.08, gain: 0.8 }),
  stepConveyor: sfx([noise(0.05, 0.12, 0, filt("bandpass", 1000, 500, 1)), tone(100, 80, 0.06, "sawtooth", 0.06)], { jitter: 0.05, cooldown: 0.08, gain: 0.8 }),
  stepCrate: sfx([noise(0.05, 0.14, 0, filt("lowpass", 800)), tone(120, 70, 0.06, "triangle", 0.14)], { jitter: 0.05, cooldown: 0.08, gain: 0.8 }),
  orbRoll: sfx([noise(0.08, 0.1, 0, filt("lowpass", 500, 250)), tone(70, 60, 0.08, "sine", 0.1)], { jitter: 0.06, cooldown: 0.1, gain: 0.8 }),

  // ---- Player: orb ----
  transformOrb: sfx([tone(320, 640, 0.09, "triangle", 0.18), tone(640, 160, 0.12, "sine", 0.1, 0.06)]),
  transformBiped: sfx([tone(640, 320, 0.09, "triangle", 0.18), tone(260, 520, 0.1, "square", 0.1, 0.06)]),
  aimStart: sfx([tone(300, 420, 0.06, "sine", 0.1)]),
  aimPull: sfx((options) => [tone(220 + clamp01(options.strength) * 360, null, 0.04, "sine", 0.08)], { cooldown: 0.03 }),
  launch: sfx([tone(520, 180, 0.14, "sawtooth", 0.18), noise(0.1, 0.08, 0, filt("bandpass", 1200, 400, 1))]),
  bounce: sfx([tone(200, 140, 0.06, "triangle", 0.14)], { jitter: 0.06 }),
  impact: sfx([noise(0.12, 0.22), tone(140, 55, 0.12, "sawtooth", 0.2)], { priority: 1 }),

  // ---- Player: death ----
  death: sfx([noise(0.22, 0.24), tone(300, 70, 0.24, "sawtooth", 0.2)], { priority: 2 }),
  deathFall: sfx([tone(600, 60, 0.5, "sine", 0.2), noise(0.2, 0.1, 0.3, filt("lowpass", 700))], { priority: 2 }),
  deathZap: sfx([noise(0.25, 0.25, 0, filt("bandpass", 3000, 800, 1.5)), tone(900, 100, 0.25, "sawtooth", 0.18)], { priority: 2 }),
  deathSaw: sfx([noise(0.2, 0.26, 0, filt("bandpass", 2200, 600, 2)), tone(180, 60, 0.25, "sawtooth", 0.2)], { priority: 2 }),
  deathLava: sfx([noise(0.4, 0.2, 0, filt("lowpass", 900, 200)), tone(200, 50, 0.4, "sawtooth", 0.14)], { priority: 2 }),
  deathTroll: sfx([tone(400, 300, 0.14, "square", 0.18), tone(300, 220, 0.14, "square", 0.18, 0.15), tone(220, 100, 0.3, "square", 0.18, 0.3)], { priority: 2 }),

  // ---- Level objects ----
  checkpoint: sfx([tone(440, null, 0.08, "triangle", 0.18), tone(660, null, 0.12, "triangle", 0.18, 0.07)], { priority: 1 }),
  collectible: sfx([tone(587, null, 0.07, "triangle", 0.18), tone(880, null, 0.14, "triangle", 0.18, 0.06)], { priority: 1 }),
  goal: sfx([tone(523, null, 0.09, "triangle", 0.2), tone(659, null, 0.09, "triangle", 0.2, 0.09), tone(784, null, 0.18, "triangle", 0.22, 0.18)], { priority: 2 }),
  leverOn: sfx([tone(280, 420, 0.08, "square", 0.15), noise(0.03, 0.1, 0, filt("highpass", 2000))]),
  leverOff: sfx([tone(420, 260, 0.08, "square", 0.15), noise(0.03, 0.1, 0, filt("highpass", 2000))]),
  doorOpen: sfx([tone(160, 260, 0.28, "triangle", 0.16), noise(0.28, 0.08, 0, filt("bandpass", 500, 1200, 1))], { range: 320 }),
  doorClose: sfx([noise(0.12, 0.2, 0, filt("lowpass", 900, 300)), tone(140, 70, 0.14, "triangle", 0.2)], { range: 320 }),
  buttonPress: sfx([noise(0.05, 0.15), tone(180, 90, 0.08, "square", 0.2), tone(440, null, 0.05, "triangle", 0.1, 0.05)]),
  panelBreak: sfx([noise(0.3, 0.3, 0, filt("highpass", 600, 200)), tone(140, 40, 0.25, "sawtooth", 0.22), noise(0.18, 0.15, 0.08, filt("bandpass", 3000))], { priority: 1 }),
  pad: sfx([tone(300, 760, 0.14, "square", 0.16)], { jitter: 0.03 }),
  bumperBounce: sfx([tone(240, 620, 0.12, "sine", 0.2), tone(480, 900, 0.1, "triangle", 0.12, 0.03)], { jitter: 0.04 }),
  teleport: sfx([tone(900, 300, 0.1, "sine", 0.18), tone(300, 900, 0.12, "sine", 0.18, 0.09)], { priority: 1 }),
  crumbleWarn: sfx([noise(0.18, 0.12, 0, filt("bandpass", 700, 300, 1))]),
  crumbleFall: sfx([noise(0.4, 0.2, 0, filt("lowpass", 1200, 150)), tone(100, 40, 0.35, "sine", 0.2)]),
  crumbleRestore: sfx([tone(300, 420, 0.1, "triangle", 0.08)], { range: 160 }),
  cratePush: sfx([noise(0.09, 0.12, 0, filt("lowpass", 700, 300)), tone(90, 70, 0.09, "sawtooth", 0.07)], { cooldown: 0.12 }),
  crateLand: sfx([noise(0.1, 0.18, 0, filt("lowpass", 900, 250)), tone(100, 50, 0.1, "sine", 0.2)]),
  terminalBlip: sfx([tone(880, null, 0.04, "square", 0.08), tone(1320, null, 0.05, "square", 0.08, 0.05)], { range: 120 }),
  lockPull: sfx([tone(400, null, 0.06, "square", 0.12), tone(600, null, 0.1, "square", 0.12, 0.06)]),
  lampOn: sfx([noise(0.04, 0.1, 0, filt("highpass", 3000)), tone(1100, 1700, 0.12, "sine", 0.1)], { range: 200 }),
  crystalChime: sfx([tone(1320, null, 0.4, "sine", 0.12), tone(1980, null, 0.5, "sine", 0.08, 0.05)], { range: 200 }),
  jammerZap: sfx([noise(0.12, 0.15, 0, filt("bandpass", 1800, 400, 1.5)), tone(180, 80, 0.12, "sawtooth", 0.1)], { cooldown: 0.25 }),
  goalRun: sfx([tone(200, 600, 0.3, "sawtooth", 0.1)]),

  // ---- Trap and troll objects ----
  spikePop: sfx([noise(0.04, 0.14, 0, filt("highpass", 2500)), tone(900, 300, 0.05, "square", 0.14)], { range: 200 }),
  dropperFall: sfx([noise(0.2, 0.12, 0, filt("lowpass", 600)), tone(150, 90, 0.2, "sawtooth", 0.08)], { range: 260 }),
  hiddenReveal: sfx([tone(200, 500, 0.1, "square", 0.14), noise(0.06, 0.1)], { range: 200 }),
  fakeFloor: sfx([noise(0.12, 0.18, 0, filt("lowpass", 1600, 300)), tone(160, 60, 0.18, "triangle", 0.14)], { range: 200 }),
  baitSprung: sfx([tone(500, 200, 0.12, "square", 0.18), tone(300, 120, 0.18, "square", 0.18, 0.1)], { priority: 1 }),
  secretFound: sfx([tone(523, null, 0.06, "triangle", 0.14), tone(784, null, 0.06, "triangle", 0.14, 0.06), tone(1047, null, 0.16, "triangle", 0.14, 0.12)], { priority: 1 }),
  blinkOn: sfx([tone(500, 800, 0.06, "triangle", 0.08)], { range: 140, cooldown: 0.05 }),
  blinkOff: sfx([tone(800, 400, 0.06, "triangle", 0.08)], { range: 140, cooldown: 0.05 }),

  // ---- Hazards (continuous pulses, ambient channel) ----
  sawWhirr: ambient([noise(0.17, 0.07, 0, filt("bandpass", 2400, 3200, 2.5)), tone(520, 500, 0.17, "sawtooth", 0.03)], { range: 170, cooldown: 0 }),
  laserOn: sfx([tone(300, 1200, 0.12, "sawtooth", 0.12)], { range: 200 }),
  laserOff: sfx([tone(1000, 200, 0.1, "sawtooth", 0.08)], { range: 200 }),
  laserHum: ambient([tone(120, 120, 0.4, "square", 0.04), tone(240, 240, 0.4, "sine", 0.03)], { range: 160, cooldown: 0 }),
  conveyorHum: ambient([noise(0.4, 0.04, 0, filt("lowpass", 400, 300)), tone(70, 70, 0.4, "sawtooth", 0.03)], { range: 130, cooldown: 0 }),
  chaserRumble: ambient([noise(0.5, 0.14, 0, filt("lowpass", 300, 150)), tone(55, 45, 0.5, "sawtooth", 0.1)], { range: 320, cooldown: 0 }),
  lavaBubble: ambient([tone(120, 260, 0.1, "sine", 0.1), noise(0.06, 0.06, 0, filt("lowpass", 600))], { range: 200, jitter: 0.2, cooldown: 0 }),
  windGust: ambient([noise(0.9, 0.08, 0, filt("bandpass", 500, 1200, 0.7), { attack: 0.35 })], { range: 200, cooldown: 0 }),
  teleporterHum: ambient([tone(480, 520, 0.9, "sine", 0.04, 0, { attack: 0.3 }), tone(960, 1040, 0.9, "sine", 0.025, 0, { attack: 0.3 })], { range: 140, cooldown: 0 }),

  // ---- Enemies ----
  droneHum: ambient([tone(180, 190, 0.3, "sawtooth", 0.04, 0, { filter: filt("lowpass", 700) }), tone(360, 380, 0.3, "triangle", 0.025)], { range: 190, cooldown: 0 }),
  rollerRoll: sfx([noise(0.12, 0.1, 0, filt("lowpass", 500, 300)), tone(80, 70, 0.12, "sawtooth", 0.05)], { range: 200, cooldown: 0 }),
  spikerStep: sfx([noise(0.03, 0.1, 0, filt("highpass", 3500)), tone(700, 500, 0.03, "square", 0.04)], { range: 200, cooldown: 0 }),
  bruteStep: sfx([noise(0.1, 0.2, 0, filt("lowpass", 500, 200)), tone(70, 40, 0.12, "sine", 0.3)], { range: 260, cooldown: 0 }),
  enemyStep: sfx([noise(0.05, 0.12, 0, filt("bandpass", 1500, 800, 1.2)), tone(180, 120, 0.05, "triangle", 0.08)], { range: 200, cooldown: 0 }),
  hopperJump: sfx([tone(200, 520, 0.1, "square", 0.1)], { range: 200 }),
  hopperLand: sfx([noise(0.06, 0.12, 0, filt("lowpass", 900)), tone(120, 70, 0.06, "triangle", 0.12)], { range: 200 }),
  chargerAlert: sfx([tone(900, null, 0.07, "square", 0.14), tone(900, null, 0.07, "square", 0.14, 0.12), tone(900, null, 0.07, "square", 0.14, 0.24)], { range: 260, priority: 1 }),
  chargerDash: sfx([noise(0.3, 0.2, 0, filt("bandpass", 700, 2000, 1)), tone(150, 400, 0.3, "sawtooth", 0.12)], { range: 260 }),
  turretCharge: sfx([tone(300, 900, 0.3, "sawtooth", 0.07)], { range: 260 }),
  projectile: sfx([tone(560, 260, 0.07, "square", 0.1)], { range: 280 }),
  projectileHit: sfx([noise(0.06, 0.14, 0, filt("highpass", 2000)), tone(400, 150, 0.06, "square", 0.1)], { range: 200 }),
  enemyDefeat: sfx([noise(0.14, 0.2), tone(420, 840, 0.12, "square", 0.18)], { priority: 1 }),
  droneDefeat: sfx([noise(0.18, 0.22, 0, filt("bandpass", 3000, 500, 1)), tone(800, 100, 0.2, "sawtooth", 0.16)], { priority: 1 }),

  // ---- UI ----
  uiMove: ui([tone(660, null, 0.04, "square", 0.1)]),
  uiConfirm: ui([tone(520, null, 0.05, "square", 0.12), tone(780, null, 0.09, "square", 0.12, 0.05)]),
  uiBack: ui([tone(520, 330, 0.07, "square", 0.1), tone(330, 260, 0.07, "square", 0.08, 0.05)]),
  uiDeny: ui([tone(180, 140, 0.12, "square", 0.14), tone(150, 110, 0.16, "square", 0.14, 0.1)], { cooldown: 0.15 }),
  uiPage: ui([tone(740, 880, 0.05, "triangle", 0.1)]),
  uiPause: ui([tone(600, 300, 0.09, "triangle", 0.14)]),
  uiResume: ui([tone(300, 600, 0.09, "triangle", 0.14)]),
  uiToggle: ui([tone(880, null, 0.05, "triangle", 0.12), tone(1175, null, 0.08, "triangle", 0.12, 0.05)]),
  uiVolume: ui((options) => [tone(300 + clamp01(options.strength) * 600, null, 0.05, "square", 0.1)], { cooldown: 0.04 }),
  uiWarn: ui([tone(220, null, 0.1, "square", 0.14), tone(220, null, 0.1, "square", 0.14, 0.14)], { cooldown: 0.3 }),
  uiReset: ui([noise(0.3, 0.2, 0, filt("lowpass", 1200, 200)), tone(300, 60, 0.3, "sawtooth", 0.16)]),
  uiStart: ui([tone(392, null, 0.08, "triangle", 0.16), tone(523, null, 0.08, "triangle", 0.16, 0.08), tone(784, null, 0.16, "triangle", 0.18, 0.16)], { cooldown: 0.2 }),
});
