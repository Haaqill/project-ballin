import { CONFIG } from "../config.js";
import { getTileType } from "./TileTypes.js";

export class Level {
  constructor(data) {
    this.validate(data);
    this.meta = data.meta;
    this.size = data.size;
    this.tileSize = data.meta.tileSize ?? CONFIG.physics.tileSize;
    this.legend = data.tiles.legend;
    this.rows = data.tiles.rows;
    this.entities = data.entities ?? [];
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

  getTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.size.w || ty >= this.size.h) {
      return "solid";
    }
    const symbol = this.rows[ty][tx];
    return this.legend[symbol];
  }

  render(ctx) {
    for (let y = 0; y < this.size.h; y += 1) {
      for (let x = 0; x < this.size.w; x += 1) {
        const typeName = this.getTile(x, y);
        const type = getTileType(typeName);
        if (!type || typeName === "empty") continue;
        const px = x * this.tileSize;
        const py = y * this.tileSize;
        if (typeName === "solid") {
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
  }
}
