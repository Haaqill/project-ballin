// TLDR Builds single-path levels from level-design.mjs, writes JSON + JS modules.
// Usage: node scripts/generate-levels.mjs
import fs from "node:fs";
import { LAYOUT, HAZARDS, LEVELS, NEEDS, FINALE_END, TROLLS, MOVERS, ABILITY_HINTS, CHUNK_HINTS, FILLERS } from "./level-design.mjs";

const T = LAYOUT.tile;
const LEGEND = { ".": "empty", "#": "solid", "^": "spike", "~": "electric" };
const dataUrl = (id) => new URL(`../assets/data/levels/${id}.json`, import.meta.url);
const moduleUrl = (id) => new URL(`../js/${id}.js`, import.meta.url);
const clampGround = (row) => Math.max(LAYOUT.ground.min, Math.min(LAYOUT.ground.max, row));

function makeRng(seed) {
  let s = seed;
  return (n) => {
    s = (s * 48271) % 2147483647;
    return s % n;
  };
}

// Terrain is a list of columns, appended left to right.
function makeTrack() {
  const columns = [];
  const roofs = [];
  const spikes = [];
  const entities = [];
  const track = {
    ground: LAYOUT.ground.start,
    entities,
    spikes,
    get x() { return columns.length; },
    add(type, col, row, props, id) {
      entities.push({ type, id: id ?? `${type.toLowerCase()}_${entities.length}`, x: col * T, y: row * T, ...(props && { props }) });
    },
    // row = null means a bottomless pit
    // roof = last solid row from the top, 0 = open sky
    push(width, row = track.ground, roof = 0) {
      for (let i = 0; i < width; i += 1) {
        columns.push(row);
        roofs.push(roof);
      }
    },
    serialize({ spiked, rng, style = {} }) {
      const c = { ...LAYOUT.ceiling, headroom: style.headroom ?? LAYOUT.ceiling.headroom, spikeEvery: style.spikeEvery ?? LAYOUT.ceiling.spikeEvery };
      let jitter = 0;
      const ceilings = columns.map((_, x) => {
        if (x % c.step === 0) jitter = rng(c.jitter + 1);
        if (roofs[x]) return roofs[x];
        const near = columns.slice(Math.max(0, x - c.window), x + c.window + 1).filter((row) => row !== null);
        const highest = near.length ? Math.min(...near) : LAYOUT.ground.start;
        return Math.max(0, highest - c.headroom - jitter);
      });
      return Array.from({ length: LAYOUT.height }, (_, y) =>
        columns.map((top, x) => {
          if (x === 0 || x === columns.length - 1) return "#";
          if (spiked && y > 0 && !roofs[x] && y === ceilings[x] && x % c.spikeEvery === 0) return "^";
          if (y <= ceilings[x]) return "#";
          if (spikes.includes(x) && y === top - 1) return "^";
          if (top === null) return y >= LAYOUT.pitSpikeRow ? "^" : ".";
          return y >= top ? "#" : ".";
        }).join(""));
    },
  };
  return track;
}

// Full-height forced-mode area starting at the current column.
const zone = (t, mode, widthTiles, offset = 0) =>
  t.add("ModeZone", t.x + offset, 1, { mode, widthTiles, heightTiles: LAYOUT.height - 1 });

