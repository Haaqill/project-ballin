import { CONFIG } from "./settings.js";
import {
  moveAabb,
  resolveCircleVsSolidTiles,
  isCircleGroundSupported,
  isCircleInsideSolid,
} from "./collision.js";

export function approach(value, target, amount) {
  if (value < target) return Math.min(value + amount, target);
  if (value > target) return Math.max(value - amount, target);
  return target;
}

export function computeLaunchVelocity(drag, config = CONFIG) {
  const dx = drag?.x ?? 0;
  const dy = drag?.y ?? 0;
  const pull = Math.hypot(dx, dy);
  const deadZone = config.orb.aimDeadZone ?? 0;
  const maxPull = config.orb.maxPullDistance;

  if (pull < deadZone || pull <= config.physics.epsilon || maxPull <= 0) {
    return { vx: 0, vy: 0, strength: 0, pull, cancelled: true };
  }

  const clampedPull = Math.min(pull, maxPull);
  const strength = clampedPull / maxPull;
  const speed = strength * config.orb.maxLaunchSpeed;
  const dirX = -dx / pull;
  const dirY = -dy / pull;

  const vx = dirX * speed;
  const vy = dirY * speed;

  return {
    vx: vx === 0 ? 0 : vx,
    vy: vy === 0 ? 0 : vy,
    strength,
    pull,
    cancelled: false,
  };
}

export function stepBiped(state, input, dt, level) {
  let next = { ...state };
  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const targetSpeed = direction * CONFIG.biped.runSpeed;
  const rate = direction === 0 ? CONFIG.biped.deceleration : CONFIG.biped.acceleration;
  next.vx = approach(next.vx, targetSpeed, rate * dt);

  if (input.jumpPressed) next.jumpBuffer = CONFIG.biped.jumpBufferTime;
  else next.jumpBuffer = Math.max(0, next.jumpBuffer - dt);

  if (next.ground) next.coyote = CONFIG.biped.coyoteTime;
  else next.coyote = Math.max(0, next.coyote - dt);

  if (next.jumpBuffer > 0 && next.coyote > 0) {
    next.vy = CONFIG.biped.jumpSpeed;
    next.jumpBuffer = 0;
    next.coyote = 0;
    next.ground = false;
  }
  if (input.jumpReleased && next.vy < 0) {
    next.vy *= CONFIG.biped.jumpCutMultiplier;
  }

  next.vy = Math.min(next.vy + CONFIG.physics.gravity * dt, CONFIG.physics.gravity);
  next = moveAabb(next, next.vx * dt, next.vy * dt, level);
  return next;
}

export function stepOrb(state, dt, level) {
  if (state.resting && state.vx === 0 && state.vy === 0 && isCircleGroundSupported(state, level)) {
    return {
      ...state,
      vx: 0,
      vy: 0,
      ground: true,
      ceiling: false,
      wallLeft: false,
      wallRight: false,
      impact: false,
      impactSpeed: 0,
      resting: true,
      restCounter: state.restCounter ?? CONFIG.orb.sleepStepsRequired,
      emergencyCorrection: false,
      solidInvariantViolation: null,
    };
  }

  let next = {
    ...state,
    vy: state.vy + CONFIG.orb.gravity * dt,
    resting: false,
  };
  const speedBeforeImpact = Math.hypot(next.vx, next.vy);
  const maxDisplacement = Math.hypot(next.vx * dt, next.vy * dt);
  const subSteps = Math.max(1, Math.ceil(maxDisplacement / Math.max(1, next.radius * CONFIG.contact.substepRadiusFactor)));
  const subDt = dt / subSteps;

  let ground = false;
  let ceiling = false;
  let wallLeft = false;
  let wallRight = false;
  let lastNormal = state.lastNormal ?? null;
  let contactTiles = [];
  let emergencyCorrection = false;

  for (let i = 0; i < subSteps; i += 1) {
    const candidate = {
      ...next,
      x: next.x + next.vx * subDt,
      y: next.y + next.vy * subDt,
    };
    const resolved = resolveCircleVsSolidTiles(candidate, level);
    next.x = resolved.x;
    next.y = resolved.y;
    next.vx = resolved.vx;
    next.vy = resolved.vy;

    if (resolved.ground) ground = true;
    if (resolved.ceiling) ceiling = true;
    if (resolved.wallLeft) wallLeft = true;
    if (resolved.wallRight) wallRight = true;
    if (resolved.lastNormal) lastNormal = resolved.lastNormal;
    if (resolved.contactTiles.length > 0) contactTiles = resolved.contactTiles;
    if (resolved.emergencyCorrection) emergencyCorrection = true;
  }

  next.ground = ground;
  next.ceiling = ceiling;
  next.wallLeft = wallLeft;
  next.wallRight = wallRight;
  next.lastNormal = lastNormal;
  next.contactTiles = contactTiles;
  next.emergencyCorrection = emergencyCorrection;
  next.impact = false;
  next.impactSpeed = 0;

  if (next.ground) {
    if (Math.abs(next.vx) < CONFIG.orb.rollingRestThreshold) {
      next.vx = 0;
    } else {
      const sign = Math.sign(next.vx);
      next.vx = sign * Math.max(
        0,
        Math.abs(next.vx) - CONFIG.orb.rollingFriction * dt,
      );
    }
  }

  const speedAfterImpact = Math.hypot(next.vx, next.vy);
  if (next.wallLeft || next.wallRight || next.ceiling || next.ground) {
    const impactLoss = speedBeforeImpact - speedAfterImpact;
    if (impactLoss > CONFIG.orb.attackSpeedThreshold * CONFIG.contact.impactLossFactor) {
      next.impact = true;
      // Speed just before the bounce: breakable things judge the hit by this, not by the
      // already-reduced speed after the bounce.
      next.impactSpeed = speedBeforeImpact;
    }
  }

  if (next.ground && speedAfterImpact < CONFIG.orb.sleepSpeedThreshold) {
    next.restCounter = (state.restCounter ?? 0) + 1;
    if (next.restCounter >= CONFIG.orb.sleepStepsRequired) {
      next.vx = 0;
      next.vy = 0;
      next.resting = true;
    }
  } else {
    next.restCounter = 0;
    next.resting = false;
  }

  next.solidInvariantViolation = isCircleInsideSolid(next, level, CONFIG.contact.solidTolerance);
  return next;
}

export function predictOrbTrajectory(state, level, sampleCount = CONFIG.contact.predictSamples, stepsPerPoint = CONFIG.contact.predictStepsPerPoint) {
  const points = [];
  let next = { ...state, resting: false, restCounter: 0 };
  const dt = CONFIG.loop.fixedStep;

  for (let i = 0; i < sampleCount * stepsPerPoint; i += 1) {
    next = stepOrb(next, dt, level);
    if ((i + 1) % stepsPerPoint === 0) {
      points.push({ x: next.x, y: next.y });
    }
  }
  return points;
}
