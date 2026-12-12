import { CONFIG } from "./settings.js";
import { getTileType } from "./TileTypes.js";
import { createEntity, ENTITY_REGISTRY } from "./registry.js";
import { Sprites } from "./Sprites.js";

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
    const allowedTypes = new Set(["empty", "solid", "spike", "electric"]);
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

  getTile(tx, ty) {
    // Below the map is a void: nothing to stand on, so falling there is a death
    // (PlayScene kills the player past the bottom edge). Left, right and top stay
    // solid so the map is still closed on those sides.
    if (ty >= this.size.h) return "empty";
    if (tx < 0 || ty < 0 || tx >= this.size.w) {
      return "solid";
    }
    const px = tx * this.tileSize;
    const py = ty * this.tileSize;
    for (const entity of this.dynamicEntities) {
      if (entity.type === "Door" && !entity.open &&
        px < entity.x + entity.width &&
        px + this.tileSize > entity.x &&
        py < entity.y + entity.height &&
        py + this.tileSize > entity.y) {
        return "solid";
      }
      if ((entity.type === "Crate" || (entity.type === "BreakablePanel" && !entity.broken)) &&
        px < entity.x + entity.width &&
        px + this.tileSize > entity.x &&
        py < entity.y + entity.height &&
        py + this.tileSize > entity.y) {
        return "solid";
      }
    }
    const symbol = this.rows[ty][tx];
    const tile = this.legend[symbol];
    if (tile === "electric" && !this.electricActive) return "empty";
    return tile;
  }

  update(dt) {
    this.electricTimer += dt;
    const cycle = 1.2;
    this.electricActive = (this.electricTimer % cycle) < 0.8;
  }

  render(ctx) {
    for (let y = 0; y < this.size.h; y += 1) {
      for (let x = 0; x < this.size.w; x += 1) {
        const typeName = this.getTile(x, y);
        const type = getTileType(typeName);
        if (!type || typeName === "empty") continue;
        const px = x * this.tileSize;
        const py = y * this.tileSize;
        const sprite = Sprites.get(`tile_${typeName}`);
        if (sprite) {
          ctx.drawImage(sprite, px, py);
        } else if (typeName === "solid") {
          ctx.fillStyle = "#34414a";
          ctx.fillRect(px, py, this.tileSize, this.tileSize);
          ctx.fillStyle = "#566774";
          ctx.fillRect(px, py, this.tileSize, 2);
        } else if (typeName === "spike") {
          ctx.fillStyle = "#ff9d42";
          for (let i = 0; i < 2; i += 1) {
            ctx.beginPath();
            ctx.moveTo(px + i * 8, py + this.tileSize);
            ctx.lineTo(px + i * 8 + 4, py);
            ctx.lineTo(px + i * 8 + 8, py + this.tileSize);
            ctx.fill();
          }
        } else if (typeName === "electric") {
          ctx.fillStyle = "#70b7d2";
          ctx.fillRect(px, py + 6, this.tileSize, 4);
        }
      }
    }
    for (const entity of this.dynamicEntities) {
      entity.render?.(ctx);
    }
  }
}
