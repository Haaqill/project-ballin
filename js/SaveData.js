import { CONFIG } from "./settings.js";

const VERSION = 1;

function memoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

/** localStorage when the browser allows it (it can throw, e.g. blocked cookies), else memory. */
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
    // fall through to the in-memory store: progress then lasts only for this page load
  }
  return memoryStorage();
}

function emptyData() {
  return { version: VERSION, unlocked: 0, lastLevel: null, completed: {} };
}

/**
 * Persistent progress: which levels are unlocked, which one to continue, and the
 * Data Chips collected per completed level. Storage is injected so tests need no browser.
 * A corrupt or foreign save is ignored (the game starts fresh) instead of crashing.
 */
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

  /** Call when a level starts: it becomes the Continue target and is unlocked. */
  enterLevel(index) {
    const level = this.clampLevel(index);
    this.data.lastLevel = level;
    this.data.unlocked = Math.max(this.data.unlocked, level);
    this.persist();
  }

  /** Call when a level is finished: unlock the next one and merge the chips collected. */
  completeLevel(index, chipIds = []) {
    const level = this.clampLevel(index);
    const previous = this.data.completed[level]?.chips ?? [];
    const chips = [...new Set([...previous, ...chipIds.filter((id) => typeof id === "string")])];
    this.data.completed[level] = { chips };
    const next = this.clampLevel(level + 1);
    this.data.unlocked = Math.max(this.data.unlocked, next);
    this.data.lastLevel = next;
    this.persist();
  }

  reset() {
    this.data = emptyData();
    this.persist();
  }
}
