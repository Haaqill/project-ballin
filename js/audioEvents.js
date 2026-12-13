// TLDR Which bus events make which sounds / music changes. Add a reaction = add a table entry.
import { CONFIG } from "./settings.js";

const centerOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
// TLDR A cue is a sound name, or {sound, options} for per-play options (at, gain, rate, strength).
const cue = (sound, options = {}) => ({ sound, options });
const atEntity = (entity) => (entity ? { at: centerOf(entity) } : {});

const DEFEAT_BY_TYPE = Object.freeze({ Drone: "droneDefeat" });

const DEATH_SOUNDS = Object.freeze({
  fall: "deathFall",
  hazard: Object.freeze({ laser: "deathZap", electric: "deathZap", saw: "deathSaw", lava: "deathLava", troll: "deathTroll" }),
  fallback: "death",
});

function deathSound(payload) {
  if (!payload) return DEATH_SOUNDS.fallback;
  if (payload.cause === "fall") return DEATH_SOUNDS.fall;
  return DEATH_SOUNDS.hazard[payload.hazard] ?? DEATH_SOUNDS.fallback;
}

// TLDR UI scenes emit `ui:<name>` (see ui.js cue()). name -> sound.
const UI_CUES = Object.freeze({
  move: "uiMove",
  confirm: "uiConfirm",
  back: "uiBack",
  deny: "uiDeny",
  page: "uiPage",
  pause: "uiPause",
  resume: "uiResume",
  warn: "uiWarn",
  reset: "uiReset",
  start: "uiStart",
});

// TLDR event -> (payload, memory) => cues. `memory` is per-director scratch space.
export const EVENT_SOUNDS = Object.freeze({
  "mode:changed": (p) => [p?.mode === "orb" ? "transformOrb" : "transformBiped"],
  "orb:launched": () => ["launch"],
  "orb:impact": (p) => [(p?.speed ?? 0) >= CONFIG.orb.attackSpeedThreshold ? "impact" : "bounce"],
  "enemy:defeated": (p) => [cue(DEFEAT_BY_TYPE[p?.type] ?? "enemyDefeat", atEntity(p?.enemy))],
  "enemy:hit": (p) => [cue("impact", atEntity(p?.enemy))],
  "player:died": (p, memory) => {
    memory.lastDeath = p;
    return [];
  },
  "player:died:accepted": (p, memory) => [deathSound(memory.lastDeath ?? p)],
  "player:respawned": () => ["respawn"],
  "checkpoint:activated": () => ["checkpoint"],
  "lever:changed": (p) => [p?.active ? "leverOn" : "leverOff"],
  "impact-button:activated": () => ["buttonPress"],
  "panel:broken": () => ["panelBreak"],
  "collectible:collected": () => ["collectible"],
  "goal:reached": () => ["goal"],
  "pad:bounced": () => ["pad"],
  "bumper:bounced": () => ["bumperBounce"],
  "teleport:used": () => ["teleport"],
  "crumble:started": () => ["crumbleWarn"],
  "crumble:fell": (p) => [cue("crumbleFall", p?.at ? { at: p.at } : {})],
  ...Object.fromEntries(Object.entries(UI_CUES).map(([name, sound]) => [`ui:${name}`, () => [sound]])),
});

// TLDR event -> (payload, audio) => void. Music routing and ducking; track ids come from CONFIG.audio.music.
export const MUSIC_EVENTS = Object.freeze({
  "scene:changed": (p, audio) => {
    audio.duckMusic(p?.scene === "pause" ? "paused" : null);
    const track = CONFIG.audio.music.sceneTracks[p?.scene];
    if (track) audio.playMusic(track);
  },
  "level:loaded": (p, audio) => {
    const { themeTracks, fallbackTrack } = CONFIG.audio.music;
    audio.playMusic(themeTracks[p?.theme] ?? fallbackTrack);
  },
  "goal:reached": (p, audio) => audio.duckMusic("stinger"),
  "player:died:accepted": (p, audio) => audio.duckMusic("death"),
});
