import { CONFIG } from "./settings.js";

function createCanvas(width, height) {
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(width, height);
  }
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  return null;
}

class SpriteCache {
  constructor() {
    this.cache = new Map();
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;
    const names = [
      ["biped_idle", 0],
      ["biped_run", 0],
      ["biped_run", 1],
      ["biped_run", 2],
      ["biped_run", 3],
      ["biped_jump", 0],
      ["biped_fall", 0],
      ["orb_normal", 0],
      ["orb_charged", 0],
      ["roller_active", 0],
      ["roller_dead", 0],
      ["spiker_active", 0],
      ["spiker_dead", 0],
      ["turret_active", 0],
      ["turret_dead", 0],
      ["projectile", 0],
      ["tile_solid", 0],
      ["tile_spike", 0],
      ["tile_electric", 0],
      ["lever_off", 0],
      ["lever_on", 0],
      ["door_closed", 0],
      ["door_open", 0],
      ["crate", 0],
      ["impact_button_off", 0],
      ["impact_button_on", 0],
      ["breakable_panel", 0],
      ["bumper", 0],
      ["checkpoint_off", 0],
      ["checkpoint_on", 0],
      ["goal", 0],
      ["collectible", 0],
      ["terminal", 0],
    ];
    for (const [name, frame] of names) {
      this.get(name, frame);
    }
  }

