// TLDR Tile behaviour flags.
export const TILE_TYPES = Object.freeze({
  empty: Object.freeze({ solid: false, hazard: false, oneWay: false }),
  solid: Object.freeze({ solid: true, hazard: false, oneWay: false }),
  spike: Object.freeze({ solid: false, hazard: true, oneWay: false }),
  electric: Object.freeze({ solid: false, hazard: true, oneWay: false }),
});

export function getTileType(name) {
  return TILE_TYPES[name] ?? null;
}
