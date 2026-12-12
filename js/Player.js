import { CONFIG } from "./settings.js";
import { Entity } from "./Entity.js";
import { stepBiped, stepOrb, computeLaunchVelocity } from "./step.js";
import { isSolidTile } from "./collision.js";
import { Sprites } from "./Sprites.js";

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

    if (this.mode === "orb") {
      this.updateOrb(dt, input, level);
      return;
    }

    const wasGround = this.ground;
    const prevVy = this.vy;
    const next = stepBiped(this, {
      left: input.isHeld("left"),
      right: input.isHeld("right"),
      jumpPressed: input.wasPressed("jump"),
      jumpReleased: input.wasReleased("jump"),
    }, dt, level);
    if (!wasGround && next.ground && prevVy > 40) {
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
    this.state = this.ground ? (Math.abs(this.vx) > 0 ? "run" : "idle") : (this.vy < 0 ? "jump" : "fall");
  }

  tryTransform(level) {
    if (this.transformDelay > 0) {
      this.transformFeedbackTimer = CONFIG.orb.transformFeedbackTime;
      return;
    }

    if (this.mode === "biped") {
      const momentum = { vx: this.vx, vy: this.vy };
      this.mode = "orb";
      this.state = "orb";
      this.width = CONFIG.orb.diameter;
      this.height = CONFIG.orb.diameter;
      this.x += (CONFIG.biped.width - CONFIG.orb.diameter) / 2;
      this.y += CONFIG.biped.height - CONFIG.orb.diameter;
      this.prevX = this.x;
      this.prevY = this.y;
      this.vx = momentum.vx;
      this.vy = momentum.vy;
      this.radius = CONFIG.orb.radius;
      this.resting = false;
      this.restCounter = 0;
      this.transformDelay = CONFIG.orb.transformDelay;
      this.isAiming = !this.ground;
      this.aimAnchor = null;
      this.aimMouse = null;
      this.bus?.emit("mode:changed", { mode: "orb", airShot: this.isAiming });
      return;
    }

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > CONFIG.orb.transformMinSpeed) {
      this.transformFeedbackTimer = CONFIG.orb.transformFeedbackTime;
      return;
    }

    const standingWidth = CONFIG.biped.width;
    const standingHeight = CONFIG.biped.height;
    const baseStandingX = this.x + this.radius - standingWidth / 2;
    const standingY = this.y + CONFIG.orb.diameter - standingHeight;

    let chosenX = null;
    const maxOffset = CONFIG.orb.transformHorizontalSearch ?? 0;
    for (let offset = 0; offset <= maxOffset; offset += 1) {
      const candidates = offset === 0 ? [0] : [offset, -offset];
      for (const dx of candidates) {
        const box = {
          x: baseStandingX + dx,
          y: standingY,
          width: standingWidth,
          height: standingHeight,
        };
        if (this.hasStandingRoom(level, box)) {
          chosenX = box.x;
          break;
        }
      }
      if (chosenX !== null) break;
    }

    if (chosenX === null) {
      this.transformFeedbackTimer = CONFIG.orb.transformFeedbackTime;
      return;
    }

    this.mode = "biped";
    this.state = "idle";
    this.isAiming = false;
    this.aimAnchor = null;
    this.aimMouse = null;
    this.resting = false;
    this.restCounter = 0;
    this.x = chosenX;
    this.y = standingY;
    this.prevX = this.x;
    this.prevY = this.y;
    this.width = standingWidth;
    this.height = standingHeight;
    this.vx = 0;
    this.vy = 0;
    this.ground = false;
    this.coyote = CONFIG.biped.coyoteTime;
    this.jumpBuffer = 0;
    this.transformDelay = CONFIG.orb.transformDelay;
    this.bus?.emit("mode:changed", { mode: "biped" });
  }

  hasStandingRoom(level, box) {
    const tileSize = CONFIG.physics.tileSize;
    const left = Math.floor(box.x / tileSize);
    const right = Math.floor((box.x + box.width - CONFIG.physics.epsilon) / tileSize);
    const top = Math.floor(box.y / tileSize);
    const bottom = Math.floor((box.y + box.height - CONFIG.physics.epsilon) / tileSize);
    for (let ty = top; ty <= bottom; ty += 1) {
      for (let tx = left; tx <= right; tx += 1) {
        if (isSolidTile(level, tx, ty)) return false;
      }
    }
    return true;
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
    if (this.mode !== "orb") return;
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
    this.vx = launch.vx;
    this.vy = launch.vy;
    this.resting = false;
    this.restCounter = 0;
    return true;
  }

  respawn(level, bus) {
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

  applyCheckpoint(checkpoint) {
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
    this.isAiming = false;
    this.aimAnchor = null;
    this.aimMouse = null;
  }

  render(ctx, alpha = 1) {
    const drawX = this.prevX + (this.x - this.prevX) * alpha;
    const drawY = this.prevY + (this.y - this.prevY) * alpha;
    if (this.mode === "orb") {
      const cx = drawX + this.radius;
      const cy = drawY + this.radius;
      const speed = Math.hypot(this.vx, this.vy);
      const charged = speed >= CONFIG.orb.attackSpeedThreshold;
      const sprite = Sprites.get(charged ? "orb_charged" : "orb_normal");
      if (sprite) {
        ctx.save();
        if (charged) {
          ctx.shadowBlur = 10;
          ctx.shadowColor = CONFIG.theme.warehouse.playerAccent;
        }
        ctx.drawImage(sprite, Math.round(drawX), Math.round(drawY));
        ctx.restore();
      } else {
        ctx.save();
        ctx.shadowBlur = charged ? 12 : 0;
        ctx.shadowColor = CONFIG.theme.warehouse.playerAccent;
        ctx.fillStyle = charged
          ? CONFIG.theme.warehouse.playerAccent
          : CONFIG.theme.warehouse.player;
        ctx.beginPath();
        ctx.arc(Math.round(cx), Math.round(cy), this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (this.transformFeedbackTimer > 0) {
        ctx.strokeStyle = "#ff7b72";
        ctx.strokeRect(
          Math.round(cx - 10),
          Math.round(cy - 10),
          20,
          20,
        );
      }
      return;
    }
    const frame = Math.floor(this.animTimer * 10) % 4;
    const spriteName = this.state === "run"
      ? "biped_run"
      : this.state === "jump"
        ? "biped_jump"
        : this.state === "fall"
          ? "biped_fall"
          : "biped_idle";
    const sprite = Sprites.get(spriteName, frame);
    if (sprite) {
      ctx.drawImage(sprite, Math.round(drawX), Math.round(drawY));
      return;
    }
    ctx.fillStyle = CONFIG.theme.warehouse.player;
    ctx.fillRect(Math.round(drawX), Math.round(drawY), this.width, this.height);
    ctx.fillStyle = CONFIG.theme.warehouse.playerAccent;
    ctx.fillRect(Math.round(drawX), Math.round(drawY), this.width, 3);
  }
}
