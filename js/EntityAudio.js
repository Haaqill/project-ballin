import { CONFIG } from "./settings.js";
import { ENTITY_CUES, PROJECTILE_SOUNDS } from "./audioEntities.js";

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// TLDR Turns entity state changes (ENTITY_CUES) and projectiles into positional sounds.
// Owns no gameplay state; reads entities only. Per-entity memory lives in a WeakMap.
export class EntityAudio {
  constructor(audio, random = Math.random) {
    this.audio = audio;
    this.random = random;
    this.reset();
  }

  reset() {
    this.memory = new WeakMap();
    this.projectiles = new Set();
    this.level = null;
    this.accumulated = 0;
  }

  // TLDR ctx = {level, player, projectiles}. Cheap per call; entity scan is throttled to CONFIG.audio.world.interval.
  update(dt, ctx) {
    if (!this.audio || !ctx.level) return;
    this.trackProjectiles(ctx);
    this.accumulated += dt;
    if (this.accumulated < CONFIG.audio.world.interval) return;
    const step = this.accumulated;
    this.accumulated = 0;
    for (const entity of ctx.level.dynamicEntities) {
      const cues = ENTITY_CUES[entity.type];
      if (!cues || entity.dead) continue;
      let memory = this.memory.get(entity);
      if (!memory) {
        memory = cues.map(() => ({}));
        this.memory.set(entity, memory);
      }
      cues.forEach((cue, index) => this.run(cue, entity, memory[index], step, ctx));
    }
  }

  run(cue, entity, slot, step, ctx) {
    switch (cue.kind) {
      case "edge": return this.runEdge(cue, entity, slot, ctx);
      case "state": return this.runState(cue, entity, slot, ctx);
      case "pulse": return this.runPulse(cue, entity, slot, step, ctx);
      case "travel": return this.runTravel(cue, entity, slot, ctx);
      case "settle": return this.runSettle(cue, entity, slot);
      default: return undefined;
    }
  }

  runEdge(cue, entity, slot, ctx) {
    const value = cue.read(entity, ctx);
    if (slot.seen) {
      if (cue.rise && value > slot.prev) this.fire(cue.rise, entity);
      if (cue.fall && value < slot.prev) this.fire(cue.fall, entity);
      if (cue.change && value !== slot.prev) this.fire(cue.change, entity);
    }
    slot.prev = value;
    slot.seen = true;
  }

  runState(cue, entity, slot, ctx) {
    const value = cue.read(entity, ctx);
    if (slot.seen && value !== slot.prev && cue.to[value]) this.fire(cue.to[value], entity);
    slot.prev = value;
    slot.seen = true;
  }

  runPulse(cue, entity, slot, step, ctx) {
    if (cue.when && !cue.when(entity, ctx)) return;
    slot.acc = (slot.acc ?? this.random() * cue.every) + step;
    if (slot.acc < cue.every) return;
    slot.acc %= cue.every;
    this.fire(cue.sound, entity);
  }

  runTravel(cue, entity, slot, ctx) {
    const moved = slot.last == null ? 0 : Math.min(Math.abs(entity[cue.axis] - slot.last), cue.every);
    slot.last = entity[cue.axis];
    if (cue.when && !cue.when(entity, ctx)) return;
    slot.acc = (slot.acc ?? 0) + moved;
    if (slot.acc < cue.every) return;
    slot.acc %= cue.every;
    this.fire(cue.sound, entity);
  }

  runSettle(cue, entity, slot) {
    const moving = slot.last != null && Math.abs(entity[cue.axis] - slot.last) > cue.minMove;
    slot.last = entity[cue.axis];
    if (slot.moving && !moving) this.fire(cue.sound, entity);
    slot.moving = moving;
  }

  trackProjectiles({ level, projectiles = [] }) {
    if (level !== this.level) {
      this.level = level;
      this.projectiles = new Set(projectiles);
      return;
    }
    const current = new Set(projectiles);
    for (const projectile of current) {
      if (!this.projectiles.has(projectile)) this.fire(PROJECTILE_SOUNDS.spawn, projectile, projectile.radius);
    }
    for (const projectile of this.projectiles) {
      if (!current.has(projectile) && projectile.dead) this.fire(PROJECTILE_SOUNDS.hit, projectile, projectile.radius);
    }
    this.projectiles = current;
  }

  // TLDR Play at the point of the entity's box nearest the listener (so wide zones are heard from where you stand).
  fire(spec, entity, inset = 0) {
    const { sound, rate, gain } = typeof spec === "string" ? { sound: spec } : spec;
    const listener = this.audio.listener;
    const width = entity.width || inset * 2;
    const height = entity.height || inset * 2;
    const at = listener
      ? { x: clamp(listener.x, entity.x, entity.x + width), y: clamp(listener.y, entity.y, entity.y + height) }
      : { x: entity.x + width / 2, y: entity.y + height / 2 };
    this.audio.play(sound, { at, rate, gain });
  }
}
