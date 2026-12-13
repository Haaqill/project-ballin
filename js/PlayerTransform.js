// TLDR Biped <-> Orb transform rules, split out of Player (state in, state mutated on the player).
import { CONFIG } from "./settings.js";
import { isSolidTile, aabbTileBounds } from "./collision.js";

// TLDR True when no solid tile overlaps the standing box.
export function hasStandingRoom(level, box) {
  const { left, right, top, bottom } = aabbTileBounds(box);
  for (let ty = top; ty <= bottom; ty += 1) {
    for (let tx = left; tx <= right; tx += 1) {
      if (isSolidTile(level, tx, ty)) return false;
    }
  }
  return true;
}

// TLDR Search x offsets 0, +1, -1, +2, -2 ... for a standing spot; null if none.
function findStandingX(level, baseX, y) {
  const { width, height } = CONFIG.biped;
  const maxOffset = CONFIG.orb.transformHorizontalSearch ?? 0;
  for (let offset = 0; offset <= maxOffset; offset += 1) {
    for (const dx of offset === 0 ? [0] : [offset, -offset]) {
      const box = { x: baseX + dx, y, width, height };
      if (hasStandingRoom(level, box)) return box.x;
    }
  }
  return null;
}

function toOrb(p) {
  const { biped, orb } = CONFIG;
  p.mode = "orb";
  p.state = "orb";
  p.width = orb.diameter;
  p.height = orb.diameter;
  p.x += (biped.width - orb.diameter) / 2;
  p.y += biped.height - orb.diameter;
  p.prevX = p.x;
  p.prevY = p.y;
  p.radius = orb.radius;
  p.resting = false;
  p.restCounter = 0;
  p.transformDelay = orb.transformDelay;
  p.cancelAim();
  p.isAiming = !p.ground;
  p.bus?.emit("mode:changed", { mode: "orb", airShot: p.isAiming });
}

function toBiped(p, level) {
  const { biped, orb } = CONFIG;
  if (Math.hypot(p.vx, p.vy) > orb.transformMinSpeed) {
    p.transformFeedbackTimer = orb.transformFeedbackTime;
    return;
  }
  const standingY = p.y + orb.diameter - biped.height;
  const chosenX = findStandingX(level, p.x + p.radius - biped.width / 2, standingY);
  if (chosenX === null) {
    p.transformFeedbackTimer = orb.transformFeedbackTime;
    return;
  }
  p.mode = "biped";
  p.state = "idle";
  p.cancelAim();
  p.resting = false;
  p.restCounter = 0;
  p.x = chosenX;
  p.y = standingY;
  p.prevX = p.x;
  p.prevY = p.y;
  p.width = biped.width;
  p.height = biped.height;
  p.vx = 0;
  p.vy = 0;
  p.ground = false;
  p.coyote = biped.coyoteTime;
  p.jumpBuffer = 0;
  p.transformDelay = orb.transformDelay;
  p.bus?.emit("mode:changed", { mode: "biped" });
}

// TLDR Toggle mode unless on cooldown; blocked attempts set the feedback timer.
export function tryTransform(p, level) {
  if (p.transformDelay > 0 || p.zoneMode === p.mode) {
    p.transformFeedbackTimer = CONFIG.orb.transformFeedbackTime;
    return;
  }
  if (p.mode === "biped") toOrb(p);
  else toBiped(p, level);
}
