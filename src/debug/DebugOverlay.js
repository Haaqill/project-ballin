import { CONFIG } from "../config.js";

export class DebugOverlay {
  constructor() {
    this.enabled = false;
    this.warnings = [];
    this.maxWarnings = 4;
  }

  toggle() {
    this.enabled = !this.enabled;
  }

  recordWarning(message) {
    if (!message) return;
    this.warnings.push(message);
    if (this.warnings.length > this.maxWarnings) {
      this.warnings.shift();
    }
    if (typeof console !== "undefined" && console.warn) {
      console.warn(`[DebugOverlay] ${message}`);
    }
  }

  render(ctx, { player, camera, timeScale }) {
    if (!this.enabled || !player) return;

    ctx.save();

    // Draw velocity vector and last collision normal around player in screen space.
    const cx = (player.mode === "orb" ? player.x + player.radius : player.x + player.width / 2) - (camera?.x ?? 0);
    const cy = (player.mode === "orb" ? player.y + player.radius : player.y + player.height / 2) - (camera?.y ?? 0);

    const velScale = 0.08;
    const vxEnd = cx + player.vx * velScale;
    const vyEnd = cy + player.vy * velScale;
    ctx.strokeStyle = "#58a6ff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(vxEnd, vyEnd);
    ctx.stroke();

    if (player.lastNormal) {
      const nScale = 14;
      ctx.strokeStyle = "#ff7b72";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + player.lastNormal.x * nScale, cy + player.lastNormal.y * nScale);
      ctx.stroke();
    }

    // Highlight contact tiles.
    if (Array.isArray(player.contactTiles)) {
      const tileSize = CONFIG.physics.tileSize;
      ctx.strokeStyle = "#f2cc60";
      ctx.lineWidth = 1;
      for (const tile of player.contactTiles) {
        ctx.strokeRect(
          Math.round(tile.tx * tileSize - (camera?.x ?? 0)),
          Math.round(tile.ty * tileSize - (camera?.y ?? 0)),
          tileSize,
          tileSize,
        );
      }
    }

    // Info panel.
    const lines = [
      `MODE: ${player.mode} (${player.state}) | tScale: ${timeScale.toFixed(2)}`,
      `POS: (${player.x.toFixed(2)}, ${player.y.toFixed(2)})`,
      `VEL: (${player.vx.toFixed(1)}, ${player.vy.toFixed(1)}) | spd: ${Math.hypot(player.vx, player.vy).toFixed(1)}`,
      `RESTING: ${Boolean(player.resting)} (cnt=${player.restCounter ?? 0}) | GND: ${Boolean(player.ground)}`,
      `NORMAL: ${player.lastNormal ? `(${player.lastNormal.x.toFixed(2)}, ${player.lastNormal.y.toFixed(2)})` : "none"}`,
      `TILES: ${player.contactTiles?.length ? player.contactTiles.map((t) => `(${t.tx},${t.ty})`).join(" ") : "none"}`,
    ];
    for (const w of this.warnings) {
      lines.push(`WARN: ${w}`);
    }

    const boxW = 290;
    const boxH = 10 + lines.length * 10;
    ctx.fillStyle = "rgba(17, 21, 26, 0.82)";
    ctx.fillRect(4, 24, boxW, boxH);
    ctx.font = "8px monospace";
    ctx.textAlign = "left";
    for (let i = 0; i < lines.length; i += 1) {
      ctx.fillStyle = lines[i].startsWith("WARN:") ? "#ff7b72" : "#d8dfe5";
      ctx.fillText(lines[i], 8, 34 + i * 10);
    }

    ctx.restore();
  }
}
