import { CONFIG } from "./settings.js";

/**
 * Schema of values that can be tuned live from the F6 panel.
 *
 * To expose a new value: add one item here. `path` is a dotted path into CONFIG
 * and the section it lives in must NOT be frozen (see the note in settings.js).
 * The code that reads the value must read it from CONFIG at use time, not cache it.
 */
export const TUNING_SCHEMA = [
  {
    group: "Biped",
    items: [
      { path: "biped.runSpeed", label: "Kecepatan lari", min: 40, max: 240, step: 5, unit: "px/s" },
      { path: "biped.acceleration", label: "Akselerasi", min: 200, max: 3000, step: 50, unit: "px/s²" },
      { path: "biped.deceleration", label: "Deselerasi", min: 200, max: 3000, step: 50, unit: "px/s²" },
      { path: "biped.jumpSpeed", label: "Kecepatan lompat", min: -420, max: -120, step: 5, unit: "px/s" },
      { path: "biped.jumpCutMultiplier", label: "Potong lompat", min: 0, max: 1, step: 0.05 },
      { path: "biped.coyoteTime", label: "Coyote time", min: 0, max: 0.3, step: 0.01, unit: "s" },
      { path: "biped.jumpBufferTime", label: "Jump buffer", min: 0, max: 0.3, step: 0.01, unit: "s" },
    ],
  },
  {
    group: "Fisika dunia",
    items: [
      {
        path: "physics.gravity",
        label: "Gravitasi Biped",
        min: 200,
        max: 1600,
        step: 10,
        unit: "px/s²",
        hint: "Juga menjadi batas kecepatan jatuh Biped.",
      },
    ],
  },
  {
    group: "Orb: bidik",
    items: [
      { path: "orb.maxPullDistance", label: "Tarikan maksimum", min: 20, max: 140, step: 5, unit: "px" },
      { path: "orb.maxLaunchSpeed", label: "Kecepatan tembak maks", min: 150, max: 900, step: 10, unit: "px/s" },
      { path: "orb.aimTimeScale", label: "Skala waktu bidik", min: 0.05, max: 1, step: 0.05 },
    ],
  },
  {
    group: "Orb: fisika",
    items: [
      { path: "orb.gravity", label: "Gravitasi Orb", min: 200, max: 1600, step: 10, unit: "px/s²" },
      { path: "orb.restitution", label: "Elastisitas pantulan", min: 0, max: 1, step: 0.05 },
      { path: "orb.bounceRestThreshold", label: "Ambang berhenti memantul", min: 0, max: 100, step: 5, unit: "px/s" },
      { path: "orb.rollingFriction", label: "Gesekan gelinding", min: 20, max: 600, step: 10, unit: "px/s²" },
      { path: "orb.attackSpeedThreshold", label: "Ambang serang", min: 50, max: 600, step: 5, unit: "px/s" },
      { path: "orb.hitStopDuration", label: "Hit-stop", min: 0, max: 0.2, step: 0.01, unit: "s" },
    ],
  },
  {
    group: "Transform",
    items: [
      { path: "orb.transformDelay", label: "Jeda transform", min: 0, max: 1, step: 0.05, unit: "s" },
      { path: "orb.transformMinSpeed", label: "Kecepatan maks untuk kembali Biped", min: 5, max: 150, step: 5, unit: "px/s" },
    ],
  },
];

export function getByPath(obj, path) {
  return path.split(".").reduce((node, key) => (node == null ? undefined : node[key]), obj);
}

export function setByPath(obj, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  const target = keys.reduce((node, key) => node[key], obj);
  target[last] = value;
}

function decimalsOf(step) {
  const text = String(step);
  const dot = text.indexOf(".");
  return dot < 0 ? 0 : text.length - dot - 1;
}

/** Clamp to [min, max] and snap to the slider grid, avoiding float noise (0.1 + 0.2). */
export function snapToItem(value, item) {
  const clamped = Math.min(item.max, Math.max(item.min, value));
  const snapped = item.min + Math.round((clamped - item.min) / item.step) * item.step;
  const bounded = Math.min(item.max, Math.max(item.min, snapped));
  return Number(bounded.toFixed(decimalsOf(item.step)));
}

export function formatValue(value, item) {
  return Number(value).toFixed(decimalsOf(item.step));
}

export class TuningModel {
  constructor(config = CONFIG, schema = TUNING_SCHEMA) {
    this.config = config;
    this.schema = schema;
    this.items = schema.flatMap((group) => group.items);
    this.byPath = new Map(this.items.map((item) => [item.path, item]));
    // Defaults are captured once, before anything can change them.
    this.defaults = new Map(this.items.map((item) => [item.path, getByPath(config, item.path)]));
  }

  get(path) {
    return getByPath(this.config, path);
  }

  getDefault(path) {
    return this.defaults.get(path);
  }

  /** Returns the value actually stored (clamped and snapped), or undefined if rejected. */
  set(path, value) {
    const item = this.byPath.get(path);
    const number = Number(value);
    if (!item || !Number.isFinite(number)) return undefined;
    const stored = snapToItem(number, item);
    setByPath(this.config, path, stored);
    return stored;
  }

  reset(path) {
    if (!this.defaults.has(path)) return;
    setByPath(this.config, path, this.defaults.get(path));
  }

  resetAll() {
    for (const path of this.defaults.keys()) this.reset(path);
  }

  isChanged(path) {
    return this.get(path) !== this.defaults.get(path);
  }

  changedPaths() {
    return this.items.map((item) => item.path).filter((path) => this.isChanged(path));
  }

  /** Read-only numbers derived from the current values, useful when sizing level gaps. */
  derived() {
    const g = this.get("physics.gravity");
    const jump = Math.abs(this.get("biped.jumpSpeed"));
    const run = this.get("biped.runSpeed");
    const tile = this.config.physics.tileSize;
    if (!(g > 0)) return [];
    const height = (jump * jump) / (2 * g);
    const distance = ((2 * jump) / g) * run;
    return [
      { label: "Tinggi lompat penuh", value: `${height.toFixed(0)} px (${(height / tile).toFixed(1)} tile)` },
      { label: "Jarak lompat datar", value: `${distance.toFixed(0)} px (${(distance / tile).toFixed(1)} tile)` },
    ];
  }

  warnings() {
    const warnings = [];
    if (this.get("orb.attackSpeedThreshold") > this.get("orb.maxLaunchSpeed")) {
      warnings.push("Ambang serang lebih tinggi dari kecepatan tembak maks: Orb tidak bisa mengalahkan musuh.");
    }
    if (this.get("orb.transformMinSpeed") >= this.get("orb.attackSpeedThreshold")) {
      warnings.push("Ambang kembali ke Biped di atas ambang serang: Orb bisa jadi Biped saat masih menyala.");
    }
    return warnings;
  }

  /** Text to paste into settings.js. Changed values carry a comment with their default. */
  toSnippet() {
    const sections = new Map();
    for (const item of this.items) {
      const [section, key] = item.path.split(".");
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push({ item, key });
    }
    const lines = ["// UNIT-B tuning values. Paste into the matching sections of js/settings.js."];
    for (const [section, entries] of sections) {
      lines.push(`${section}: {`);
      for (const { item, key } of entries) {
        const value = this.get(item.path);
        const note = this.isChanged(item.path) ? ` // default ${this.defaults.get(item.path)}` : "";
        lines.push(`  ${key}: ${value},${note}`);
      }
      lines.push("},");
    }
    return lines.join("\n");
  }
}