const CHUNKS = {
  spikeStrip(t) {
    t.push(1);
    t.push(3, t.ground + 1);
    t.spikes.push(t.x - 3, t.x - 2, t.x - 1);
    t.push(2);
  },
  // two-tile block with spikes right behind it
  hurdle(t) {
    t.push(2);
    t.push(2, t.ground - HAZARDS.step);
    t.push(2, t.ground + 1);
    t.spikes.push(t.x - 2, t.x - 1);
    t.push(2);
  },
  turret(t) {
    t.add("Turret", t.x + 6, t.ground);
    t.push(FILLERS.width);
  },
  drone(t) {
    t.add("Drone", t.x + 4, t.ground - 3);
    t.push(FILLERS.width);
  },
  charger(t) {
    t.add("Charger", t.x + 6, t.ground);
    t.push(FILLERS.width);
  },
  orbTunnel(t) {
    const { length, clearance } = HAZARDS.orbTunnel;
    zone(t, "orb", length + 1);
    t.push(1);
    t.push(length, t.ground, t.ground - clearance - 1);
    t.push(3);
  },
  bipedZone(t, context) {
    const from = t.x;
    const area = t.entities.length;
    zone(t, "biped", 1);
    CHUNKS.pillars(t, context);
    t.entities[area].props.widthTiles = t.x - from;
  },
  smash(t) {
    const { length, clearance, panelAt } = HAZARDS.smash;
    const roof = t.ground - clearance - 1;
    t.add("BreakablePanel", t.x + panelAt, t.ground, { heightTiles: clearance });
    t.push(length, t.ground, roof);
    t.push(3);
  },
  conveyor(t) {
    const { width, speed } = HAZARDS.conveyor;
    t.add("Conveyor", t.x, t.ground, { widthTiles: width, speed });
    t.push(width);
    t.push(2);
  },
  blink(t) {
    const { count, width, space, phaseStep } = HAZARDS.blink;
    for (let i = 0; i < count; i += 1) {
      t.push(space, null);
      t.add("BlinkBlock", t.x, t.ground, { widthTiles: width, phase: i * phaseStep });
      t.push(width, null);
    }
    t.push(space, null);
    t.push(3);
  },
  wind(t) {
    const { width, lift, force } = HAZARDS.wind;
    const top = t.ground - lift;
    t.add("WindZone", t.x, top, { widthTiles: width, heightTiles: LAYOUT.height - top, fy: force });
    t.push(width, null);
    t.push(4);
  },
  // ---- levels 1-10 extras ----
  valley(t) {
    t.push(2);
    t.ground = clampGround(t.ground + 4);
    t.push(5);
    t.ground = clampGround(t.ground - 2);
    t.push(3);
    t.ground = clampGround(t.ground - 2);
    t.push(4);
  },
  spikerPatrol(t) {
    t.add("Spiker", t.x + 4, t.ground);
    t.push(10);
  },
  // low tunnel, roller inside: walk it or sling through
  crawl(t) {
    t.push(2);
    t.add("Roller", t.x + 5, t.ground, { range: 3 });
    t.push(11, t.ground, t.ground - 4);
    t.push(3);
  },
  hopperPack(t) {
    t.add("Hopper", t.x + 2, t.ground, { range: 3 });
    t.add("Hopper", t.x + 9, t.ground, { range: 3, direction: -1, initialDelay: 1.4 });
    t.push(14);
  },
  hopperOne(t) {
    t.add("Hopper", t.x + 3, t.ground, { range: 3 });
    t.push(8);
  },
  // short pit with a crosswind: tail = wide pit pushed along, head = narrow pit pushed back
  gust(t, { rng }) {
    const head = rng(2) === 0;
    const { head: hf, tail: tf, headPit, tailPit } = HAZARDS.gust;
    const pit = head ? headPit : tailPit;
    const top = t.ground - 8;
    t.add("WindZone", t.x, top, { widthTiles: pit + 6, heightTiles: LAYOUT.height - top, fx: head ? hf : tf });
    t.push(3);
    t.push(pit, null);
    t.push(3);
  },
  sawLane(t, { level }) {
    for (let i = 0; i < 3; i += 1) {
      t.push(4);
      t.add("SawBlade", t.x + 2, t.ground - 4, { axis: "y", range: 3, phase: i * 0.33, speed: 55 + Math.min(level, 20) * 2 });
    }
    t.push(5);
  },
  treadmill(t, { level }) {
    t.add("Conveyor", t.x, t.ground, { widthTiles: 8, speed: -55 - Math.min(level, 12) * 1.5 });
    t.push(8);
    t.push(3, null);
    t.push(4);
  },
  bruteGate(t) {
    t.add("Brute", t.x + 6, t.ground, { range: 4, hp: 2 });
    t.push(15);
  },
  crystalGap(t) {
    t.push(2);
    t.add("Crystal", t.x + 4.5, t.ground - 4);
    t.push(8, null);
    t.push(4);
  },
  crumbleBridge(t) {
    t.push(1);
    for (let i = 0; i < 3; i += 1) {
      t.add("CrumblePlatform", t.x, t.ground, { widthTiles: 3 });
      t.push(3, null);
      t.push(2, null);
    }
    t.push(4);
  },
  laserMaze(t) {
    [2, 6, 10].forEach((offset, i) => {
      t.add("LaserGrid", t.x + offset, t.ground - HAZARDS.laser.heightTiles, { ...HAZARDS.laser, active: i % 2 === 0 });
    });
    t.push(14);
  },
  // ---- levels 11-20 ----
  piston(t, { level }) {
    const { lift, drop, width } = HAZARDS.piston;
    const count = level >= 14 ? 3 : 2;
    t.push(2);
    for (let i = 0; i < count; i += 1) {
      t.push(3);
      t.add("Piston", t.x, t.ground - lift, { widthTiles: width, drop, phase: (i * 0.37) % 1, period: Math.max(2.6, 3.4 - (level - 10) * 0.05) });
      t.push(width);
    }
    t.push(3);
  },
  pistonOne(t, { level }) {
    t.push(2);
    t.add("Piston", t.x, t.ground - HAZARDS.piston.lift, { widthTiles: 2, drop: HAZARDS.piston.drop, phase: 0.2, period: 3.4 });
    t.push(6);
  },
  orbiter(t, { level }) {
    t.push(3);
    t.add("Orbiter", t.x + 5, t.ground - 3, { radius: 2.5, speed: Math.min(2.1, 1.3 + (level - 11) * 0.06), count: 2, direction: level % 2 ? 1 : -1 });
    t.push(11);
  },
  seeker(t, { level }) {
    t.add("Seeker", t.x + 6, t.ground - 4, { sight: 6, speed: 30 + Math.min(level, 20) });
    t.push(13);
  },
  seekerOne(t) {
    t.add("Seeker", t.x + 4, t.ground - 4, { sight: 5 });
    t.push(8);
  },
  meteor(t, { level }) {
    const { lift, rock } = HAZARDS.meteor;
    const period = Math.max(2.6, 3.6 - (level - 13) * 0.05);
    t.push(2);
    for (let i = 0; i < 3; i += 1) {
      t.add("Meteor", t.x + 2 + i * 4, t.ground - lift, { fall: lift * T - rock, period, phase: i * 0.34 });
    }
    t.push(14);
  },
  meteorOne(t, { level }) {
    t.add("Meteor", t.x + 3, t.ground - HAZARDS.meteor.lift, { fall: HAZARDS.meteor.lift * T - HAZARDS.meteor.rock, period: 3.4, phase: 0.1 });
    t.push(8);
  },
  // sheer ledge: jump, slam at the top, rebound over it
  reboundLedge(t) {
    const rise = 6;
    if (t.ground - rise < LAYOUT.ground.min) {
      t.ground = LAYOUT.ground.max;
      t.push(4);
    }
    t.push(4);
    t.ground -= rise;
    t.push(6);
    t.ground = clampGround(t.ground + rise);
    t.push(5);
  },
  // portal over a pit nothing else crosses
  portal(t) {
    t.push(2);
    const n = t.entities.length;
    t.add("Teleporter", t.x + 1, t.ground, { target: `teleporter_${n + 1}` }, `teleporter_${n}`);
    t.push(4);
    t.push(9, null);
    t.push(2);
    t.add("Teleporter", t.x + 1, t.ground, { target: `teleporter_${n}` }, `teleporter_${n + 1}`);
    t.push(5);
  },
  // ---- rage bait ----
  // two tiles of cracked "floor" over a pit: gone as soon as you stand on it
  trapFloor(t) {
    t.push(2);
    t.add("FakeFloor", t.x, t.ground, { widthTiles: 2 });
    t.push(2, null);
    t.push(4);
  },
  // a shiny chip hovering over spikes: grabbing it bites
  baitChip(t) {
    t.push(2);
    const start = t.x;
    t.push(3, t.ground + 1);
    t.spikes.push(start, start + 1, start + 2);
    t.add("FakeChip", start + 1, t.ground - 1);
    t.push(4);
  },
  // a checkpoint that is not one; jump over it
  baitCheckpoint(t) {
    t.push(3);
    t.add("FakeCheckpoint", t.x, t.ground);
    t.push(8);
  },
  // ---- moving stage: all pits are bottomless, slabs end flush with the floor ----
  // slab slides when you jump near it; away (+) lands it flush right, toward (-) flush left
  jumpShift(t, { rng, level }) {
    const shift = level >= 14 && rng(2) ? -2 : 2;
    t.push(2);
    t.add("SlidePlatform", t.x + 2, t.ground, { widthTiles: 3, mode: "jump", shift, range: 3.5, speed: 300 });
    t.push(7, null);
    t.push(4);
  },
  jumpVanish(t) {
    t.push(2);
    t.add("JumpVanish", t.x + 1, t.ground, { widthTiles: 2 });
    t.push(5, null);
    t.push(4);
  },
  // stand on it and it drags you back to the start
  stepSlip(t) {
    t.push(2);
    t.add("SlidePlatform", t.x + 2, t.ground, { widthTiles: 3, mode: "step", shift: -2, speed: 150, delay: 0.25 });
    t.push(7, null);
    t.push(4);
  },
  flipBelt(t, { level }) {
    t.add("FlipBelt", t.x, t.ground, { widthTiles: 8, speed: -50 - Math.min(level, 20) });
    t.push(8);
    t.push(3, null);
    t.push(4);
  },
  // slides away, waits, then slides back
  doubleCross(t) {
    t.push(2);
    t.add("SlidePlatform", t.x + 2, t.ground, { widthTiles: 3, mode: "jump", shift: 2, then: -2, thenDelay: 0.9, range: 3.5, speed: 300 });
    t.push(7, null);
    t.push(4);
  },
  // a ferry that starts slow, then speeds up halfway
  ferryRush(t) {
    t.add("SlidePlatform", t.x, t.ground, { widthTiles: 3, mode: "step", shift: 12, speed: 60, delay: 0.5, rush: true });
    t.push(15, null);
    t.push(4);
  },
  shiftStairs(t) {
    for (const shift of [2, -2, 2]) {
      t.push(2);
      t.add("SlidePlatform", t.x + 2, t.ground, { widthTiles: 3, mode: "jump", shift, range: 3.5, speed: 300 });
      t.push(7, null);
    }
    t.push(4);
  },
  gauntletHop(t) {
    CHUNKS.jumpVanish(t);
    CHUNKS.jumpShift(t, { rng: () => 0, level: 0 });
    CHUNKS.stepSlip(t);
  },
  gap(t, { rng, gap }) {
    t.push(2 + rng(gap - 1), null);
    t.push(3);
  },
  stairs(t, { rng }) {
    let direction = rng(2) ? -1 : 1;
    if (t.ground <= LAYOUT.ground.min + HAZARDS.step * 2) direction = 1;
    if (t.ground >= LAYOUT.ground.max - HAZARDS.step) direction = -1;
    for (let i = 0; i < 3; i += 1) {
      t.ground = clampGround(t.ground + direction * HAZARDS.step);
      t.push(3);
    }
  },
  pop(t) {
    t.add("PopSpike", t.x + 1, t.ground);
    t.push(4);
  },
  pillars(t, { rng, gap }) {
    for (let i = 0; i < 3; i += 1) {
      t.push(2 + rng(gap - 2 || 1), null);
      t.ground = clampGround(t.ground + (rng(3) - 1) * HAZARDS.step);
      t.push(HAZARDS.pillarWidth);
    }
    t.push(2);
  },
  roller(t) {
    t.add("Roller", t.x + 4, t.ground, { ...HAZARDS.roller });
    t.push(8);
  },
  wall(t) {
    if (t.ground - HAZARDS.wallRise < LAYOUT.ground.min) {
      t.ground = LAYOUT.ground.max;
      t.push(4);
    }
    t.add("JumpPad", t.x + 1, t.ground);
    t.push(3);
    t.ground -= HAZARDS.wallRise;
    t.push(6);
  },
  crumble(t) {
    t.add("CrumblePlatform", t.x, t.ground, { widthTiles: HAZARDS.crumbleWidth });
    t.push(HAZARDS.crumbleWidth, null);
    t.push(3);
  },
  saw(t) {
    t.add("SawBlade", t.x + 3, t.ground - HAZARDS.saw.lift, { axis: "y", range: HAZARDS.saw.range });
    t.push(7);
  },
  dropper(t) {
    for (const offset of [2, 6]) t.add("Dropper", t.x + offset, t.ground - HAZARDS.dropper.lift);
    t.push(9);
  },
  laser(t) {
    for (const offset of [2, 6]) {
      t.add("LaserGrid", t.x + offset, t.ground - HAZARDS.laser.heightTiles, { ...HAZARDS.laser });
    }
    t.push(9);
  },
};

