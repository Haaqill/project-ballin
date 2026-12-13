// TLDR Builds single-path levels from level-design.mjs, writes JSON + JS modules.
// Usage: node scripts/generate-levels.mjs
import fs from "node:fs";
import { LAYOUT, HAZARDS, LEVELS, ABILITY_HINTS, CHUNK_HINTS, FILLERS } from "./level-design.mjs";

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
    add(type, col, row, props) {
      entities.push({ type, id: `${type.toLowerCase()}_${entities.length}`, x: col * T, y: row * T, ...(props && { props }) });
    },
    // row = null means a bottomless pit
    // roof = last solid row from the top, 0 = open sky
    push(width, row = track.ground, roof = 0) {
      for (let i = 0; i < width; i += 1) {
        columns.push(row);
        roofs.push(roof);
      }
    },
    serialize({ spiked, rng }) {
      const c = LAYOUT.ceiling;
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
  const previous = JSON.parse(fs.readFileSync(dataUrl(id), "utf8"));
  const rng = makeRng(index * 7919 + 17);
  const pool = LEVELS.slice(0, index + 1).flatMap((level) => level.intro);
  const track = makeTrack();

  track.add("PlayerStart", 2, track.ground);
  const hints = design.abilities.map((a) => ABILITY_HINTS[a]).join(" ");
  if (hints) track.add("Terminal", 4, track.ground, { text: hints });
  track.push(LAYOUT.startWidth);

  const plan = planChunks(design, pool, rng);
  const chipEvery = Math.floor(plan.length / LAYOUT.chips);
  let chips = 0;
  const darkStart = index >= LAYOUT.dark.fromLevel ? Math.floor(plan.length * LAYOUT.dark.at) : -1;
  let darkFrom = 0;
  plan.forEach((kind, i) => {
    if (i === darkStart) darkFrom = track.x;
    if (darkStart >= 0 && i === darkStart + LAYOUT.dark.chunks) {
      track.add("DarkZone", darkFrom, 0, { widthTiles: track.x - darkFrom, heightTiles: LAYOUT.height });
    }
    if (darkStart >= 0 && i >= darkStart && i < darkStart + LAYOUT.dark.chunks && i % LAYOUT.dark.lampEvery === 0) {
      track.add("Lamp", track.x + 1, track.ground);
    }
    if (i > 0 && i % LAYOUT.checkpointEvery === 0) track.add("Checkpoint", track.x + 1, track.ground);
    if (i % chipEvery === 1 && chips < LAYOUT.chips) {
      track.add("Collectible", track.x + 2, track.ground - 2);
      chips += 1;
    }
    if (CHUNK_HINTS[kind] && design.intro.includes(kind) && plan.indexOf(kind) === i) {
      track.add("Terminal", track.x + 2, track.ground, { text: CHUNK_HINTS[kind] });
    }
    if (i % LAYOUT.shieldEvery === LAYOUT.shieldEvery - 1) track.add("ShieldPickup", track.x + 1, track.ground - 1);
    track.push(LAYOUT.leadIn);
    CHUNKS[kind](track, { rng, gap: design.gap });
    if (rng(100) < FILLERS.chance.base + index * FILLERS.chance.perLevel) {
      const fillers = FILLERS.pool.filter((f) => f.from <= index);
      CHUNKS[fillers[rng(fillers.length)].kind](track, { rng, gap: design.gap });
    }
  });

  track.add("Goal", track.x + 5, track.ground);
  track.push(LAYOUT.endWidth);

  const level = {
    meta: { ...previous.meta, version: 7, abilities: design.abilities },
    size: { w: track.x, h: LAYOUT.height },
    tiles: { legend: LEGEND, rows: track.serialize({ spiked: index >= LAYOUT.ceiling.spikeFromLevel, rng }) },
    entities: track.entities,
  };
  const json = JSON.stringify(level, null, 2);
  fs.writeFileSync(dataUrl(id), `${json}\n`);
  fs.writeFileSync(moduleUrl(id), `export default ${json};\n`);
}

LEVELS.forEach(buildLevel);
