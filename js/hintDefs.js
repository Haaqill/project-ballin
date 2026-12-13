// TLDR Contextual tooltips. First matching, not-yet-learned entry is shown.
// when(s) = the situation calls for it, done(s) = the player has performed it.
import { CONFIG } from "./settings.js";
import { HINT } from "./uiConfig.js";

const near = (s, types) => s.level.dynamicEntities.some((e) =>
  types.includes(e.type) && !e.dead && !e.broken &&
  Math.abs(e.x - s.player.x) < HINT.nearTiles * CONFIG.physics.tileSize);
const has = (s, name) => s.player.abilities.includes(name);
const biped = (s) => s.player.mode === "biped";
const airborne = (s) => biped(s) && !s.player.ground;

export const HINTS = Object.freeze([
  { id: "smash", key: "Q", text: "orb", when: (s) => biped(s) && near(s, ["BreakablePanel"]), done: (s) => !biped(s) },
  { id: "sling", key: "DRAG", text: "sling", when: (s) => !biped(s) && s.player.charges > 0, done: (s) => s.player.charges < CONFIG.orb.maxCharges },
  { id: "unorb", key: "Q", text: "stand", when: (s) => !biped(s) && s.player.resting && !s.player.zoneMode, done: biped },
  { id: "slam", key: "S", text: "slam", when: (s) => has(s, "slam") && airborne(s) && near(s, ["Roller", "Charger", "Turret"]), done: (s) => s.player.slamming },
  { id: "doublejump", key: "JUMP", text: "again", when: (s) => has(s, "doublejump") && airborne(s) && s.player.vy > 0, done: (s) => airborne(s) && s.player.airJumps < CONFIG.movement.airJumps },
  { id: "glide", key: "HOLD JUMP", text: "glide", when: (s) => has(s, "glide") && airborne(s) && s.player.vy > HINT.fastFall, done: (s) => airborne(s) && s.player.vy === CONFIG.movement.glideFallSpeed },
  { id: "dash", key: "F", text: "dash", when: (s) => has(s, "dash") && airborne(s), done: (s) => s.player.dashTimer > 0 },
  { id: "focus", key: "HOLD C", text: "slow", when: (s) => has(s, "focus") && near(s, ["LaserGrid", "SawBlade", "Dropper"]), done: (s) => s.player.focusing },
  { id: "move", key: "A D", text: "move", when: biped, done: (s) => Math.abs(s.player.vx) > 0 },
  { id: "jump", key: "SPACE", text: "jump", when: biped, done: (s) => s.player.justJumped },
]);
