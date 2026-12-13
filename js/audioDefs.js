// TLDR Sound recipes + event->sound map as data. Add a sound = add an entry.
// step: {kind:"tone", freq, endFreq?, duration, type, gain, delay?} | {kind:"noise", duration, gain}
import { CONFIG } from "./settings.js";

const tone = (freq, endFreq, duration, type, gain, delay = 0) => ({ kind: "tone", freq, endFreq, duration, type, gain, delay });
const noise = (duration, gain) => ({ kind: "noise", duration, gain });

// TLDR A recipe is a step list, or fn(options) returning one.
export const SOUNDS = Object.freeze({
  jump: [tone(240, 480, 0.11, "square", 0.14)],
  land: [noise(0.05, 0.1)],
  transform: [tone(320, 640, 0.09, "triangle", 0.18)],
  aimPull: (options) => {
    const strength = Math.max(0, Math.min(1, options.strength ?? 0.5));
    return [tone(220 + strength * 360, null, 0.04, "sine", 0.08)];
  },
  launch: [tone(520, 180, 0.14, "sawtooth", 0.18)],
  bounce: [tone(200, 140, 0.06, "triangle", 0.14)],
  impact: [noise(0.12, 0.22), tone(140, 55, 0.12, "sawtooth", 0.2)],
  enemyDefeat: [noise(0.14, 0.2), tone(420, 840, 0.12, "square", 0.18)],
  death: [noise(0.22, 0.24), tone(300, 70, 0.24, "sawtooth", 0.2)],
  checkpoint: [tone(440, null, 0.08, "triangle", 0.18), tone(660, null, 0.12, "triangle", 0.18, 0.07)],
  lever: [tone(280, 420, 0.08, "square", 0.15)],
  door: [tone(160, 240, 0.16, "triangle", 0.16)],
  laser: [tone(720, 360, 0.08, "sawtooth", 0.08)],
  projectile: [tone(560, 260, 0.07, "square", 0.1)],
  collectible: [tone(587, null, 0.07, "triangle", 0.18), tone(880, null, 0.14, "triangle", 0.18, 0.06)],
  pad: [tone(300, 760, 0.14, "square", 0.16)],
  teleport: [tone(900, 300, 0.1, "sine", 0.18), tone(300, 900, 0.12, "sine", 0.18, 0.09)],
  crumble: [noise(0.1, 0.12)],
  goal: [
    tone(523, null, 0.09, "triangle", 0.2),
    tone(659, null, 0.09, "triangle", 0.2, 0.09),
    tone(784, null, 0.18, "triangle", 0.22, 0.18),
  ],
});

// TLDR Map bus event to sound names; fn receives the payload.
export const EVENT_SOUNDS = Object.freeze({
  "mode:changed": () => ["transform"],
  "orb:launched": () => ["launch"],
  "orb:impact": (p) => [(p?.speed ?? 0) >= CONFIG.orb.attackSpeedThreshold ? "impact" : "bounce"],
  "enemy:defeated": () => ["enemyDefeat"],
  "player:died": () => ["death"],
  "checkpoint:activated": () => ["checkpoint"],
  "lever:changed": () => ["lever", "door"],
  "impact-button:activated": () => ["impact", "door"],
  "panel:broken": () => ["impact"],
  "collectible:collected": () => ["collectible"],
  "goal:reached": () => ["goal"],
  "pad:bounced": () => ["pad"],
  "teleport:used": () => ["teleport"],
  "enemy:hit": () => ["impact"],
  "crumble:started": () => ["crumble"],
});
