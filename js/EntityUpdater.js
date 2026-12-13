// TLDR Per-entity-type update strategies; add a type = add one table entry.
import { CONFIG } from "./settings.js";
import { aabbOverlap } from "./geometry.js";

const centerDistance = (a, b) =>
  Math.hypot(a.x + a.width / 2 - (b.x + b.width / 2), a.y + a.height / 2 - (b.y + b.height / 2));

// ctx = { dt, level, player, game, scene }
const enemyUpdate = (e, c) => e.update(c.dt, c.level, c.player, c.game.bus);
const playerBus = (e, c) => e.update(c.dt, c.player, c.game.bus);

export const UPDATERS = Object.freeze({
  Roller: enemyUpdate,
  Spiker: enemyUpdate,
  Turret: (e, c) => e.update(c.dt, c.level, c.player, c.game.bus, c.scene),
  // Lever toggles once per press while player is near (latch prevents hold-repeat).
  Lever(e, c) {
    const input = c.game.input;
    const near = centerDistance(c.player, e) <= CONFIG.objects.interactionDistance;
    const pressed = input.wasPressed("interact") || input.isHeld("interact");
    if (!pressed) e._interactLatch = false;
    else if (near && !e._interactLatch && e.interact(c.player, c.game.bus, c.level)) e._interactLatch = true;
  },
  Crate(e, c) {
    const input = c.game.input;
    e.update(c.dt, c.level);
    if (!input.isHeld("interact") || c.player.mode !== "biped" || !aabbOverlap(c.player, e)) return;
    const direction = input.isHeld("right") ? 1 : input.isHeld("left") ? -1 : 0;
    if (direction !== 0) e.push(direction, c.level);
  },
  ImpactButton: (e, c) => e.update(c.dt, c.player, c.level, c.game.bus),
  BreakablePanel: playerBus,
  Bumper: (e, c) => e.update(c.dt, c.player),
  LaserGrid: playerBus,
  Checkpoint: playerBus,
  Goal: playerBus,
  Collectible: playerBus,
  Terminal(e, c) {
    e.update(c.player);
    if (e.active) c.scene.activeTerminalText = e.text;
  },
});

export function updateEntities(ctx) {
  for (const entity of ctx.level.dynamicEntities) UPDATERS[entity.type]?.(entity, ctx);
}
