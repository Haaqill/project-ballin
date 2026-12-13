import { CONFIG } from "./settings.js";
import { TEXT } from "./strings.js";

const cache = new Map();

/**
 * Reads display info (name, chip count) for a level without starting it.
 * Failures resolve to a placeholder so one broken level never breaks the menu.
 */
export function loadLevelInfo(index) {
  const file = CONFIG.levels[index];
  if (!file) return Promise.resolve({ index, name: TEXT.levelInfo.unknown, chips: 0, ok: false });
  if (!cache.has(file)) {
    const url = new URL(`./${file}`, import.meta.url);
    cache.set(
      file,
      import(url.href)
        .then(({ default: data }) => ({
          index,
          name: data?.meta?.name ?? file,
          chips: (data?.entities ?? []).filter((entity) => entity.type === "Collectible").length,
          ok: true,
        }))
        .catch(() => ({ index, name: file, chips: 0, ok: false })),
    );
  }
  return cache.get(file);
}

export function loadAllLevelInfo() {
  return Promise.all(CONFIG.levels.map((_, index) => loadLevelInfo(index)));
}
