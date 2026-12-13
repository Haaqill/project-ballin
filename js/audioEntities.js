// TLDR Which level entities make which sounds, by watching their state (no entity code needs to know about audio).
// Add a sound for an entity type = add an entry. Cue kinds (all produce positional sounds at the entity):
//   edge  : read(entity, ctx) -> value; fires rise / fall / change when it goes up / down / differs
//   state : read(entity, ctx) -> value; fires to[value] when the value becomes that key
//   pulse : every `every` seconds while when(entity, ctx) is true (continuous hum/loop feel)
//   travel: every `every` px moved along `axis` while when(entity, ctx) is true (footsteps, rolling)
//   settle: fires when movement along `axis` stops after having moved (landing)
// A sound is a name from audioDefs.js, or {sound, rate, gain}. Dead entities are skipped.
import { aabbOverlap } from "./geometry.js";

const edge = (read, sounds) => ({ kind: "edge", read, ...sounds });
const state = (read, to) => ({ kind: "state", read, to });
const pulse = (every, sound, when = null) => ({ kind: "pulse", every, sound, when });
const travel = (axis, every, sound, when = null) => ({ kind: "travel", axis, every, sound, when });
const settle = (axis, sound, minMove = 0.5) => ({ kind: "settle", axis, sound, minMove });

const bait = [edge((e) => e.sprung, { rise: "baitSprung" })];

export const ENTITY_CUES = Object.freeze({
  // Objects
  Door: [edge((e) => e.open, { rise: "doorOpen", fall: "doorClose" })],
  Crate: [travel("x", 14, "cratePush"), settle("y", "crateLand")],
  CrumblePlatform: [state((e) => e.state, { idle: "crumbleRestore" })],
  Goal: [edge((e) => e.pulled, { rise: "lockPull" })],
  RunGoal: [edge((e) => e.moving, { rise: "goalRun" })],
  ShieldPickup: [edge((e) => e.taken, { rise: "shieldPickup" })],
  Terminal: [edge((e) => e.active, { rise: "terminalBlip" })],
  Teleporter: [pulse(1.1, "teleporterHum")],
  Lamp: [edge((e) => e.lit, { rise: "lampOn" })],
  Crystal: [edge((e) => e.wait > 0, { rise: "crystalChime" })],
  Conveyor: [pulse(0.45, "conveyorHum")],
  BlinkBlock: [edge((e) => e.solid, { rise: "blinkOn", fall: "blinkOff" })],
  WindZone: [pulse(1.0, "windGust")],
  Jammer: [edge((e, c) => c.player.mode === "orb" && aabbOverlap(c.player, e), { rise: "jammerZap" })],

  // Hazards
  SawBlade: [pulse(0.16, "sawWhirr")],
  LaserGrid: [edge((e) => e.active, { rise: "laserOn", fall: "laserOff" }), pulse(0.35, "laserHum", (e) => e.active)],
  Lava: [pulse(0.7, "lavaBubble")],
  PopSpike: [edge((e) => e.timer >= 0, { rise: "spikePop" })],
  Dropper: [edge((e) => e.falling && e.shake >= 0.2, { rise: "dropperFall" })],
  Chaser: [pulse(0.5, "chaserRumble", (e) => e.wait <= 0)],

  // Fakes and secrets
  HiddenBlock: [edge((e) => e.shown, { rise: "hiddenReveal" })],
  FakeFloor: [edge((e) => e.gone, { rise: "fakeFloor" })],
  FakeWall: [edge((e) => e.found, { rise: "secretFound" })],
  FakeChip: bait,
  FakeCheckpoint: bait,
  FakeGoal: bait,

  // Enemies
  Roller: [travel("x", 18, "rollerRoll")],
  Spiker: [travel("x", 12, "spikerStep")],
  Hopper: [edge((e) => e.ground, { rise: "hopperLand", fall: "hopperJump" })],
  Drone: [pulse(0.28, "droneHum")],
  Charger: [
    state((e) => e.state, { windup: "chargerAlert", dash: "chargerDash" }),
    travel("x", 22, "enemyStep", (e) => e.state === "patrol"),
  ],
  Brute: [travel("x", 24, "bruteStep", (e) => e.ground)],
  Turret: [edge((e) => e.fireTimer <= 0.35, { rise: "turretCharge" })],
});

// TLDR Scene-owned projectiles: sound on spawn, and on removal by impact.
export const PROJECTILE_SOUNDS = Object.freeze({ spawn: "projectile", hit: "projectileHit" });
