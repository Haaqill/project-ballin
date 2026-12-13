// TLDR Per-attempt stats (time, deaths, kills, best combo) plus rank, time format and share text.
// Pure logic, no DOM: tested in Node. Numbers live in CONFIG.run (settings.view.js).
import { CONFIG } from "./settings.js";

export const RANKS = Object.freeze(["C", "B", "A", "S"]);

export class RunStats {
  constructor() {
    this.reset();
  }

  reset() {
    this.time = 0;
    this.deaths = 0;
    this.kills = 0;
    this.bestCombo = 0;
  }

  tick(dt) {
    this.time += dt;
  }

  addDeath() {
    this.deaths += 1;
  }

  addKill() {
    this.kills += 1;
  }

  noteCombo(combo) {
    if (combo > this.bestCombo) this.bestCombo = combo;
  }
}

// TLDR 83.4 -> "1:23.4"
export function formatTime(seconds) {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const tenths = Math.floor(safe * 10);
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  return `${m}:${String(s).padStart(2, "0")}.${tenths % 10}`;
}

export function parTimeFor(levelIndex) {
  const { parTimes, defaultPar } = CONFIG.run;
  return parTimes[levelIndex] ?? defaultPar;
}

// TLDR S: all chips, no deaths, under par. A: all chips, few deaths, near par. B: all chips or few deaths. Else C.
export function computeRank({ chips, totalChips, deaths, time, par }) {
  const r = CONFIG.run;
  const allChips = totalChips > 0 ? chips >= totalChips : true;
  if (allChips && deaths === 0 && time <= par) return "S";
  if (allChips && deaths <= r.rankAMaxDeaths && time <= par * r.rankATimeFactor) return "A";
  if (allChips || deaths <= r.rankBMaxDeaths) return "B";
  return "C";
}

export const rankValue = (rank) => RANKS.indexOf(rank);
export const betterRank = (a, b) => (rankValue(a) >= rankValue(b) ? a : b);

export function shareText({ levelIndex, levelName, rank, time, deaths, chips, totalChips }) {
  const name = levelName ? ` ${levelName}` : "";
  return `UNIT-B | Level ${levelIndex + 1}${name} | Rank ${rank} | ${formatTime(time)} | ${deaths} deaths | chips ${chips}/${totalChips}`;
}
