import { CONFIG } from "./settings.js";
import { TEXT } from "./strings.js";
import { Level } from "./Level.js";
import { Player } from "./Player.js";
import { DebugOverlay } from "./DebugOverlay.js";
import { Particles } from "./Particles.js";
import { Hud } from "./Hud.js";
import { RunStats, computeRank, parTimeFor } from "./RunStats.js";
import { PlayEffects } from "./PlayEffects.js";
import { updateEntities } from "./EntityUpdater.js";
import { findTileDeath, penetrationInto } from "./TileHazards.js";
import { absorbHit, resetKit } from "./abilities.js";
import { PlayerJuice } from "./PlayerJuice.js";
import { Darkness } from "./darkness.js";
import { PostFx } from "./PostFx.js";
import { renderBackdrop, renderSpotlight, applyOutline } from "./Readability.js";
import { renderScenery } from "./Scenery.js";
import { updateOrbAim } from "./OrbAim.js";
import { PlayerAudio } from "./PlayerAudio.js";
import { EntityAudio } from "./EntityAudio.js";
import {
  renderLoading,
  renderBackground,
  renderLeverPrompts,
  renderAimTrajectory,
  renderAimDragIndicator,
} from "./PlayRenderer.js";

const isSpawnTarget = (e) => e.type === "Checkpoint" || e.type === "Goal";
const findStart = (level) => level.entities.find((entity) => entity.type === "PlayerStart");

// TLDR Gameplay scene: owns level + player, orchestrates update order.
// Entities, effects, aim input, hazards and drawing live in their own modules.
export class PlayScene {
  constructor(game, levelIndex = 0) {
    this.game = game;
    this.sceneId = "play";
    this.levelIndex = levelIndex;
    this.level = null;
    this.player = null;
    this.loadingError = null;
    this.debugOverlay = new DebugOverlay();
    this.particles = new Particles(game.rng);
    this.hud = new Hud(game.bus);
    this.juice = new PlayerJuice();
    this.postFx = new PostFx();
    this.darkness = new Darkness();
    this.effects = new PlayEffects(game, this.particles, () => this.player);
    this.projectiles = [];
    this.deathTimer = 0;
    this.deathCause = null;
    this.trailTimer = 0;
    this.activeTerminalText = null;
    this.stats = new RunStats();
    this.playerAudio = new PlayerAudio(game.audio);
    this.entityAudio = new EntityAudio(game.audio);
    this.unsubscribers = [
      ...this.effects.bind(game.bus),
      game.bus.on("orb:launched", () => {
        this.stats.time += CONFIG.orb.launchTimePenalty;
        this.hud.pushToast(TEXT.hud.toastSling(CONFIG.orb.launchTimePenalty), CONFIG.theme.warehouse.playerAccent);
      }),
      game.bus.on("enemy:defeated", () => this.stats.addKill()),
      game.bus.on("player:died", (payload) => this.handleDeath(payload.cause ?? "unknown")),
      game.bus.on("player:died:accepted", () => {
        this.marks.push([this.player.x, this.player.y]);
        const { taunts } = TEXT.hud;
        this.hud.pushToast(taunts[this.stats.deaths % taunts.length], "#ffffff");
      }),
      game.bus.on("goal:reached", () => this.onGoalReached()),
    ];
    game.save?.enterLevel(levelIndex);
    this.loadPromise = this.reloadLevel();
  }

  enter() {
    this.game.bus.emit("scene:entered", { scene: "play" });
  }

  // TLDR Save progress, then go to next level or the end screen.
  onGoalReached() {
    const chips = this.hud.collectedIds.size;
    const totalChips = this.hud.totalCollectibles;
    const stats = { time: this.stats.time, deaths: this.stats.deaths, kills: this.stats.kills, combo: this.stats.bestCombo };
    const rank = computeRank({ chips, totalChips, deaths: stats.deaths, time: stats.time, par: parTimeFor(this.levelIndex) });
    const previous = this.game.save?.bestFor?.(this.levelIndex) ?? null;
    this.game.save?.completeLevel(this.levelIndex, [...this.hud.collectedIds], { ...stats, rank });
    this.cleanup();
    const nextIndex = this.levelIndex + 1;
    import("./GameOverScene.js").then(({ GameOverScene }) => {
      this.game.setScene(new GameOverScene(this.game, {
        won: true,
        chips,
        totalChips,
        stats,
        rank,
        previous,
        levelIndex: this.levelIndex,
        levelName: this.level?.meta?.name ?? "",
        nextIndex: nextIndex < CONFIG.levels.length ? nextIndex : null,
      }));
    });
  }