// New chunks come first so they are always seen, the rest is a seeded mix.
const canBeat = (kind, abilities) => (NEEDS[kind] ?? []).every((a) => abilities.includes(a));

function planChunks(design, pool, rng) {
  const plan = [...design.intro];
  while (plan.length < design.chunks) {
    const options = pool.filter((kind) => kind !== plan.at(-1));
    plan.push(options[rng(options.length)]);
  }
  return plan;
}

function buildLevel(design, index) {
  const id = `level_${String(index + 1).padStart(2, "0")}`;
  const previous = fs.existsSync(dataUrl(id))
    ? JSON.parse(fs.readFileSync(dataUrl(id), "utf8"))
    : { meta: { id, name: design.name, version: 1, tileSize: LAYOUT.tile, theme: design.theme } };
  const rng = makeRng(index * 7919 + 17);
  const pool = LEVELS.slice(0, index + 1).flatMap((level) => level.intro).filter((kind) => canBeat(kind, design.abilities));
  const style = design.style ?? {};
  const trollRng = makeRng(index * 104729 + 3);
  const moveRng = makeRng(index * 15485863 + 11);
  let movesLeft = style.moveCap ?? (index >= MOVERS.from ? MOVERS.cap.base + Math.floor((index - MOVERS.from) / MOVERS.cap.every) : 0);
  let trollsLeft = style.trollCap ?? TROLLS.perLevel.base + Math.floor(index / TROLLS.perLevel.every);
  const trollChance = style.trollChance ?? TROLLS.chance;
  const moveChance = style.moveChance ?? MOVERS.chance.base + (index - MOVERS.from) * MOVERS.chance.perLevel;
  const track = makeTrack();

  track.add("PlayerStart", 2, track.ground);
  const hints = design.abilities.map((a) => ABILITY_HINTS[a]).join(" ");
  if (hints) track.add("Terminal", 4, track.ground, { text: hints });
  track.push(LAYOUT.startWidth);

  let plan = planChunks(design, pool, rng);
  if (design.finale) {
    const core = [...new Set(LEVELS.flatMap((l) => l.intro))].filter((k) => canBeat(k, design.abilities));
    const specials = [...MOVERS.pool.map((m) => m.kind), ...TROLLS.pool.map((b) => b.kind)];
    const wild = [...core, ...specials];
    const body = [];
    core.forEach((kind, n) => {
      body.push(kind);
      if (n % 3 === 2 && specials.length) body.push(specials.shift());
    });
    body.push(...specials);
    while (body.length < design.chunks - FINALE_END.length) {
      const options = wild.filter((k) => k !== body.at(-1));
      body.push(options[moveRng(options.length)]);
    }
    plan = [...body, ...FINALE_END];
  }
  const chipTotal = style.chips ?? LAYOUT.chips + Math.floor(index / 7);
  const chipEvery = Math.floor(plan.length / chipTotal);
  let chips = 0;
  const darkStart = index >= LAYOUT.dark.fromLevel ? Math.floor(plan.length * LAYOUT.dark.at) : -1;
  const darkChunks = style.dark ?? LAYOUT.dark.chunks;
  const shieldEvery = style.shieldEvery ?? LAYOUT.shieldEvery;
  let darkFrom = 0;
  plan.forEach((kind, i) => {
    if (i === darkStart) darkFrom = track.x;
    if (darkStart >= 0 && i === darkStart + darkChunks) {
      track.add("DarkZone", darkFrom, 0, { widthTiles: track.x - darkFrom, heightTiles: LAYOUT.height });
    }
    if (darkStart >= 0 && i >= darkStart && i < darkStart + darkChunks && i % LAYOUT.dark.lampEvery === 0) {
      track.add("Lamp", track.x + 1, track.ground);
    }
    if (i > 0 && i % LAYOUT.checkpointEvery === 0) track.add("Checkpoint", track.x + 1, track.ground);
    if (i % chipEvery === 1 && chips < chipTotal) {
      track.add("Collectible", track.x + 2, track.ground - 2);
      chips += 1;
    }
    if (CHUNK_HINTS[kind] && design.intro.includes(kind) && plan.indexOf(kind) === i) {
      track.add("Terminal", track.x + 2, track.ground, { text: CHUNK_HINTS[kind] });
    }
    if (i % shieldEvery === shieldEvery - 1) track.add("ShieldPickup", track.x + 1, track.ground - 1);
    track.push(LAYOUT.leadIn);
    CHUNKS[kind](track, { rng, gap: design.gap, level: index + 1 });
    const bait = TROLLS.pool.filter((b) => b.from <= index);
    if (index >= TROLLS.from && trollsLeft > 0 && i >= 2 && i < plan.length - 2 && bait.length && trollRng(100) < trollChance) {
      CHUNKS[bait[trollRng(bait.length)].kind](track, { rng: trollRng, gap: design.gap, level: index + 1 });
      trollsLeft -= 1;
    }
    const movers = MOVERS.pool.filter((m) => m.from <= index);
    if (movesLeft > 0 && i >= 2 && i < plan.length - 2 && moveRng(100) < moveChance) {
      CHUNKS[movers[moveRng(movers.length)].kind](track, { rng: moveRng, gap: design.gap, level: index + 1 });
      movesLeft -= 1;
    }
    if (rng(100) < FILLERS.chance.base + index * FILLERS.chance.perLevel) {
      const fillers = FILLERS.pool.filter((f) => f.from <= index && canBeat(f.kind, design.abilities));
      CHUNKS[fillers[rng(fillers.length)].kind](track, { rng, gap: design.gap, level: index + 1 });
    }
  });

  if (index >= TROLLS.fakeGoalFrom && index % 3 === 1) {
    track.push(2);
    track.add("FakeGoal", track.x, track.ground);
    track.push(10);
  }
  track.add("Goal", track.x + 5, track.ground);
  track.push(LAYOUT.endWidth);

  const level = {
    meta: { ...previous.meta, ...(design.name && { name: design.name }), version: 8, abilities: design.abilities },
    size: { w: track.x, h: LAYOUT.height },
    tiles: { legend: LEGEND, rows: track.serialize({ spiked: index >= LAYOUT.ceiling.spikeFromLevel, rng, style }) },
    entities: track.entities,
  };
  const json = JSON.stringify(level, null, 2);
  fs.writeFileSync(dataUrl(id), `${json}\n`);
  fs.writeFileSync(moduleUrl(id), `export default ${json};\n`);
}

LEVELS.forEach(buildLevel);
