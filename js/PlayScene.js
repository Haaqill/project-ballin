import { CONFIG } from "./settings.js";
import { Level } from "./Level.js";
import { Player } from "./Player.js";
import { computeLaunchVelocity, predictOrbTrajectory } from "./step.js";
import { DebugOverlay } from "./DebugOverlay.js";
import { Particles } from "./Particles.js";
import { Hud } from "./Hud.js";

export class PlayScene {
  constructor(game, levelIndex = 0) {
    this.game = game;
    this.levelIndex = levelIndex;
    this.level = null;
    this.player = null;
    this.loadingError = null;
    this.debugOverlay = new DebugOverlay();
    this.particles = new Particles(game.rng);
    this.hud = new Hud(game.bus);
    this.projectiles = [];
    this.deathTimer = 0;
    this.deathCause = null;
    this.trailTimer = 0;
    this.activeTerminalText = null;
    this.unsubscribers = [
      this.game.bus.on("player:died", (payload) => {
        this.handleDeath(payload.cause ?? "unknown");
      }),
      this.game.bus.on("mode:changed", () => {
        if (!this.player) return;
        this.particles.emitBurst(
          this.player.x + this.player.width / 2,
          this.player.y + this.player.height / 2,
          CONFIG.particles.transformCount,
          "#d8dfe5",
          75,
          0.25,
        );
      }),
      this.game.bus.on("enemy:defeated", ({ enemy }) => {
        this.game.time.triggerHitStop(CONFIG.orb.hitStopDuration);
        this.game.camera.shake();
        if (enemy) {
          this.particles.emitBurst(
            enemy.x + enemy.width / 2,
            enemy.y + enemy.height / 2,
            CONFIG.particles.impactCount,
            CONFIG.theme.warehouse.playerAccent,
            110,
            0.35,
          );
        }
      }),
      this.game.bus.on("panel:broken", () => {
        this.game.time.triggerHitStop(CONFIG.orb.hitStopDuration);
        this.game.camera.shake();
        if (this.player) {
          this.particles.emitBurst(
            this.player.x + this.player.width / 2,
            this.player.y + this.player.height / 2,
            CONFIG.particles.impactCount,
            "#9aa7af",
            100,
            0.3,
          );
        }
      }),
      this.game.bus.on("collectible:collected", () => {
        if (this.player) {
          this.particles.emitBurst(
            this.player.x + this.player.width / 2,
            this.player.y + this.player.height / 2,
            8,
            "#ffd166",
            80,
            0.3,
          );
        }
      }),
      this.game.bus.on("checkpoint:activated", () => {
        if (this.player) {
          this.particles.emitBurst(
            this.player.x + this.player.width / 2,
            this.player.y + this.player.height / 2,
            8,
            "#72d48f",
            70,
            0.3,
          );
        }
      }),
      this.game.bus.on("goal:reached", () => {
        this.game.save?.completeLevel(this.levelIndex, [...this.hud.collectedIds]);
        this.cleanup();
        const nextIndex = this.levelIndex + 1;
        if (nextIndex < CONFIG.levels.length) {
          this.game.setScene(new PlayScene(this.game, nextIndex));
          return;
        }
        import("./GameOverScene.js").then(({ GameOverScene }) => {
          this.game.setScene(new GameOverScene(this.game, {
            won: true,
            chips: this.hud.collectedIds.size,
            totalChips: this.hud.totalCollectibles,
          }));
        });
      }),
    ];
    this.game.save?.enterLevel(this.levelIndex);
    this.loadPromise = this.reloadLevel();
  }

  enter() {
    this.game.bus.emit("scene:entered", { scene: "play" });
  }

  async reloadLevel() {
    this.loadingError = null;
    const levelFile = CONFIG.levels[this.levelIndex] ?? "level_01.js";
    try {
      const levelUrl = new URL(`./${levelFile}`, import.meta.url);
      const { default: data } = await import(levelUrl.href);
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
      this.particles.clear();
      const totalChips = this.level.dynamicEntities.filter((e) => e.type === "Collectible").length;
      this.hud.reset(totalChips || CONFIG.hud.totalCollectibles);
    } catch (error) {
      this.loadingError = error instanceof Error ? error.message : String(error);
    }
  }

