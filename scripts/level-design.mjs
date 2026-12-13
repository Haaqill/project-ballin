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
});

// Each level adds its "intro" chunk to everything introduced before it.
// chunks = level length, gap = widest pit in tiles.
export const LEVELS = Object.freeze([
  { intro: ["gap", "pop", "stairs", "pillars", "roller"], chunks: 10, gap: 3, abilities: [] },
  { intro: ["conveyor", "crumble", "saw"], chunks: 12, gap: 3, abilities: ["slam"] },
  { intro: ["orbTunnel", "blink"], chunks: 13, gap: 3, abilities: ["slam"] },
  { intro: ["bipedZone", "wall"], chunks: 14, gap: 4, abilities: ["doublejump", "slam"] },
  { intro: ["smash", "wind"], chunks: 15, gap: 4, abilities: ["doublejump", "slam", "focus"] },
  { intro: ["dropper"], chunks: 16, gap: 4, abilities: ["doublejump", "slam", "focus"] },
  { intro: ["laser"], chunks: 17, gap: 4, abilities: ["doublejump", "glide", "slam", "focus"] },
  { intro: [], chunks: 18, gap: 4, abilities: ["doublejump", "glide", "slam", "focus"] },
  { intro: [], chunks: 19, gap: 4, abilities: ["doublejump", "glide", "dash", "slam", "focus"] },
  { intro: [], chunks: 22, gap: 4, abilities: ["doublejump", "glide", "dash", "walljump", "slam", "focus"] },
]);

// Extra hazard section after a chunk. chance = percent, width in tiles.
export const FILLERS = Object.freeze({
  width: 6,
  chance: { base: 100, perLevel: 0 },
  // unlocked from the given level index
  pool: [
    { kind: "spikeStrip", from: 0 },
    { kind: "hurdle", from: 0 },
    { kind: "pop", from: 0 },
    { kind: "drone", from: 0 },
    { kind: "turret", from: 1 },
    { kind: "charger", from: 2 },
    { kind: "saw", from: 2 },
  ],
});

export const ABILITY_HINTS = Object.freeze({
  doublejump: "Jump again mid-air.",
  glide: "Hold Jump to glide.",
  dash: "F to dash.",
  walljump: "Jump off walls.",
  slam: "S in air: slam.",
  focus: "Hold C: slow time.",
});

export const CHUNK_HINTS = Object.freeze({
  conveyor: "Belts push you back.",
  orbTunnel: "Orb zone: drag mouse to sling.",
  bipedZone: "No Orb here. Feet only.",
  smash: "Q for Orb, sling hard to smash.",
  wind: "Updraft. Run into it.",
  blink: "Blue blocks blink. Time it.",
});
