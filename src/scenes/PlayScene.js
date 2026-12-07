import { CONFIG } from "../config.js";
import { Level } from "../level/Level.js";
import { Player } from "../entities/Player.js";
import { computeLaunchVelocity, predictOrbTrajectory } from "../physics/step.js";
import { DebugOverlay } from "../debug/DebugOverlay.js";

export class PlayScene {
  constructor(game) {
    this.game = game;
    this.level = null;
    this.player = null;
    this.loadingError = null;
    this.debugOverlay = new DebugOverlay();
    this.projectiles = [];
    this.deathTimer = 0;
    this.deathCause = null;
    this.unsubscribeDeath = this.game.bus.on("player:died", (payload) => {
      this.handleDeath(payload.cause ?? "unknown");
    });
    this.loadPromise = this.reloadLevel();
  }

  enter() {
    this.game.bus.emit("scene:entered", { scene: "play" });
  }

  async reloadLevel() {
    this.loadingError = null;
    try {
      const response = await fetch("./src/level/data/level_01.json", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Unable to load level_01.json (HTTP ${response.status})`);
      }
      const data = await response.json();
      this.level = new Level(data);
      const start = this.level.entities.find((entity) => entity.type === "PlayerStart");
      if (!start) {
        throw new Error("Level validation failed: no PlayerStart entity was found");
      }
      this.player = new Player({
        x: start.x,
        y: start.y,
        bus: this.game.bus,
      });
      this.projectiles.length = 0;
    } catch (error) {
      this.loadingError = error instanceof Error ? error.message : String(error);
    }
  }

  update(dt) {
    if (this.game.input.wasPressed("debug")) {
      this.debugOverlay.toggle();
    }
    if (this.game.input.wasPressed("reload")) {
      this.loadPromise = this.reloadLevel();
      return;
    }
    if (!this.level || !this.player) return;
    if (this.deathTimer > 0) {
      this.deathTimer -= dt;
      if (this.deathTimer <= 0) {
        this.respawn();
      }
      return;
    }
    this.player.update(dt, this.game.input, this.level);
    this.updateEntities(dt);
    if (this.player.emergencyCorrection) {
      this.debugOverlay.recordWarning(
        `Emergency collision correction at (${this.player.x.toFixed(2)}, ${this.player.y.toFixed(2)})`,
      );
    }
    if (this.player.solidInvariantViolation) {
      const v = this.player.solidInvariantViolation;
      this.debugOverlay.recordWarning(
        `Solid invariant violation at (${this.player.x.toFixed(2)}, ${this.player.y.toFixed(2)}) vel=(${this.player.vx.toFixed(1)}, ${this.player.vy.toFixed(1)}) tile=(${v.tx},${v.ty}) pen=${v.penetration.toFixed(3)}`,
      );
    }
    if (this.player.mode === "orb") {
      this.updateOrbInput();
    } else {
      this.game.time.setTimeScale(CONFIG.time.defaultTimeScale);
    }
    if (this.player.lastImpact) {
      this.player.lastImpact = false;
      this.game.time.triggerHitStop(CONFIG.orb.hitStopDuration);
      this.game.camera.shake();
      this.game.bus.emit("orb:impact", {
        speed: Math.hypot(this.player.vx, this.player.vy),
      });
    }
    if (this.player.y > this.level.pixelHeight + CONFIG.physics.tileSize) {
      this.game.bus.emit("player:died", { cause: "fall", respawned: false });
    }
    this.game.camera.follow(this.player, dt);
    this.game.camera.x = Math.max(
      0,
      Math.min(this.level.pixelWidth - this.game.camera.width, this.game.camera.x),
    );
    this.game.camera.y = Math.max(
      0,
      Math.min(this.level.pixelHeight - this.game.camera.height, this.game.camera.y),
    );
  }

  handleDeath(cause) {
    if (this.deathTimer > 0 || !this.player) return;
    this.deathCause = cause;
    this.deathTimer = CONFIG.death.respawnDelay;
    this.game.bus.emit("player:died:accepted", { cause, respawnDelay: this.deathTimer });
  }

  respawn() {
    if (this.player.checkpoint) {
      this.player.applyCheckpoint(this.player.checkpoint);
    } else {
      const start = this.level.entities.find((entity) => entity.type === "PlayerStart");
      if (start) {
        this.player.mode = "biped";
        this.player.state = "idle";
        this.player.width = CONFIG.biped.width;
        this.player.height = CONFIG.biped.height;
        this.player.x = start.x;
        this.player.y = start.y - this.player.height;
        this.player.prevX = this.player.x;
        this.player.prevY = this.player.y;
      }
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.ground = false;
      this.player.resting = false;
      this.player.restCounter = 0;
      this.player.cancelAim();
    }
    this.projectiles.length = 0;
    this.deathCause = null;
  }

  updateEntities(dt) {
    this.level.update(dt);
    for (const entity of this.level.dynamicEntities) {
      if (entity.type === "Roller" || entity.type === "Spiker") {
        entity.update(dt, this.level, this.player, this.game.bus);
      } else if (entity.type === "Turret") {
        entity.update(dt, this.level, this.player, this.game.bus, this);
      } else if (entity.type === "Lever") {
        if (this.game.input.wasPressed("interact")) {
          const cx = this.player.x + this.player.width / 2;
          const cy = this.player.y + this.player.height / 2;
          const ex = entity.x + entity.width / 2;
          const ey = entity.y + entity.height / 2;
          if (Math.hypot(cx - ex, cy - ey) <= CONFIG.objects.interactionDistance) {
            entity.interact(this.player, this.game.bus, this.level);
          }
        }
      } else if (entity.type === "Crate") {
        entity.update(dt, this.level);
        if (this.game.input.isHeld("interact") && this.player.mode === "biped") {
          const overlap = (
            this.player.x < entity.x + entity.width &&
            this.player.x + this.player.width > entity.x &&
            this.player.y < entity.y + entity.height &&
            this.player.y + this.player.height > entity.y
          );
          if (overlap) {
            const direction = this.game.input.isHeld("right") ? 1 : this.game.input.isHeld("left") ? -1 : 0;
            if (direction !== 0) entity.push(direction, this.level);
          }
        }
      } else if (entity.type === "ImpactButton") {
        entity.update(dt, this.player, this.level, this.game.bus);
      } else if (entity.type === "BreakablePanel") {
        entity.update(dt, this.player, this.game.bus);
      } else if (entity.type === "Bumper") {
        entity.update(dt, this.player);
      } else if (entity.type === "LaserGrid") {
        entity.update(dt, this.player, this.game.bus);
      } else if (entity.type === "Checkpoint") {
        entity.update(dt, this.player, this.game.bus);
      } else if (entity.type === "Goal") {
        entity.update(dt, this.player, this.game.bus);
      } else if (entity.type === "Collectible") {
        entity.update(dt, this.player, this.game.bus);
      }
    }

    for (const projectile of this.projectiles) {
      projectile.update(dt, this.level, this.player, this.game.bus);
    }
    this.projectiles = this.projectiles.filter((projectile) => !projectile.dead);

    this.checkTileHazards();
  }

  checkTileHazards() {
    const left = Math.floor(this.player.x / CONFIG.physics.tileSize);
    const right = Math.floor((this.player.x + this.player.width - CONFIG.physics.epsilon) / CONFIG.physics.tileSize);
    const top = Math.floor(this.player.y / CONFIG.physics.tileSize);
    const bottom = Math.floor((this.player.y + this.player.height - CONFIG.physics.epsilon) / CONFIG.physics.tileSize);
    for (let ty = top; ty <= bottom; ty += 1) {
      for (let tx = left; tx <= right; tx += 1) {
        const tile = this.level.getTile(tx, ty);
        if (tile === "spike" || tile === "electric") {
          this.game.bus.emit("player:died", { cause: "hazard", respawned: false, hazard: tile });
          return;
        }
        if (tile === "solid") {
          const tileX = tx * CONFIG.physics.tileSize;
          const tileY = ty * CONFIG.physics.tileSize;
          const strictOverlap = (
            this.player.x < tileX + CONFIG.physics.tileSize &&
            this.player.x + this.player.width > tileX &&
            this.player.y < tileY + CONFIG.physics.tileSize &&
            this.player.y + this.player.height > tileY
          );
          if (strictOverlap) {
            const onFloor = Math.abs(this.player.y + this.player.height - tileY) < CONFIG.physics.epsilon;
            if (!onFloor) {
              this.game.bus.emit("player:died", { cause: "crush", respawned: false });
              return;
            }
          }
        }

      }
    }
  }

  renderProjectiles(ctx) {
    for (const projectile of this.projectiles) projectile.render(ctx);
  }

  updateOrbInput() {
    const screenMouse = {
      x: this.game.input.mouse.x,
      y: this.game.input.mouse.y,
    };

    if (
      this.player.isAiming &&
      (this.game.input.mouse.rightPressed || this.game.input.wasPressed("cancel"))
    ) {
      this.player.cancelAim();
      this.game.time.setTimeScale(CONFIG.time.defaultTimeScale);
      return;
    }

    if (this.game.input.mouse.pressed) {
      this.player.beginAim(screenMouse);
    } else if (this.player.isAiming && !this.player.aimAnchor && this.game.input.mouse.down) {
      // Air-shot entered with mouse button already held down: capture anchor immediately.
      this.player.beginAim(screenMouse);
    }

    if (this.player.isAiming) {
      if (this.game.input.mouse.down && this.player.aimAnchor) {
        this.player.updateAim(screenMouse);
      }
      this.game.time.setTimeScale(CONFIG.orb.aimTimeScale);
    } else {
      this.game.time.setTimeScale(CONFIG.time.defaultTimeScale);
    }

    if (this.game.input.mouse.released && this.player.isAiming && this.player.aimAnchor) {
      if (this.player.launch(screenMouse)) {
        this.game.bus.emit("orb:launched", {
          vx: this.player.vx,
          vy: this.player.vy,
        });
      }
      this.game.time.setTimeScale(CONFIG.time.defaultTimeScale);
    }
  }

  render(ctx, camera, alpha = 1) {
    if (!this.level) {
      ctx.fillStyle = CONFIG.theme.warehouse.backgroundBottom;
      ctx.fillRect(0, 0, CONFIG.display.width, CONFIG.display.height);
      ctx.fillStyle = CONFIG.theme.warehouse.guide;
      ctx.textAlign = "center";
      ctx.font = "12px monospace";
      ctx.fillText(
        this.loadingError ?? "Loading level...",
        CONFIG.display.width / 2,
        CONFIG.display.height / 2,
      );
      return;
    }
    const theme = CONFIG.theme.warehouse;
    const gradient = ctx.createLinearGradient(0, 0, 0, CONFIG.display.height);
    gradient.addColorStop(0, theme.backgroundTop);
    gradient.addColorStop(1, theme.backgroundBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, CONFIG.display.width, CONFIG.display.height);

    ctx.fillStyle = theme.far;
    ctx.fillRect(0, 205, CONFIG.display.width, 65);
    ctx.fillStyle = theme.near;
    ctx.fillRect(0, 235, CONFIG.display.width, 35);

    const cameraOffset = this.game.camera.getOffset(this.game.rng);
    ctx.save();
    ctx.translate(
      Math.round(-this.game.camera.x + cameraOffset.x),
      Math.round(-this.game.camera.y + cameraOffset.y),
    );
    this.level.render(ctx);
    this.renderProjectiles(ctx);
    this.player?.render(ctx, alpha);
    if (this.player?.mode === "orb" && this.player.isAiming && this.player.aimAnchor) {
      this.renderAimTrajectory(ctx);
    }
    ctx.restore();

    if (this.player?.mode === "orb" && this.player.isAiming && this.player.aimAnchor) {
      this.renderAimDragIndicator(ctx);
    }

    ctx.fillStyle = theme.guide;
    ctx.font = "10px monospace";
    ctx.textAlign = "left";
    ctx.fillText("A/D: move | Space: jump | Q/Shift: transform", 8, 16);
    if (this.player?.mode === "orb") {
      ctx.fillStyle = this.player.combo > 0
        ? CONFIG.theme.warehouse.playerAccent
        : CONFIG.theme.warehouse.guide;
      ctx.textAlign = "right";
      ctx.fillText(`ORB | COMBO ${this.player.combo}`, CONFIG.display.width - 8, 16);
    }
    if (this.player?.transformFeedbackTimer > 0) {
      ctx.fillStyle = "#ff7b72";
      ctx.textAlign = "center";
      ctx.fillText("No standing room or moving too fast", CONFIG.display.width / 2, 28);
    }

    this.debugOverlay.render(ctx, {
      player: this.player,
      camera: this.game.camera,
      timeScale: this.game.time.timeScale,
    });
  }

  renderAimTrajectory(ctx) {
    const drag = this.player.getAimDrag();
    const launch = computeLaunchVelocity(drag, CONFIG);
    if (launch.cancelled) return;

    const orbState = {
      x: this.player.x + this.player.radius,
      y: this.player.y + this.player.radius,
      radius: this.player.radius,
      vx: launch.vx,
      vy: launch.vy,
    };
    const points = predictOrbTrajectory(orbState, this.level, 8, 6);
    ctx.fillStyle = "#d8dfe5";
    for (const point of points) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  renderAimDragIndicator(ctx) {
    const anchor = this.player.aimAnchor;
    const mouse = this.player.aimMouse ?? anchor;
    const drag = this.player.getAimDrag();
    const launch = computeLaunchVelocity(drag, CONFIG);

    ctx.save();
    ctx.strokeStyle = launch.cancelled ? "#9aa7af" : CONFIG.theme.warehouse.playerAccent;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(mouse.x, mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = CONFIG.theme.warehouse.playerAccent;
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 2, 0, Math.PI * 2);
    ctx.fill();

    // Strength indicator bar near anchor.
    const barW = 28;
    const barH = 3;
    const barX = Math.max(4, Math.min(CONFIG.display.width - barW - 4, anchor.x - barW / 2));
    const barY = Math.max(4, anchor.y - 12);
    ctx.fillStyle = "rgba(17, 21, 26, 0.8)";
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = launch.cancelled ? "#9aa7af" : CONFIG.theme.warehouse.playerAccent;
    ctx.fillRect(barX, barY, Math.round(barW * launch.strength), barH);
    ctx.restore();
  }

  exit() {
    if (this.unsubscribeDeath) this.unsubscribeDeath();
  }
}
