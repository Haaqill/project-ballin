import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { getTileType, TILE_TYPES } from "./TileTypes.js";
import { tileOverlapsBox } from "./geometry.js";
import { createEntity, ENTITY_REGISTRY } from "./registry.js";
import { Sprites } from "./Sprites.js";
import { renderTileEdges } from "./Readability.js";

const FALLBACK_TILE_COLOR = Object.freeze({
  solid: PALETTE.steelTile,
  spike: PALETTE.orange,
  electric: PALETTE.cyan,
});

// TLDR Entities that act as solid tiles: closed doors, crates, intact panels,
// or anything exposing isSolid() (e.g. CrumblePlatform).
const mayBlock = (entity) =>
  typeof entity.isSolid === "function" || entity.type === "Door" || entity.type === "Crate" || entity.type === "BreakablePanel";

function isBlocking(entity) {
  if (typeof entity.isSolid === "function") return entity.isSolid();
  return (
    (entity.type === "Door" && !entity.open) ||
    entity.type === "Crate" ||
    (entity.type === "BreakablePanel" && !entity.broken)
  );
}

const overlapsView = (e, v, m) =>
  e.x + e.width >= v.x - m && e.x <= v.x + v.width + m && e.y + e.height >= v.y - m && e.y <= v.y + v.height + m;

export class Level {
  constructor(data) {
    this.validate(data);
    this.meta = data.meta;
    this.size = data.size;
    this.tileSize = data.meta.tileSize ?? CONFIG.physics.tileSize;
    this.legend = data.tiles.legend;
    this.rows = data.tiles.rows;
    this.entities = data.entities ?? [];
    this.dynamicEntities = [];
    this.electricActive = true;
    this.electricTimer = 0;
    for (const entityData of this.entities) {
      if (entityData.type === "PlayerStart") continue;
      if (!ENTITY_REGISTRY[entityData.type]) {
        throw new Error(`Level validation failed: unknown entity type '${entityData.type}'`);
      }
      this.dynamicEntities.push(createEntity(entityData));
    }
    this.validateEntityTargets();
    this.pixelWidth = this.size.w * this.tileSize;
    this.pixelHeight = this.size.h * this.tileSize;
  }

  validate(data) {
    if (!data || typeof data !== "object") {
      throw new Error("Level validation failed: level data must be an object");
    }
    if (!data.meta?.id || !data.meta?.name) {
      throw new Error("Level validation failed: meta.id and meta.name are required");
    }
    if (!Number.isInteger(data.size?.w) || !Number.isInteger(data.size?.h)) {
      throw new Error("Level validation failed: size.w and size.h must be integers");
    }
    if (!data.tiles?.legend || !Array.isArray(data.tiles?.rows)) {
      throw new Error("Level validation failed: tiles.legend and tiles.rows are required");
    }
    if (data.tiles.rows.length !== data.size.h) {
      throw new Error(`Level validation failed: expected ${data.size.h} rows, found ${data.tiles.rows.length}`);
    }
    const allowedTypes = new Set(Object.keys(TILE_TYPES));
    for (const [symbol, typeName] of Object.entries(data.tiles.legend)) {
      if (!allowedTypes.has(typeName)) {
        throw new Error(`Level validation failed: unknown tile type '${typeName}' for symbol '${symbol}'`);
      }
    }
    for (let y = 0; y < data.tiles.rows.length; y += 1) {
      if (data.tiles.rows[y].length !== data.size.w) {
        throw new Error(`Level validation failed: row ${y} has ${data.tiles.rows[y].length} columns, expected ${data.size.w}`);
      }
      for (const symbol of data.tiles.rows[y]) {
        if (!Object.hasOwn(data.tiles.legend, symbol)) {
          throw new Error(`Level validation failed: row ${y} contains unknown tile symbol '${symbol}'`);
        }
      }
    }
    if (!Array.isArray(data.entities)) {
      throw new Error("Level validation failed: entities must be an array");
    }
  }

  validateEntityTargets() {
    const ids = new Set(
      this.dynamicEntities
        .map((entity) => entity.id)
        .filter((id) => id !== undefined),
    );
    for (const entity of this.dynamicEntities) {
      if (entity.target && !ids.has(entity.target)) {
        throw new Error(`Level validation failed: target id '${entity.target}' was not found`);
      }
    }
  }

