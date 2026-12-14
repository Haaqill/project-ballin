// TLDR Saved progress storage.
import { CONFIG } from "./settings.js";
import { RANKS, betterRank } from "./RunStats.js";

const VERSION = 1;

function memoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

// TLDR localStorage when the browser allows it, else memory.
export function defaultStorage() {
  try {
    const storage = globalThis.localStorage;
    if (storage) {
      const probe = "__unitb_probe__";
      storage.setItem(probe, "1");
      storage.removeItem(probe);
      return storage;
    }
  } catch {
    // TLDR Fall back to memory: progress lasts for this page load only.
  }
  return memoryStorage();
}

// TLDR Keep only well-formed best-run fields from a save.
function parseBest(raw) {
  if (!raw || typeof raw !== "object") return null;
  const best = {};
  if (Number.isFinite(raw.time) && raw.time > 0) best.time = raw.time;
  if (RANKS.includes(raw.rank)) best.rank = raw.rank;
  if (Number.isInteger(raw.deaths) && raw.deaths >= 0) best.deaths = raw.deaths;
  if (Number.isInteger(raw.combo) && raw.combo >= 0) best.combo = raw.combo;
  if (Number.isInteger(raw.score) && raw.score >= 0) best.score = raw.score;
  return Object.keys(best).length ? best : null;
}

function emptyData() {
  return { version: VERSION, unlocked: 0, lastLevel: null, completed: {} };
}

// TLDR Persist unlocked levels, continue target and Data Chips.
// storage is injected; a corrupt save starts fresh
export class SaveData {
  constructor(storage = defaultStorage(), levelCount = CONFIG.levels.length, key = CONFIG.menu.saveKey) {
    this.storage = storage;
    this.levelCount = levelCount;
    this.key = key;
    this.data = this.load();
  }

  clampLevel(index) {
    return Math.max(0, Math.min(this.levelCount - 1, Math.floor(index)));
  }

  load() {
    let raw = null;
    try {
      raw = this.storage.getItem(this.key);
    } catch {
      return emptyData();
    }
    if (!raw) return emptyData();
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== VERSION) return emptyData();
      const data = emptyData();
      if (Number.isFinite(parsed.unlocked)) data.unlocked = this.clampLevel(parsed.unlocked);
      if (Number.isFinite(parsed.lastLevel)) data.lastLevel = this.clampLevel(parsed.lastLevel);
      for (const [index, entry] of Object.entries(parsed.completed ?? {})) {
        const i = Number(index);
        if (!Number.isInteger(i) || i < 0 || i >= this.levelCount) continue;
        const chips = Array.isArray(entry?.chips) ? entry.chips.filter((id) => typeof id === "string") : [];
        data.completed[i] = { chips: [...new Set(chips)] };
        const best = parseBest(entry?.best);
        if (best) data.completed[i].best = best;
      }
      return data;
    } catch {
      return emptyData();
    }
  }

  persist() {
    try {
      this.storage.setItem(this.key, JSON.stringify(this.data));
      return true;
    } catch {
      return false; // quota or privacy mode: keep playing, progress just won't survive a reload
    }
  }

  hasProgress() {
    return this.data.lastLevel !== null;
  }

  continueLevel() {
    return this.data.lastLevel ?? 0;
  }

  isUnlocked(index) {
    return CONFIG.menu.unlockAllLevels || index <= this.data.unlocked;
  }

  isCompleted(index) {
    return Boolean(this.data.completed[index]);
  }

  chipsFor(index) {
    return this.data.completed[index]?.chips.length ?? 0;
  }

  // TLDR Level start: becomes Continue target and is unlocked.
  enterLevel(index) {
    const level = this.clampLevel(index);
    this.data.lastLevel = level;
    this.data.unlocked = Math.max(this.data.unlocked, level);
    this.persist();
  }

  // TLDR Best run so far for a level: { time, rank, deaths, combo } or null.
  bestFor(index) {
    const best = this.data.completed[index]?.best;
    return best ? { ...best } : null;
  }

  // TLDR Level done: unlock next, merge chips, keep the best time, rank, fewest deaths and top combo.
  completeLevel(index, chipIds = [], run = null) {
    const level = this.clampLevel(index);
    const previous = this.data.completed[level]?.chips ?? [];
    const chips = [...new Set([...previous, ...chipIds.filter((id) => typeof id === "string")])];
    const best = this.mergeBest(this.data.completed[level]?.best, run);
    this.data.completed[level] = best ? { chips, best } : { chips };
    const next = this.clampLevel(level + 1);
    this.data.unlocked = Math.max(this.data.unlocked, next);
    this.data.lastLevel = next;
    this.persist();
  }

  mergeBest(old, run) {
    if (!run) return old ?? undefined;
    const next = { ...(old ?? {}) };
    if (Number.isFinite(run.time) && run.time > 0 && (next.time === undefined || run.time < next.time)) next.time = run.time;
    if (RANKS.includes(run.rank)) next.rank = next.rank ? betterRank(next.rank, run.rank) : run.rank;
    if (Number.isInteger(run.deaths) && (next.deaths === undefined || run.deaths < next.deaths)) next.deaths = run.deaths;
    if (Number.isInteger(run.combo) && (next.combo === undefined || run.combo > next.combo)) next.combo = run.combo;
    if (Number.isInteger(run.score) && (next.score === undefined || run.score > next.score)) next.score = run.score;
    return next;
  }

  reset() {
    this.data = emptyData();
    this.persist();
  }
}