  get(name, frame = 0) {
    const key = `${name}:${frame}`;
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }
    const sprite = this.build(name, frame);
    this.cache.set(key, sprite);
    return sprite;
  }

  build(name, frame = 0) {
    const theme = CONFIG.theme.warehouse;
    const tileSize = CONFIG.physics.tileSize;

    if (name.startsWith("biped_")) {
      const w = CONFIG.biped.width;
      const h = CONFIG.biped.height;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");

      // Head + visor
      ctx.fillStyle = theme.player;
      ctx.fillRect(2, 0, 8, 7);
      ctx.fillStyle = theme.playerAccent;
      ctx.fillRect(3, 2, 6, 2);

      // Torso
      ctx.fillStyle = "#aeb9c2";
      ctx.fillRect(2, 7, 8, 7);
      ctx.fillStyle = theme.playerAccent;
      ctx.fillRect(4, 9, 4, 2);

      // Legs
      ctx.fillStyle = theme.player;
      if (name === "biped_run") {
        const stride = [
          [2, 14, 3, 6, 7, 14, 3, 4],
          [3, 14, 3, 5, 6, 14, 3, 5],
          [2, 14, 3, 4, 7, 14, 3, 6],
          [3, 14, 3, 5, 6, 14, 3, 5],
        ][frame % 4];
        ctx.fillRect(stride[0], stride[1], stride[2], stride[3]);
        ctx.fillRect(stride[4], stride[5], stride[6], stride[7]);
      } else if (name === "biped_jump") {
        ctx.fillRect(2, 14, 3, 4);
        ctx.fillRect(7, 13, 3, 4);
      } else if (name === "biped_fall") {
        ctx.fillRect(2, 14, 3, 6);
        ctx.fillRect(7, 14, 3, 5);
      } else {
        ctx.fillRect(2, 14, 3, 6);
        ctx.fillRect(7, 14, 3, 6);
      }
      return canvas;
    }

    if (name === "orb_normal" || name === "orb_charged") {
      const d = CONFIG.orb.diameter;
      const r = CONFIG.orb.radius;
      const canvas = createCanvas(d, d);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      const charged = name === "orb_charged";
      ctx.fillStyle = charged ? theme.playerAccent : theme.player;
      ctx.beginPath();
      ctx.arc(r, r, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = charged ? "#fff3e0" : "#566774";
      ctx.beginPath();
      ctx.arc(r, r, 2, 0, Math.PI * 2);
      ctx.fill();
      return canvas;
    }

    if (name === "roller_active" || name === "roller_dead") {
      const w = CONFIG.enemy.rollerWidth;
      const h = CONFIG.enemy.rollerHeight;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      const active = name === "roller_active";
      ctx.fillStyle = active ? "#7d8b96" : "#4b565e";
      ctx.fillRect(0, 2, w, h - 2);
      ctx.fillStyle = "#29343d";
      ctx.fillRect(1, h - 3, 4, 3);
      ctx.fillRect(w - 5, h - 3, 4, 3);
      ctx.fillStyle = active ? "#ff5c5c" : "#4c9a6a";
      ctx.fillRect(w / 2 - 2, 0, 4, 3);
      return canvas;
    }

    if (name === "spiker_active" || name === "spiker_dead") {
      const w = CONFIG.enemy.spikerWidth;
      const h = CONFIG.enemy.spikerHeight;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      const active = name === "spiker_active";
      ctx.fillStyle = active ? "#a35b5b" : "#4b565e";
      ctx.fillRect(0, 4, w, h - 4);
      ctx.fillStyle = active ? "#ff9d42" : "#6b7780";
      ctx.beginPath();
      ctx.moveTo(2, 4);
      ctx.lineTo(w / 2, 0);
      ctx.lineTo(w - 2, 4);
      ctx.fill();
      ctx.fillStyle = active ? "#ff5c5c" : "#4c9a6a";
      ctx.fillRect(w / 2 - 2, 7, 4, 3);
      return canvas;
    }

    if (name === "turret_active" || name === "turret_dead") {
      const w = CONFIG.enemy.turretWidth;
      const h = CONFIG.enemy.turretHeight;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      const active = name === "turret_active";
      ctx.fillStyle = active ? "#6c7a86" : "#4b565e";
      ctx.fillRect(1, 3, w - 2, h - 3);
      ctx.fillStyle = "#29343d";
      ctx.fillRect(0, h - 4, w, 4);
      ctx.fillStyle = active ? "#ff5c5c" : "#4c9a6a";
      ctx.fillRect(w / 2 - 2, 5, 4, 3);
      return canvas;
    }

    if (name === "projectile") {
      const d = CONFIG.enemy.projectileRadius * 2 + 2;
      const canvas = createCanvas(d, d);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ff5c5c";
      ctx.beginPath();
      ctx.arc(d / 2, d / 2, CONFIG.enemy.projectileRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd6d6";
      ctx.fillRect(d / 2 - 1, d / 2 - 1, 2, 2);
      return canvas;
    }

    if (name === "tile_solid") {
      const canvas = createCanvas(tileSize, tileSize);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#34414a";
      ctx.fillRect(0, 0, tileSize, tileSize);
      ctx.fillStyle = "#566774";
      ctx.fillRect(0, 0, tileSize, 2);
      ctx.fillStyle = "#29343d";
      ctx.fillRect(0, tileSize - 2, tileSize, 2);
      ctx.fillRect(2, 4, 4, 4);
      ctx.fillRect(10, 8, 4, 4);
      return canvas;
    }

    if (name === "tile_spike") {
      const canvas = createCanvas(tileSize, tileSize);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = theme.playerAccent;
      for (let i = 0; i < 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 8, tileSize);
        ctx.lineTo(i * 8 + 4, 2);
        ctx.lineTo(i * 8 + 8, tileSize);
        ctx.fill();
      }
      return canvas;
    }

    if (name === "tile_electric") {
      const canvas = createCanvas(tileSize, tileSize);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#70b7d2";
      ctx.fillRect(0, 6, tileSize, 4);
      ctx.fillStyle = "#d8f3ff";
      ctx.fillRect(2, 7, tileSize - 4, 2);
      return canvas;
    }

    if (name === "lever_off" || name === "lever_on") {
      const w = CONFIG.objects.leverWidth;
      const h = CONFIG.objects.leverHeight;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      const active = name === "lever_on";
      ctx.fillStyle = "#566774";
      ctx.fillRect(1, h - 4, w - 2, 4);
      ctx.strokeStyle = active ? "#72d48f" : theme.playerAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w / 2, h - 4);
      ctx.lineTo(active ? w - 2 : 2, 2);
      ctx.stroke();
      return canvas;
    }

    if (name === "door_closed" || name === "door_open") {
      const w = tileSize;
      const h = tileSize * 2;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      if (name === "door_open") {
        ctx.fillStyle = "rgba(86, 103, 116, 0.3)";
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.fillStyle = "#566774";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = theme.playerAccent;
        ctx.fillRect(3, 6, w - 6, 4);
        ctx.fillRect(3, h - 10, w - 6, 4);
      }
      return canvas;
    }

    if (name === "crate") {
      const s = CONFIG.objects.crateSize;
      const canvas = createCanvas(s, s);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#9b7a52";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#6c5234";
      ctx.strokeRect(1, 1, s - 2, s - 2);
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(s - 2, s - 2);
      ctx.stroke();
      return canvas;
    }

    if (name === "impact_button_off" || name === "impact_button_on") {
      const w = CONFIG.objects.impactButtonWidth;
      const h = CONFIG.objects.impactButtonHeight;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = name === "impact_button_on" ? "#72d48f" : theme.playerAccent;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#29343d";
      ctx.fillRect(2, h - 2, w - 4, 2);
      return canvas;
    }

    if (name === "breakable_panel") {
      const w = CONFIG.objects.breakableWidth;
      const h = CONFIG.objects.breakableHeight;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#697782";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#29343d";
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(w - 4, h / 2);
      ctx.lineTo(4, h - 2);
      ctx.stroke();
      return canvas;
    }

    if (name === "bumper") {
      const s = CONFIG.objects.bumperSize;
      const canvas = createCanvas(s, s);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = theme.playerAccent;
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff3e0";
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, s / 4, 0, Math.PI * 2);
      ctx.fill();
      return canvas;
    }

    if (name === "checkpoint_off" || name === "checkpoint_on") {
      const w = CONFIG.objects.checkpointWidth;
      const h = CONFIG.objects.checkpointHeight;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#566774";
      ctx.fillRect(w / 2 - 2, 4, 4, h - 4);
      ctx.fillStyle = name === "checkpoint_on" ? "#72d48f" : "#9aa7af";
      ctx.fillRect(2, 0, w - 4, 6);
      return canvas;
    }

    if (name === "goal") {
      const w = CONFIG.objects.goalWidth;
      const h = CONFIG.objects.goalHeight;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#566774";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#72d48f";
      ctx.fillRect(3, 3, w - 6, h - 3);
      ctx.fillStyle = "#d8f3dc";
      ctx.fillRect(w / 2 - 2, 8, 4, 8);
      return canvas;
    }

    if (name === "collectible") {
      const r = CONFIG.objects.collectibleRadius;
      const d = r * 2 + 2;
      const canvas = createCanvas(d, d);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(2, 1, d - 4, d - 2);
      ctx.fillStyle = "#fff3b0";
      ctx.fillRect(4, 3, d - 8, d - 6);
      return canvas;
    }

    if (name === "terminal") {
      const w = CONFIG.objects.terminalWidth;
      const h = CONFIG.objects.terminalHeight;
      const canvas = createCanvas(w, h);
      if (!canvas) return null;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#4b565e";
      ctx.fillRect(2, 2, w - 4, h - 2);
      ctx.fillStyle = "#202a32";
      ctx.fillRect(3, 4, w - 6, 7);
      ctx.fillStyle = "#70b7d2";
      ctx.fillRect(4, 5, w - 8, 2);
      ctx.fillRect(4, 8, w - 10, 2);
      return canvas;
    }

    return null;
  }
}

export const Sprites = new SpriteCache();