  // TLDR Entities that can ever block movement; rebuilt only when the entity list changes size.
  get blockers() {
    if (this.blockerCount !== this.dynamicEntities.length) {
      this.blockerCount = this.dynamicEntities.length;
      this.blockerList = this.dynamicEntities.filter(mayBlock);
    }
    return this.blockerList;
  }

  // TLDR ignore = entity that must not collide with itself.
  getTile(tx, ty, ignore = null) {
    // TLDR Below the map is void (falling there kills).
    // left, right and top stay solid
    if (ty >= this.size.h) return "empty";
    if (tx < 0 || ty < 0 || tx >= this.size.w) {
      return "solid";
    }
    const px = tx * this.tileSize;
    const py = ty * this.tileSize;
    for (const entity of this.blockers) {
      if (entity !== ignore && isBlocking(entity) && tileOverlapsBox(px, py, this.tileSize, entity)) return "solid";
    }
    const symbol = this.rows[ty][tx];
    const tile = this.legend[symbol];
    if (tile === "electric" && !this.electricActive) return "empty";
    return tile;
  }

  findById(id) {
    return this.dynamicEntities.find((entity) => entity.id === id);
  }

  findDoor(id) {
    return this.dynamicEntities.find((entity) => entity.id === id && entity.type === "Door");
  }

  // TLDR Electric tiles pulse on/off by a fixed cycle.
  // active = (t mod cycle) < onTime
  update(dt) {
    this.electricTimer += dt;
    this.electricActive = (this.electricTimer % CONFIG.level.electricCycle) < CONFIG.level.electricOnTime;
  }

  // TLDR view = {x, y, width, height} in world px; only tiles and entities inside it (plus a margin) are drawn.
  render(ctx, view = null) {
    const margin = this.tileSize * 2;
    const x0 = view ? Math.max(0, Math.floor((view.x - margin) / this.tileSize)) : 0;
    const x1 = view ? Math.min(this.size.w - 1, Math.ceil((view.x + view.width + margin) / this.tileSize)) : this.size.w - 1;
    const y0 = view ? Math.max(0, Math.floor((view.y - margin) / this.tileSize)) : 0;
    const y1 = view ? Math.min(this.size.h - 1, Math.ceil((view.y + view.height + margin) / this.tileSize)) : this.size.h - 1;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const typeName = this.getTile(x, y);
        const type = getTileType(typeName);
        if (!type || typeName === "empty") continue;
        const px = x * this.tileSize;
        const py = y * this.tileSize;
        const sprite = Sprites.get(`tile_${typeName}`);
        if (typeName === "spike") {
          // Spikes grow out of whatever they are attached to: floor, ceiling, then walls.
          const solid = (dx, dy) => this.getTile(x + dx, y + dy) === "solid";
          const turn = y + 1 >= this.size.h || solid(0, 1) ? 0 : solid(0, -1) ? 2 : solid(-1, 0) ? 1 : solid(1, 0) ? 3 : 0;
          ctx.save();
          ctx.translate(px + this.tileSize / 2, py + this.tileSize / 2);
          ctx.rotate((turn * Math.PI) / 2);
          if (sprite) ctx.drawImage(sprite, -this.tileSize / 2, -this.tileSize / 2);
          else {
            ctx.fillStyle = FALLBACK_TILE_COLOR.spike;
            ctx.fillRect(-this.tileSize / 2, 0, this.tileSize, this.tileSize / 2);
          }
          ctx.restore();
        } else if (sprite) {
          ctx.drawImage(sprite, px, py);
        } else {
          ctx.fillStyle = FALLBACK_TILE_COLOR[typeName] ?? PALETTE.steelTile;
          ctx.fillRect(px, py, this.tileSize, this.tileSize);
        }
        if (typeName === "solid") renderTileEdges(ctx, this, x, y);
      }
    }
    for (const entity of this.dynamicEntities) {
      if (view && !overlapsView(entity, view, margin)) continue;
      entity.render?.(ctx);
    }
  }
}
