import { CONFIG } from "./settings.js";
import { Entity } from "./Entity.js";
import { stepBiped, stepOrb, computeLaunchVelocity } from "./step.js";
import { moveAabb } from "./collision.js";
import { tryTransform, hasStandingRoom } from "./PlayerTransform.js";
import { applyAirAbilities, updateKit, resetKit, spendEnergy } from "./abilities.js";
import { renderPlayer } from "./PlayerView.js";

export class Player extends Entity {
  constructor({ x, y, bus = null }) {
    super({
      x,
      y: y - CONFIG.biped.height,
      width: CONFIG.biped.width,
      height: CONFIG.biped.height,
      tag: "player",
    });
    this.prevX = this.x;
    this.prevY = this.y;
    this.mode = "biped";
    this.state = "idle";
    this.ground = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.abilities = [];
    this.bus = bus;
    this.transformDelay = 0;
    this.transformFeedbackTimer = 0;
    this.isAiming = false;
    this.aimAnchor = null;
    this.aimMouse = null;
    this.combo = 0;
    this.comboResetTimer = 0;
    this.radius = CONFIG.orb.radius;
    this.charges = CONFIG.orb.maxCharges;
    this.refillTimer = 0;
    this.resting = false;
    this.restCounter = 0;
    this.lastNormal = null;
    this.contactTiles = [];
    this.emergencyCorrection = false;
    this.solidInvariantViolation = null;
    this.checkpoint = null;
    this.animTimer = 0;
    this.justJumped = false;
    this.justLanded = false;
    this.shield = false;
    resetKit(this);
  }

  update(dt, input, level) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.justJumped = false;
    this.justLanded = false;
    this.animTimer += dt;
    this.transformDelay = Math.max(0, this.transformDelay - dt);
    this.transformFeedbackTimer = Math.max(0, this.transformFeedbackTimer - dt);

    if (input.wasPressed("transform")) {
      this.tryTransform(level);
    }
    this.zoneMode = null; // zones re-apply it after this step

    this.updateRefill(dt);
    updateKit(this, input, dt);

    if (this.mode === "orb") {
      this.updateOrb(dt, input, level);
      return;
    }

    if (this.updateDash(dt, input, level)) return;
    const wallSide = this.wallLeft ? 1 : this.wallRight ? -1 : 0;
    if (this.abilities.includes("walljump") && !this.ground && wallSide && input.wasPressed("jump")) {
      this.vy = CONFIG.biped.jumpSpeed;
      this.vx = wallSide * CONFIG.biped.runSpeed * 1.4;
      this.justJumped = true;
    }

