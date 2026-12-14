// TLDR Player abilities and their shared energy budget. One entry per air ability.
import { CONFIG } from "./settings.js";

export function resetKit(player) {
  player.energy = CONFIG.energy.max;
  player.slamming = false;
  player.focusing = false;
  player.invulnerable = 0;
}

export function spendEnergy(player, cost) {
  if (player.energy < cost) return false;
  player.energy -= cost;
  return true;
}

const AIR_ABILITIES = Object.freeze({
  doublejump(player, input) {
    if (player.ground) {
      player.airJumps = CONFIG.movement.airJumps;
      return;
    }
    const wallJumping = player.abilities.includes("walljump") && (player.wallLeft || player.wallRight);
    if (wallJumping || player.coyote > 0 || !(player.airJumps > 0) || !input.wasPressed("jump")) return;
    if (!spendEnergy(player, CONFIG.energy.doubleJumpCost)) return;
    player.airJumps -= 1;
    player.vy = CONFIG.movement.airJumpSpeed;
    player.jumpBuffer = 0;
    player.justJumped = true;
  },
  glide(player, input, dt) {
    if (player.ground || player.slamming || !input.isHeld("jump") || player.vy <= CONFIG.movement.glideFallSpeed) return;
    if (spendEnergy(player, CONFIG.energy.glideDrain * dt)) player.vy = CONFIG.movement.glideFallSpeed;
  },
  slam(player, input) {
    if (player.ground) {
      // rebound: landing a slam launches the player high
      if (player.slamming && player.abilities.includes("rebound")) {
        player.vy = CONFIG.movement.reboundSpeed;
        player.ground = false;
        player.coyote = 0;
        player.jumpBuffer = 0;
        player.justJumped = true;
      }
      player.slamming = false;
      return;
    }
    if (!player.slamming && input.wasPressed("slam") && spendEnergy(player, CONFIG.energy.slamCost)) player.slamming = true;
    if (!player.slamming) return;
    player.vx = 0;
    player.vy = CONFIG.movement.slamSpeed;
  },
});

// TLDR Runs every step, in both modes: regen, shield grace, focus (slow time).
export function updateKit(player, input, dt) {
  const e = CONFIG.energy;
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.focusing = player.abilities.includes("focus") && input.isHeld("focus") &&
    spendEnergy(player, e.focusDrain * dt);
  if (player.ground && !player.focusing) player.energy = Math.min(e.max, player.energy + e.regen * dt);
}

export function applyAirAbilities(player, input, dt) {
  for (const name of player.abilities) AIR_ABILITIES[name]?.(player, input, dt);
}

// TLDR True when the shield soaks this death.
export function absorbHit(player, cause) {
  if (player.invulnerable > 0 && CONFIG.shield.blocks.includes(cause)) return true;
  if (!player.shield || !CONFIG.shield.blocks.includes(cause)) return false;
  player.shield = false;
  player.invulnerable = CONFIG.shield.graceTime;
  return true;
}
