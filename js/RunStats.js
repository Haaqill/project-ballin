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
    this.score = 0;
    this.stuntScore = 0;
    this.chain = 0;
    this.chainTime = 0;
    this.bestChain = 0;
  }

  tick(dt) {
    this.time += dt;
    this.chainTime = Math.max(0, this.chainTime - dt);
    if (this.chainTime === 0) this.chain = 0;
  }

  // TLDR Plain points (chips). Not part of the stunt chain.
  addPoints(points) {
    this.score += points;
  }

  // TLDR Stunt: points times a chain multiplier (x1..x5). Another stunt within chainWindow keeps the chain alive.
  addStunt(label, base) {
    const r = CONFIG.run;
    this.chain = this.chainTime > 0 ? this.chain + 1 : 1;
    this.chainTime = r.chainWindow;
    this.bestChain = Math.max(this.bestChain, this.chain);
    const mult = Math.min(r.maxMultiplier, this.chain);
    const points = base * mult;
    this.score += points;
    this.stuntScore += points;
    return { label, points, mult, chain: this.chain };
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

// TLDR End-of-level bonuses added on top of the running score: { total, bonuses: [{ label, value }] }.
export function finalScore({ score, stuntScore = 0, chips, totalChips, deaths, time, par }) {
  const r = CONFIG.run;
  const bonuses = [];
  const timeBonus = Math.max(0, Math.round((par - time) * r.timeBonusPerSecond));
  if (timeBonus > 0) bonuses.push({ label: "Speed bonus", value: timeBonus });
  if (deaths === 0) bonuses.push({ label: "Flawless", value: r.flawlessBonus });
  if (totalChips > 0 && chips >= totalChips) bonuses.push({ label: "All chips", value: r.allChipsBonus });
  const deathPenalty = deaths * r.deathPenalty;
  const bonusTotal = bonuses.reduce((sum, b) => sum + b.value, 0);
  const total = Math.max(0, score + bonusTotal - deathPenalty);
  return { total, bonuses, stuntScore, deathPenalty };
}