    const wasGround = this.ground;
    const prevVy = this.vy;
    const next = stepBiped(this, {
      left: input.isHeld("left"),
      right: input.isHeld("right"),
      jumpPressed: input.wasPressed("jump"),
      jumpReleased: input.wasReleased("jump"),
    }, dt, level);
    if (!wasGround && next.ground && prevVy > CONFIG.contact.landingVelocity) {
      this.justLanded = true;
    }
    if (wasGround && !next.ground && next.vy < 0) {
      this.justJumped = true;
    }
    this.x = next.x;
    this.y = next.y;
    this.vx = next.vx;
    this.vy = next.vy;
    this.ground = next.ground;
    this.coyote = next.coyote;
    this.jumpBuffer = next.jumpBuffer;
    this.wallLeft = next.wallLeft;
    this.wallRight = next.wallRight;
    applyAirAbilities(this, input, dt);
    this.state = this.ground ? (Math.abs(this.vx) > 0 ? "run" : "idle") : (this.vy < 0 ? "jump" : "fall");
  }

  // TLDR Sling charges come back only after settling: quick as Biped, slow as resting Orb.
  updateRefill(dt) {
    const { maxCharges, groundRefillDelay, orbRestRefillDelay } = CONFIG.orb;
    const settled = this.mode === "orb" ? this.resting : this.ground;
    this.refillTimer = settled && !this.isAiming ? this.refillTimer + dt : 0;
    const delay = this.mode === "orb" ? orbRestRefillDelay : groundRefillDelay;
    if (this.refillTimer >= delay) this.charges = maxCharges;
  }

  refillNow() {
    this.charges = CONFIG.orb.maxCharges;
    this.refillTimer = 0;
  }

  // TLDR Short flat burst, once per airtime.
  updateDash(dt, input, level) {
    if (input.isHeld("right")) this.facing = 1;
    if (input.isHeld("left")) this.facing = -1;
    if (this.ground) this.dashReady = true;
    if (this.abilities.includes("dash") && this.dashReady && input.wasPressed("dash") && spendEnergy(this, CONFIG.energy.dashCost)) {
      this.dashTimer = CONFIG.movement.dashTime;
      this.dashReady = false;
    }
    if (!(this.dashTimer > 0)) return false;
    this.dashTimer -= dt;
    const next = moveAabb(this, (this.facing ?? 1) * CONFIG.movement.dashSpeed * dt, 0, level);
    this.x = next.x;
    this.vx = (this.facing ?? 1) * CONFIG.biped.runSpeed;
    this.vy = 0;
    this.ground = false;
    return true;
  }

  tryTransform(level) {
    tryTransform(this, level);
  }

  hasStandingRoom(level, box) {
    return hasStandingRoom(level, box);
  }

  updateOrb(dt, input, level) {
    if (!this.isAiming) {
      const state = {
        x: this.x + this.radius,
        y: this.y + this.radius,
        radius: this.radius,
        vx: this.vx,
        vy: this.vy,
        resting: this.resting,
        restCounter: this.restCounter,
        lastNormal: this.lastNormal,
      };
      const next = stepOrb(state, dt, level);
      this.x = next.x - this.radius;
      this.y = next.y - this.radius;
      this.vx = next.vx;
      this.vy = next.vy;
      this.ground = next.ground;
      this.resting = next.resting;
      this.restCounter = next.restCounter;
      this.lastNormal = next.lastNormal;
      this.contactTiles = next.contactTiles ?? [];
      this.emergencyCorrection = next.emergencyCorrection ?? false;
      this.solidInvariantViolation = next.solidInvariantViolation ?? null;
      if (this.resting) {
        this.prevX = this.x;
        this.prevY = this.y;
      }
      this.lastImpact = next.impact;
      this.lastImpactSpeed = next.impactSpeed ?? 0;
      this.updateCombo(dt);
    }
  }

  updateCombo(dt) {
    const speed = Math.hypot(this.vx, this.vy);
    if (speed < CONFIG.orb.stopSpeedThreshold || (this.ground && speed < CONFIG.orb.attackSpeedThreshold)) {
      this.comboResetTimer += dt;
      if (this.comboResetTimer >= CONFIG.orb.comboGroundTime) {
        this.combo = 0;
        this.comboResetTimer = 0;
      }
    } else {
      this.comboResetTimer = 0;
    }
  }

  beginAim(screenMouse) {
    if (this.mode !== "orb" || this.charges <= 0) return;
    this.isAiming = true;
    this.aimAnchor = { x: screenMouse.x, y: screenMouse.y };
    this.aimMouse = { x: screenMouse.x, y: screenMouse.y };
  }

  updateAim(screenMouse) {
    if (!this.isAiming) return;
    this.aimMouse = { x: screenMouse.x, y: screenMouse.y };
  }

  cancelAim() {
    this.isAiming = false;
    this.aimAnchor = null;
    this.aimMouse = null;
  }

  getAimDrag() {
    if (!this.isAiming || !this.aimAnchor) return { x: 0, y: 0 };
    const mouse = this.aimMouse ?? this.aimAnchor;
    return {
      x: mouse.x - this.aimAnchor.x,
      y: mouse.y - this.aimAnchor.y,
    };
  }

  launch(screenMouse) {
    if (!this.isAiming || !this.aimAnchor) return false;
    if (screenMouse) {
      this.aimMouse = { x: screenMouse.x, y: screenMouse.y };
    }
    const drag = this.getAimDrag();
    const launch = computeLaunchVelocity(drag, CONFIG);
    this.cancelAim();
    if (launch.cancelled) {
      return false;
    }
    this.charges -= 1;
    this.refillTimer = 0;
    this.vx = launch.vx;
    this.vy = launch.vy;
    this.resting = false;
    this.restCounter = 0;
    return true;
  }

  respawn(level, bus) {
    this.refillNow();
    const start = level.entities.find((entity) => entity.type === "PlayerStart");
    if (!start) return;
    this.x = start.x;
    this.y = start.y - this.height;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.ground = false;
    this.resting = false;
    this.restCounter = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.cancelAim();
    bus.emit("player:died", { cause: "fall", respawned: true });
  }

  // TLDR Reset to biped standing at a PlayerStart entity.
  resetToStart(start) {
    this.refillNow();
    this.mode = "biped";
    this.state = "idle";
    this.width = CONFIG.biped.width;
    this.height = CONFIG.biped.height;
    this.x = start.x;
    this.y = start.y - this.height;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.ground = false;
    this.resting = false;
    this.restCounter = 0;
    this.cancelAim();
  }

  applyCheckpoint(checkpoint) {
    this.refillNow();
    if (!checkpoint) return;
    if (checkpoint.mode === "orb") {
      this.mode = "orb";
      this.state = "orb";
      this.width = CONFIG.orb.diameter;
      this.height = CONFIG.orb.diameter;
      this.radius = CONFIG.orb.radius;
      this.x = checkpoint.orbX ?? checkpoint.x;
      this.y = checkpoint.orbY ?? (checkpoint.y - CONFIG.orb.diameter);
    } else {
      this.mode = "biped";
      this.state = "idle";
      this.width = CONFIG.biped.width;
      this.height = CONFIG.biped.height;
      this.x = checkpoint.x;
      this.y = checkpoint.y - CONFIG.biped.height;
      this.radius = CONFIG.orb.radius;
    }
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.ground = false;
    this.resting = false;
    this.restCounter = 0;
    this.cancelAim();
  }

  render(ctx, alpha = 1) {
    renderPlayer(ctx, this, alpha);
  }
}