  failLevel() {
    const chips = this.hud.collectedIds.size;
    const totalChips = this.hud.totalCollectibles;
    this.cleanup();
    this.level = null;
    import("./GameOverScene.js").then(({ GameOverScene }) => {
      this.game.setScene(new GameOverScene(this.game, { won: false, chips, totalChips, levelIndex: this.levelIndex }));
    });
  }

  async reloadLevel() {
    this.loadingError = null;
    const levelFile = CONFIG.levels[this.levelIndex] ?? CONFIG.levels[0];
    try {
      const { default: data } = await import(new URL(`./${levelFile}`, import.meta.url).href);
      this.level = new Level(data);
      const start = findStart(this.level);
      if (!start) throw new Error(TEXT.play.noPlayerStart);
      this.player = new Player({ x: start.x, y: start.y, bus: this.game.bus });
      this.player.abilities = data.meta.abilities ?? [];
      this.projectiles.length = 0;
      this.deathTimer = 0;
      this.deathCause = null;
      this.game.time?.setTimeScale(CONFIG.time.defaultTimeScale);
      this.particles.clear();
      this.postFx.reset();
      const totalChips = this.level.dynamicEntities.filter((e) => e.type === "Collectible").length;
      this.hud.reset(totalChips || CONFIG.hud.totalCollectibles);
      this.stats.reset();
      this.intro = 0;
      this.marks = [];
      this.hud.showTitle(this.levelIndex + 1, this.level.meta?.name ?? "");
      this.playerAudio.reset();
      this.entityAudio.reset();
      this.game.bus.emit("level:loaded", { index: this.levelIndex, theme: this.level.meta?.theme });
    } catch (error) {
      this.loadingError = error instanceof Error ? error.message : String(error);
    }
  }

  handleDebugKeys() {
    const input = this.game.input;
    if (input.wasPressed("debug")) this.debugOverlay.toggle();
    if (input.wasPressed("debugHitboxes")) this.debugOverlay.toggleHitboxes();
    if (input.wasPressed("debugGodMode")) this.debugOverlay.toggleGodMode();
    if (input.wasPressed("debugCheckpoint") && this.level && this.player) {
      const targets = this.level.dynamicEntities.filter(isSpawnTarget);
      const next = targets.find((e) => e.x > this.player.x + CONFIG.debugWarp.lookAhead) ?? targets[0];
      if (next) {
        this.player.x = next.x;
        this.player.y = next.y - this.player.height;
        this.player.vx = 0;
        this.player.vy = 0;
      }
    }
  }

