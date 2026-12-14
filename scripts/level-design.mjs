// TLDR Pure design data: one path, left to right. Tune levels here, no logic.
export const LAYOUT = Object.freeze({
  tile: 16,
  height: 24,
  ground: { start: 18, min: 10, max: 19 },
  startWidth: 8,
  endWidth: 8,
  leadIn: 2,
  // jagged ceiling: headroom tiles above the highest nearby floor
  ceiling: { headroom: 8, jitter: 2, window: 6, step: 3, spikeFromLevel: 2, spikeEvery: 4 },
  pitSpikeRow: 22,
  checkpointEvery: 2,
  chips: 3,
  shieldEvery: 6,
  // unlit stretch: starts at chunk "at" (fraction of the level) and lasts "chunks"
  dark: { fromLevel: 2, at: 0.5, chunks: 3, lampEvery: 1 },
});

export const HAZARDS = Object.freeze({
  step: 2,
  wallRise: 6,
  crumbleWidth: 6,
  pillarWidth: 2,
  saw: { lift: 4, range: 3 },
  laser: { heightTiles: 7, onTime: 1, offTime: 1.3 },
  roller: { range: 3 },
  dropper: { lift: 6 },
  orbTunnel: { length: 9, clearance: 1 },
  smash: { length: 8, clearance: 2, panelAt: 5 },
  conveyor: { width: 8, speed: -55 },
  blink: { count: 3, width: 2, space: 2, phaseStep: 0.6 },
  wind: { width: 8, lift: 4, force: -800 },
  gust: { head: -150, tail: 200, headPit: 3, tailPit: 6 },
  piston: { lift: 6, drop: 5, width: 2 },
  meteor: { lift: 7, rock: 12 },
});

// Each level adds its "intro" chunks to everything introduced before it.
// chunks = level length, gap = widest pit in tiles (max 4 without doublejump).
// style (optional): headroom = tiles of air above the floor (7 cramped .. 11 tower),
// dark = chunks in the unlit stretch, spikeEvery = ceiling spike spacing, shieldEvery.
// name/theme are only used when no level JSON exists yet (levels 11+).
export const LEVELS = Object.freeze([
  // 1-10: the original run, now with one or two extra tricks each
  { intro: ["gap", "pop", "stairs", "pillars", "roller"], chunks: 10, gap: 3, abilities: [] },
  { intro: ["conveyor", "crumble", "saw", "valley"], chunks: 11, gap: 3, abilities: ["slam"] },
  { intro: ["orbTunnel", "blink", "spikerPatrol"], chunks: 12, gap: 3, abilities: ["slam"] },
  { intro: ["bipedZone", "wall", "crawl"], chunks: 13, gap: 4, abilities: ["doublejump", "slam"], style: { headroom: 7 } },
  { intro: ["smash", "wind", "hopperPack"], chunks: 14, gap: 4, abilities: ["doublejump", "slam", "focus"], style: { headroom: 11 } },
  { intro: ["dropper", "gust"], chunks: 15, gap: 4, abilities: ["doublejump", "slam", "focus"] },
  { intro: ["laser", "sawLane"], chunks: 16, gap: 4, abilities: ["doublejump", "glide", "slam", "focus"], style: { headroom: 9 } },
  { intro: ["bruteGate", "treadmill"], chunks: 17, gap: 4, abilities: ["doublejump", "glide", "slam", "focus"], style: { dark: 4 } },
  { intro: ["crystalGap", "crumbleBridge"], chunks: 18, gap: 4, abilities: ["doublejump", "glide", "dash", "slam", "focus"] },
  { intro: ["laserMaze"], chunks: 19, gap: 4, abilities: ["doublejump", "glide", "dash", "walljump", "slam", "focus"] },
  // 11-20: new gimmicks, new loadouts, longer and denser
  { name: "Crusher Hall", theme: "foundry", intro: ["piston"], chunks: 20, gap: 4, abilities: ["doublejump", "glide", "dash", "slam", "focus"], style: { headroom: 8 } },
  { name: "Spin Cycle", theme: "toxic", intro: ["orbiter"], chunks: 21, gap: 4, abilities: ["doublejump", "glide", "dash", "walljump", "slam", "focus"], style: { dark: 4 } },
  { name: "Bounce House", theme: "cryo", intro: ["reboundLedge"], chunks: 22, gap: 4, abilities: ["doublejump", "dash", "slam", "rebound", "focus"], style: { headroom: 10 } },
  { name: "Swarm Season", theme: "void", intro: ["seeker"], chunks: 22, gap: 4, abilities: ["doublejump", "glide", "slam", "rebound", "focus"], style: { headroom: 8, shieldEvery: 5 } },
  { name: "Meteor Shower", theme: "sunset", intro: ["meteor"], chunks: 23, gap: 5, abilities: ["doublejump", "glide", "dash", "slam", "rebound", "focus"], style: { headroom: 9, dark: 4 } },
  { name: "Lightweight", theme: "toxic", intro: ["portal"], chunks: 24, gap: 4, abilities: ["glide", "dash", "walljump", "slam", "rebound", "focus"], style: { headroom: 8, shieldEvery: 5 } },
  { name: "Wormhole", theme: "void", intro: [], chunks: 24, gap: 5, abilities: ["doublejump", "glide", "dash", "walljump", "slam", "rebound", "focus"], style: { headroom: 7, spikeEvery: 3, dark: 5 } },
  { name: "Blink And Burn", theme: "overdrive", intro: [], chunks: 25, gap: 5, abilities: ["doublejump", "glide", "dash", "walljump", "slam", "rebound", "focus"], style: { headroom: 9, spikeEvery: 3, shieldEvery: 5 } },
  { name: "Gauntlet", theme: "sunset", intro: [], chunks: 26, gap: 5, abilities: ["doublejump", "glide", "dash", "walljump", "slam", "rebound", "focus"], style: { headroom: 8, spikeEvery: 3, dark: 5, shieldEvery: 4 } },
  // 20 = final boss: every chunk from levels 1-19, every mover and every trap, then a hard closing cluster
  { name: "Final Boss", theme: "overdrive", finale: true, intro: [], chunks: 58, gap: 5, abilities: ["doublejump", "glide", "dash", "walljump", "slam", "rebound", "focus"], style: { headroom: 8, spikeEvery: 3, dark: 7, shieldEvery: 3, chips: 8, trollChance: 30, trollCap: 9, moveChance: 32, moveCap: 12 } },
]);

