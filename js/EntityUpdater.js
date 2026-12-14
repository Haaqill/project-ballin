// TLDR Per-entity-type update strategies; add a type = add one table entry.
import { CONFIG } from "./settings.js";

const centerDistance = (a, b) =>
  Math.hypot(a.x + a.width / 2 - (b.x + b.width / 2), a.y + a.height / 2 - (b.y + b.height / 2));

// TLDR Shared context for every updater.
// ctx = { dt, level, player, game, scene }
const enemyUpdate = (e, c) => e.update(c.dt, c.level, c.player, c.game.bus);
const playerBus = (e, c) => e.update(c.dt, c.player, c.game.bus);

export const UPDATERS = Object.freeze({
  Roller: enemyUpdate,
  Hopper: enemyUpdate,
  Drone: enemyUpdate,
  Charger: enemyUpdate,
  Brute: enemyUpdate,
  SawBlade: playerBus,
  JumpPad: playerBus,
  WindZone: (e, c) => e.update(c.dt, c.player),
  CrumblePlatform: playerBus,
  Teleporter: (e, c) => e.update(c.dt, c.player, c.game.bus, c.level),
  Spiker: enemyUpdate,
  Turret: (e, c) => e.update(c.dt, c.level, c.player, c.game.bus, c.scene),
  // TLDR Lever toggles once per press; latch blocks hold-repeat.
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
    if (!input.isHeld("interact")) return;
    const direction = input.isHeld("right") ? 1 : input.isHeld("left") ? -1 : 0;
    if (direction !== 0 && e.isPushableBy(c.player, direction)) e.push(direction, c.level);
  },
  ImpactButton: (e, c) => e.update(c.dt, c.player, c.level, c.game.bus),
  BreakablePanel: playerBus,
  Bumper: playerBus,
  LaserGrid: playerBus,
  Checkpoint: playerBus,
  FakeWall: (e, c) => e.update(c.dt, c.player),
  Conveyor: (e, c) => e.update(c.dt, c.player, c.level),
  BlinkBlock: (e, c) => e.update(c.dt, c.player),
  Crystal: (e, c) => e.update(c.dt, c.player),
  Lava: playerBus,
  HiddenBlock: playerBus,
  PopSpike: playerBus,
  Dropper: playerBus,
  FakeFloor: playerBus,
  FakeChip: playerBus,
  FakeCheckpoint: playerBus,
  FakeGoal: playerBus,
  RunGoal: playerBus,
  Chaser: playerBus,
  Terrain: (e, c) => e.update(c.dt, c.player),
  Piston: playerBus,
  Orbiter: playerBus,
  Meteor: playerBus,
  Seeker: enemyUpdate,
  SlidePlatform: (e, c) => e.update(c.dt, c.player, c.game.bus, c.level),
  JumpVanish: (e, c) => e.update(c.dt, c.player),
  FlipBelt: (e, c) => e.update(c.dt, c.player, c.level),

  Jammer: (e, c) => e.update(c.dt, c.player),
  ShieldPickup: (e, c) => e.update(c.dt, c.player),
  Lamp: (e, c) => e.update(c.dt, c.player),
  ModeZone: (e, c) => e.update(c.dt, c.player, c.level),
  Goal: (e, c) => e.update(c.dt, c.player, c.game.bus, c.level),
  Collectible: playerBus,
  Terminal(e, c) {
    e.update(c.player);
    if (e.active) c.scene.activeTerminalText = e.text;
  },
});

export function updateEntities(ctx) {
  for (const entity of ctx.level.dynamicEntities) UPDATERS[entity.type]?.(entity, ctx);
}