  update(dt) {
    const input = this.game.input;
    this.debugOverlay.updateFps(dt);
    this.handleDebugKeys();
    if (input.wasPressed("mute")) this.game.audio?.toggleMute();
    if (input.wasPressed("pause") && !this.player?.isAiming) {
      import("./PauseScene.js").then(({ PauseScene }) => this.game.setScene(new PauseScene(this.game, this)));
      return;
    }
    if (input.wasPressed("reload")) {
      this.loadPromise = this.reloadLevel();
      return;
    }
    if (!this.level || !this.player) return;
    this.particles.update(dt);
    this.hud.update(dt, this.player, this.stats, this.level);
    this.juice.update(dt, this.player);
    this.darkness.update(dt, this.player, this.level);
    if (this.deathTimer > 0) {
      this.deathTimer -= dt;
      this.player.justJumped = false;
      this.player.justLanded = false;
      if (this.deathTimer <= 0) this.respawn();
      return;
    }
    // TLDR Fly-over from exit to start so the player can study the level. Jump skips.
    if (this.intro < 4) {
      this.intro = input.wasPressed("jump") ? 4 : this.intro + dt;
      const cam = this.game.camera;
      const t = Math.max(0, Math.min(1, (this.intro - 0.5) / 3));
      const exit = this.level.dynamicEntities.find((e) => e.type === "Goal" || e.type === "RunGoal");
      const clamp = (v, max) => Math.max(0, Math.min(max, v));
      const lerp = (a, b) => a + (b - a) * t;
      cam.x = clamp(lerp(exit.x, this.player.x) - cam.width / 2, this.level.pixelWidth - cam.width);
      cam.y = clamp(lerp(exit.y, this.player.y) - cam.height / 2, this.level.pixelHeight - cam.height);
      return;
    }
    this.stats.tick(dt);
    this.stats.noteCombo(this.player.combo ?? 0);
    this.player.update(dt, input, this.level);
    this.playMovementFeedback(dt);
    this.updateOrbTrail(dt);
    this.activeTerminalText = null;
    this.updateWorld(dt);
    this.entityAudio.update(dt, { level: this.level, player: this.player, projectiles: this.projectiles });
    this.reportPhysicsWarnings();
    this.updateOrbMode();
    if (this.player.y > this.level.pixelHeight + CONFIG.physics.tileSize) {
      this.game.bus.emit("player:died", { cause: "fall", respawned: false });
    }
    this.followCamera(dt);
  }

  // TLDR Kept for tests/debug: player penetration into one tile (px).
  penetrationInto(tileX, tileY) {
    return penetrationInto(this.player, tileX, tileY);
  }

  // TLDR Movement sounds live in PlayerAudio; here only the landing dust.
  playMovementFeedback(dt) {
    const p = this.player;
    this.playerAudio.update(dt, p, this.level);
    if (p.justLanded) this.effects.landingDust(p);
  }

  // TLDR Spawn a trail particle every trailInterval while orb is fast.
  updateOrbTrail(dt) {
    const p = this.player;
    if (p.mode !== "orb" || Math.hypot(p.vx, p.vy) < CONFIG.orb.attackSpeedThreshold) {
      this.trailTimer = 0;
      return;
    }
    this.trailTimer += dt;
    if (this.trailTimer >= CONFIG.particles.trailInterval) {
      this.trailTimer = 0;
      this.particles.emitTrail(p.x + p.radius, p.y + p.radius, CONFIG.theme.warehouse.playerAccent);
    }
  }

  updateWorld(dt) {
    const ctx = { dt, level: this.level, player: this.player, game: this.game, scene: this };
    this.level.update(dt);
    updateEntities(ctx);
    for (const projectile of this.projectiles) projectile.update(dt, this.level, this.player, this.game.bus);
    this.projectiles = this.projectiles.filter((projectile) => !projectile.dead);
    const death = findTileDeath(this.player, this.level);
    if (death) this.game.bus.emit("player:died", death);
  }

  reportPhysicsWarnings() {
    const p = this.player;
    const fx = (n, d = 2) => n.toFixed(d);
    if (p.emergencyCorrection) this.debugOverlay.recordWarning(TEXT.play.emergency(fx(p.x), fx(p.y)));
    const v = p.solidInvariantViolation;
    if (v) {
      this.debugOverlay.recordWarning(TEXT.play.invariant(fx(p.x), fx(p.y), fx(p.vx, 1), fx(p.vy, 1), v.tx, v.ty, fx(v.penetration, 3)));
    }
  }

  // TLDR Orb: aim input + impact feedback. Biped: normal time.
  updateOrbMode() {
    const p = this.player;
    if (p.mode === "orb") updateOrbAim(this.game, p);
    else this.game.time?.setTimeScale(p.focusing ? CONFIG.energy.focusScale : CONFIG.time.defaultTimeScale);
    if (!p.lastImpact) return;
    p.lastImpact = false;
    p.lastImpactSpeed = 0;
    this.effects.impactFeedback();
    this.game.bus.emit("orb:impact", { speed: Math.hypot(p.vx, p.vy) });
  }