// A chunk only enters the mix when the level's loadout can beat it.
// Closing cluster of the finale, hardest hazards back to back.
export const FINALE_END = Object.freeze(["piston", "orbiter", "meteor", "seeker"]);

export const NEEDS = Object.freeze({
  crystalGap: ["dash"],
  reboundLedge: ["slam", "rebound"],
});

// Extra hazard section after a chunk. chance = percent, width in tiles.
// Chance climbs with the level, so early stages breathe and late ones are dense.
export const FILLERS = Object.freeze({
  width: 6,
  chance: { base: 55, perLevel: 2.5 },
  // unlocked from the given level index
  pool: [
    { kind: "spikeStrip", from: 0 },
    { kind: "hurdle", from: 0 },
    { kind: "pop", from: 0 },
    { kind: "drone", from: 0 },
    { kind: "turret", from: 1 },
    { kind: "charger", from: 2 },
    { kind: "saw", from: 2 },
    { kind: "spikerPatrol", from: 3 },
    { kind: "hopperOne", from: 4 },
    { kind: "pistonOne", from: 10 },
    { kind: "seekerOne", from: 13 },
    { kind: "meteorOne", from: 14 },
  ],
});

// Rage bait: rare, fixed and learnable "unexpected moments". Every one is visible
// in hindsight (cracks, red blink) and is skippable by a jump. Own rng, so it
// never reshuffles the rest of a level.
export const TROLLS = Object.freeze({
  from: 2, // level index
  chance: 14, // percent per chunk, after the first 2 and before the last 2
  perLevel: { base: 1, every: 5 }, // cap = base + floor(index / every)
  pool: [
    { kind: "trapFloor", from: 2 },
    { kind: "baitChip", from: 3 },
    { kind: "baitCheckpoint", from: 5 },
  ],
  fakeGoalFrom: 4, // fake exit before the real one on every third level from here
});

// Moving stage (cat-Mario style): floors that shift, vanish or flip when you jump or step.
// Starts at level 11 with one gentle kind and widens every level; own rng.
export const MOVERS = Object.freeze({
  from: 10, // level index
  chance: { base: 12, perLevel: 2 }, // percent per chunk
  cap: { base: 1, every: 2 }, // per level = base + floor((index - from) / every)
  pool: [
    { kind: "jumpShift", from: 10 },
    { kind: "jumpVanish", from: 11 },
    { kind: "stepSlip", from: 12 },
    { kind: "flipBelt", from: 13 },
    { kind: "doubleCross", from: 15 },
    { kind: "ferryRush", from: 16 },
    { kind: "shiftStairs", from: 17 },
    { kind: "gauntletHop", from: 18 },
  ],
});

export const ABILITY_HINTS = Object.freeze({
  doublejump: "Jump again mid-air.",
  glide: "Hold Jump to glide.",
  dash: "Shift to dash.",
  walljump: "Jump off walls.",
  slam: "S in air: slam.",
  focus: "Hold C: slow time.",
  rebound: "Slam onto ground: rebound up.",
});

export const CHUNK_HINTS = Object.freeze({
  conveyor: "Belts push you back.",
  orbTunnel: "Orb zone: drag mouse to sling.",
  bipedZone: "No Orb here. Feet only.",
  smash: "Q for Orb, sling hard to smash.",
  wind: "Updraft. Run into it.",
  blink: "Blue blocks blink. Time it.",
  crawl: "Low ceiling. Mind your head.",
  gust: "Crosswind. Lean into it.",
  crystalGap: "Green crystal refills dash.",
  piston: "Red light: piston coming.",
  orbiter: "Spinners. Wait for the gap.",
  reboundLedge: "Jump, slam, rebound up.",
  seeker: "Seekers chase. Slam or sling them.",
  meteor: "Red beam: rock incoming.",
  portal: "Portal skips the pit.",
});
