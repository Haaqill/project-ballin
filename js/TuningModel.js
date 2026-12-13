// TLDR Tuning values logic, no DOM.
import { CONFIG } from "./settings.js";

import { TUNING_SCHEMA } from "./tuningSchema.js";

export { TUNING_SCHEMA };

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

// TLDR Clamp and snap to the slider grid.
// also removes float noise (0.1 + 0.2)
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
    // TLDR Capture defaults once, before anything changes them.
    this.defaults = new Map(this.items.map((item) => [item.path, getByPath(config, item.path)]));
  }

  get(path) {
    return getByPath(this.config, path);
  }

  getDefault(path) {
    return this.defaults.get(path);
  }

  // TLDR Return the stored (clamped, snapped) value, or undefined if rejected.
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

  // TLDR Read-only derived numbers for sizing level gaps.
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

  // TLDR Build the settings.js snippet; changed values note their default.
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