  // TLDR Follow player then clamp camera inside level bounds.
  followCamera(dt) {
    const cam = this.game.camera;
    cam.follow(this.player, dt);
    cam.x = Math.max(0, Math.min(this.level.pixelWidth - cam.width, cam.x));
    cam.y = Math.max(0, Math.min(this.level.pixelHeight - cam.height, cam.y));
  }

  handleDeath(cause) {
    if (this.debugOverlay.godMode && cause !== "fall") return;
    if (this.deathTimer > 0 || !this.player) return;
    if (absorbHit(this.player, cause)) return;
    this.deathCause = cause;
    this.stats.addDeath();
    this.deathTimer = CONFIG.death.respawnDelay;
    this.game.time?.setTimeScale(CONFIG.time.defaultTimeScale);
    this.effects.death(this.player);
    this.game.bus.emit("player:died:accepted", { cause, respawnDelay: this.deathTimer });
  }

  respawn() {
    if (this.stats.deaths >= CONFIG.run.maxDeaths) {
      this.failLevel();
      return;
    }
    resetKit(this.player);
    if (this.player.checkpoint) {
      this.player.applyCheckpoint(this.player.checkpoint);
    } else {
      const start = findStart(this.level);
      if (start) this.player.resetToStart(start);
      else {
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.ground = false;
        this.player.resting = false;
        this.player.restCounter = 0;
        this.player.cancelAim();
      }
    }
    this.projectiles.length = 0;
    this.deathCause = null;
    this.player.dashTimer = 0;
    for (const entity of this.level.dynamicEntities) entity.reset?.(this.player.checkpoint);
    this.game.bus.emit("player:respawned");
  }

  render(ctx, camera, alpha = 1) {
    if (!this.level) {
      renderLoading(ctx, this.loadingError ?? TEXT.play.loading);
      return;
    }
    const cam = this.game.camera;
    renderBackground(ctx, cam.x, this.level.meta?.theme);
    renderScenery(ctx, cam.x);
    renderBackdrop(ctx);
    const shake = cam.getOffset(this.game.rng);
    const aiming = this.player?.mode === "orb" && this.player.isAiming && this.player.aimAnchor;
    ctx.save();
    ctx.translate(Math.round(-cam.x + shake.x), Math.round(-cam.y + shake.y));
    this.level.render(ctx, { x: cam.x, y: cam.y, width: cam.width, height: cam.height });
    renderLeverPrompts(ctx, this.player, this.level);
    for (const projectile of this.projectiles) projectile.render(ctx);
    ctx.fillStyle = "#ff4060";
    for (const [mx, my] of this.marks ?? []) ctx.fillText("x", mx, my + 14);
    this.particles.render(ctx);
    if (this.player) {
      renderSpotlight(ctx, this.player);
      this.juice.renderGhosts(ctx);
      ctx.save();
      this.juice.applyTransform(ctx, this.player);
      applyOutline(ctx);
      this.player.render(ctx, alpha);
      ctx.restore();
    }
    if (aiming) renderAimTrajectory(ctx, this.player, this.level);
    ctx.restore();
    if (this.player) this.darkness.render(ctx, cam, this.player, this.level);
    this.postFx.apply(ctx, { speed: this.player ? Math.hypot(this.player.vx, this.player.vy) : 0 });
    if (aiming) renderAimDragIndicator(ctx, this.player);

    this.hud.render(ctx, {
      player: this.player,
      terminalText: this.activeTerminalText,
      stats: this.stats,
      level: this.level,
      screen: this.player
        ? {
          x: this.player.x + this.player.width / 2 - cam.x,
          top: this.player.y - cam.y,
          bottom: this.player.y + this.player.height - cam.y,
        }
        : undefined,
    });
    this.debugOverlay.render(ctx, {
      player: this.player,
      camera: cam,
      timeScale: this.game.time.timeScale,
      level: this.level,
      projectiles: this.projectiles,
    });
  }

  cleanup() {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
    this.hud.destroy();
  }

  exit() {}
}