  update(dt) {
    this.debugOverlay.updateFps(dt);
    if (this.game.input.wasPressed("debug")) {
      this.debugOverlay.toggle();
    }
    if (this.game.input.wasPressed("debugHitboxes")) {
      this.debugOverlay.toggleHitboxes();
    }
    if (this.game.input.wasPressed("debugGodMode")) {
      this.debugOverlay.toggleGodMode();
    }
    if (this.game.input.wasPressed("debugCheckpoint") && this.level && this.player) {
      const targets = this.level.dynamicEntities.filter((e) => e.type === "Checkpoint" || e.type === "Goal");
      const next = targets.find((e) => e.x > this.player.x + 16) ?? targets[0];
      if (next) {
        this.player.x = next.x;
        this.player.y = next.y - this.player.height;
        this.player.vx = 0;
        this.player.vy = 0;
      }
    }
    if (this.game.input.wasPressed("mute")) {
      this.game.audio?.toggleMute();
    }
    if (this.game.input.wasPressed("pause") && !this.player?.isAiming) {
      import("./PauseScene.js").then(({ PauseScene }) => {
        this.game.setScene(new PauseScene(this.game, this));
      });
      return;
    }
    if (this.game.input.wasPressed("reload")) {
      this.loadPromise = this.reloadLevel();
      return;
    }
    if (!this.level || !this.player) return;
    this.particles.update(dt);
    if (this.deathTimer > 0) {
      this.deathTimer -= dt;
      if (this.deathTimer <= 0) {
        this.respawn();
      }
      return;
    }
    this.player.update(dt, this.game.input, this.level);
    if (this.player.justJumped) {
      this.game.audio?.play("jump");
    }
    if (this.player.justLanded) {
      this.game.audio?.play("land");
      this.particles.emitBurst(
        this.player.x + this.player.width / 2,
        this.player.y + this.player.height,
        CONFIG.particles.dustCount,
        "#9aa7af",
        45,
        0.22,
      );
    }
    if (this.player.mode === "orb" && Math.hypot(this.player.vx, this.player.vy) >= CONFIG.orb.attackSpeedThreshold) {
      this.trailTimer += dt;
      if (this.trailTimer >= CONFIG.particles.trailInterval) {
        this.trailTimer = 0;
        this.particles.emitTrail(
          this.player.x + this.player.radius,
          this.player.y + this.player.radius,
          CONFIG.theme.warehouse.playerAccent,
        );
      }
    } else {
      this.trailTimer = 0;
    }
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
      this.player.lastImpactSpeed = 0;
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
    if (this.debugOverlay.godMode && cause !== "fall") return;
    if (this.deathTimer > 0 || !this.player) return;
    this.deathCause = cause;
    this.deathTimer = CONFIG.death.respawnDelay;
    if (this.player) {
      this.particles.emitBurst(
        this.player.x + this.player.width / 2,
        this.player.y + this.player.height / 2,
        CONFIG.particles.deathCount,
        "#ff7b72",
        130,
        0.4,
      );
      this.game.camera.shake();
    }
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
    this.activeTerminalText = null;
    for (const entity of this.level.dynamicEntities) {
      if (entity.type === "Roller" || entity.type === "Spiker") {
        entity.update(dt, this.level, this.player, this.game.bus);
      } else if (entity.type === "Turret") {
        entity.update(dt, this.level, this.player, this.game.bus, this);
      } else if (entity.type === "Lever") {
        const cx = this.player.x + this.player.width / 2;
        const cy = this.player.y + this.player.height / 2;
        const ex = entity.x + entity.width / 2;
        const ey = entity.y + entity.height / 2;
        const playerNear = Math.hypot(cx - ex, cy - ey) <= CONFIG.objects.interactionDistance;
        const interactPressed = this.game.input.wasPressed("interact") || this.game.input.isHeld("interact");
        if (!interactPressed) {
          entity._interactLatch = false;
        } else if (playerNear && !entity._interactLatch) {
          if (entity.interact(this.player, this.game.bus, this.level)) {
            entity._interactLatch = true;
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
      } else if (entity.type === "Terminal") {
        entity.update(this.player);
        if (entity.active) {
          this.activeTerminalText = entity.text;
        }
      }
    }

    for (const projectile of this.projectiles) {
      projectile.update(dt, this.level, this.player, this.game.bus);
    }
    this.projectiles = this.projectiles.filter((projectile) => !projectile.dead);

    this.checkTileHazards();
  }

  /**
   * How deep the player is inside a solid tile, in px. The Orb is a circle, so its bounding
   * box must not be used: a rolling Orb sinks a few hundredths of a px into the floor and
   * its box corners overlap tiles its circle never touches. Contact below
   * CONFIG.physics.crushTolerance is normal resting contact, not a crush.
   */
  penetrationInto(tileX, tileY) {
    const size = CONFIG.physics.tileSize;
    const p = this.player;
    if (p.mode === "orb") {
      const cx = p.x + p.radius;
      const cy = p.y + p.radius;
      const closestX = Math.max(tileX, Math.min(cx, tileX + size));
      const closestY = Math.max(tileY, Math.min(cy, tileY + size));
      const distance = Math.hypot(cx - closestX, cy - closestY);
      // Centre inside the tile: distance is 0, so the whole radius counts as penetration.
      return p.radius - distance;
    }
    const overlapX = Math.min(p.x + p.width, tileX + size) - Math.max(p.x, tileX);
    const overlapY = Math.min(p.y + p.height, tileY + size) - Math.max(p.y, tileY);
    return Math.min(overlapX, overlapY);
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
          if (this.penetrationInto(tileX, tileY) > CONFIG.physics.crushTolerance) {
            this.game.bus.emit("player:died", { cause: "crush", respawned: false });
            return;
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

    this.renderParallaxLayer(ctx, theme.far, CONFIG.parallax.farFactor, 160, 72, 26);
    this.renderParallaxLayer(ctx, theme.near, CONFIG.parallax.nearFactor, 200, 52, 18);

    const cameraOffset = this.game.camera.getOffset(this.game.rng);
    ctx.save();
    ctx.translate(
      Math.round(-this.game.camera.x + cameraOffset.x),
      Math.round(-this.game.camera.y + cameraOffset.y),
    );
    this.level.render(ctx);
    this.renderLeverPrompt(ctx);
    this.renderProjectiles(ctx);
    this.particles.render(ctx);
    this.player?.render(ctx, alpha);
    if (this.player?.mode === "orb" && this.player.isAiming && this.player.aimAnchor) {
      this.renderAimTrajectory(ctx);
    }
    ctx.restore();

    if (this.player?.mode === "orb" && this.player.isAiming && this.player.aimAnchor) {
      this.renderAimDragIndicator(ctx);
    }

    this.hud.render(ctx, {
      player: this.player,
      muted: this.game.audio?.muted ?? false,
      terminalText: this.activeTerminalText,
    });

    this.debugOverlay.render(ctx, {
      player: this.player,
      camera: this.game.camera,
      timeScale: this.game.time.timeScale,
      level: this.level,
      projectiles: this.projectiles,
    });
  }

  renderLeverPrompt(ctx) {
    if (!this.player || this.player.mode !== "biped" || !this.level) return;
    const cx = this.player.x + this.player.width / 2;
    const cy = this.player.y + this.player.height / 2;
    for (const entity of this.level.dynamicEntities) {
      if (entity.type !== "Lever") continue;
      const ex = entity.x + entity.width / 2;
      const ey = entity.y + entity.height / 2;
      if (Math.hypot(cx - ex, cy - ey) <= CONFIG.objects.interactionDistance) {
        ctx.fillStyle = "rgba(17, 21, 26, 0.85)";
        ctx.fillRect(Math.round(ex - 7), Math.round(entity.y - 14), 14, 10);
        ctx.fillStyle = "#f2cc60";
        ctx.font = "8px monospace";
        ctx.textAlign = "center";
        ctx.fillText("[E]", Math.round(ex), Math.round(entity.y - 6));
      }
    }
  }

  renderParallaxLayer(ctx, color, factor, baseY, period, heightVar) {
    const offset = Math.floor((this.game.camera.x * factor) % period);
    ctx.fillStyle = color;
    for (let x = -offset - period; x < CONFIG.display.width + period; x += period) {
      const idx = Math.abs(Math.floor((x + this.game.camera.x * factor) / period));
      const h = 40 + ((idx * 17) % heightVar);
      ctx.fillRect(x, baseY - h, period - 8, h + CONFIG.display.height - baseY);
      ctx.fillRect(x + 6, baseY - h - 10, 6, 10);
    }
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

  cleanup() {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.hud.destroy();
  }

  exit() {}
}
