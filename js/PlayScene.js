import { CONFIG } from "./settings.js";
import { TEXT } from "./strings.js";
import { Level } from "./Level.js";
import { Player } from "./Player.js";
import { DebugOverlay } from "./DebugOverlay.js";
import { Particles } from "./Particles.js";
import { Hud } from "./Hud.js";
import { RunStats, computeRank, parTimeFor, finalScore } from "./RunStats.js";
import { PlayEffects } from "./PlayEffects.js";
import { updateEntities } from "./EntityUpdater.js";
import { findTileDeath, penetrationInto } from "./TileHazards.js";
import { absorbHit, resetKit } from "./abilities.js";
import { PlayerJuice } from "./PlayerJuice.js";
import { DeathCam, DEATH_CAM } from "./DeathCam.js";
import { PALETTE } from "./palette.js";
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

const TIMED_HAZARDS = new Set(["Piston", "Orbiter", "Meteor", "Lava", "PopSpike", "Dropper", "Chaser"]);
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
    this.deathCam = new DeathCam();
    this.fade = 1; // 1 = blank screen, eases to 0 (level start and respawn)
    this.fadeHold = 0.1;
    this.dim = 0; // stage-intro dim so the title text is the focus
    this.respawning = false;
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
      game.bus.on("enemy:defeated", () => { this.stats.addKill(); this.stunt("TAKEDOWN", "takedown"); }),
      game.bus.on("collectible:collected", () => this.stats.addPoints(CONFIG.run.chipPoints)),
      game.bus.on("pad:bounced", () => this.stunt("BOUNCE", "bounce")),
      game.bus.on("panel:broken", () => this.stunt("SMASH", "smash")),
      game.bus.on("teleport:used", () => this.stunt("WARP", "warp")),
      game.bus.on("orb:impact", ({ speed = 0 } = {}) => { if (speed > 150) this.stunt("ORB STRIKE", "impact"); }),
      game.bus.on("player:died", (payload) => this.handleDeath(payload.cause ?? "unknown", payload)),
      game.bus.on("player:died:accepted", () => {
        this.marks.push([this.player.x, this.player.y]);
        const { taunts } = TEXT.hud;
        this.hud.pushToast(taunts[this.stats.deaths % taunts.length], "#ffffff");
      }),
      game.bus.on("goal:reached", () => { game.camera.punch(0.12); this.onGoalReached(); }),
      game.bus.on("player:died:accepted", () => { game.camera.addTrauma(0.8); game.camera.punch(0.1); }),
      game.bus.on("orb:launched", () => { game.camera.punch(-0.05); game.camera.addTrauma(0.12); }),
      game.bus.on("orb:impact", ({ speed = 0 } = {}) => { game.camera.addTrauma(Math.min(0.55, speed / 650)); game.camera.punch(0.03); }),
      game.bus.on("enemy:defeated", () => { game.camera.addTrauma(0.32); game.camera.punch(0.04); }),
      game.bus.on("pad:bounced", () => { game.camera.addTrauma(0.22); game.camera.punch(-0.04); }),
      game.bus.on("panel:broken", () => game.camera.addTrauma(0.45)),
      game.bus.on("checkpoint:activated", () => game.camera.punch(0.03)),
    ];
    game.save?.enterLevel(levelIndex);
    this.loadPromise = this.reloadLevel();
  }

  enter() {
    this.game.bus.emit("scene:entered", { scene: "play" });
  }

  // TLDR Stunt bonus: score it and flash a toast; chained stunts show their multiplier.
  stunt(label, key) {
    const hit = this.stats.addStunt(label, CONFIG.run.stunts[key]);
    const text = hit.mult > 1 ? `${label} +${hit.points}  CHAIN x${hit.mult}` : `${label} +${hit.points}`;
    this.hud.pushToast(text, hit.mult >= 3 ? CONFIG.theme.warehouse.playerAccent : "#35d0ff");
  }

  // TLDR Save progress, then go to next level or the end screen.
  onGoalReached() {
    const chips = this.hud.collectedIds.size;
    const totalChips = this.hud.totalCollectibles;
    const stats = { time: this.stats.time, deaths: this.stats.deaths, kills: this.stats.kills, combo: this.stats.bestCombo };
    const scoring = finalScore({ score: this.stats.score, stuntScore: this.stats.stuntScore, chips, totalChips, deaths: stats.deaths, time: stats.time, par: parTimeFor(this.levelIndex) });
    stats.score = scoring.total;
    stats.scoring = { ...scoring, bestChain: this.stats.bestChain, chipScore: chips * CONFIG.run.chipPoints };
    const rank = computeRank({ chips, totalChips, deaths: stats.deaths, time: stats.time, par: parTimeFor(this.levelIndex) });
    const previous = this.game.save?.bestFor?.(this.levelIndex) ?? null;
    this.game.save?.completeLevel(this.levelIndex, [...this.hud.collectedIds], { time: stats.time, deaths: stats.deaths, kills: stats.kills, combo: stats.combo, score: stats.score, rank });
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
      this.fade = 1;
      this.fadeHold = 0.15;
      this.dim = 0;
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
    // Smooth screen transitions: blank -> visible after load/respawn, dim while the stage title shows.
    if (!this.respawning && this.deathTimer <= 0) {
      if (this.fadeHold > 0) this.fadeHold -= dt;
      else this.fade = Math.max(0, this.fade - dt / 0.9);
    }
    const dimTarget = this.intro < 4 && this.hud.title && !this.respawning ? 0.62 : 0;
    this.dim += (dimTarget - this.dim) * (1 - Math.exp(-(dimTarget > this.dim ? 7 : 4) * dt));
    if (this.deathTimer > 0) {
      this.deathTimer -= dt;
      this.player.justJumped = false;
      this.player.justLanded = false;
      this.deathCam.update(dt, this.game.camera, this.player, this.level);
      if (this.respawning) {
        // Quick fade to blank, then respawn behind it.
        this.fade = Math.min(1, this.fade + dt / 0.22);
        if (this.fade >= 1) {
          this.respawning = false;
          this.deathTimer = 0;
          this.respawn();
        }
        return;
      }
      // Last life: no respawn prompt, the level fails by itself after a short beat.
      const autoFail = this.finalDeath && this.deathCam.t > 1.1;
      if (autoFail || (this.deathCam.canSkip && (input.wasPressed("jump") || input.wasPressed("interact") || input.mouse.pressed))) {
        this.respawning = true;
        this.fade = 0;
      } else if (this.deathTimer <= 0) {
        this.respawning = true;
        this.fade = 0;
      }
      return;
    }
    // TLDR Fly-over from exit to start so the player can study the level. Jump skips.
    if (this.intro < 4) {
      this.intro = input.wasPressed("jump") ? 4 : this.intro + dt;
      const cam = this.game.camera;
      // The camera is shared between levels: drop any zoom left over from the last run or death.
      cam.zoom = 1;
      cam.punchZ = cam.trauma = cam.roll = cam.deathRoll = 0;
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
    const fallSpeed = this.player.vy;
    const before = { x: this.player.x, y: this.player.y, mode: this.player.mode, w: this.player.width, h: this.player.height };
    this.player.update(dt, input, this.level);
    this.sweepHazards(before);
    // Player moved into a hazard/enemy that has not moved yet this frame: first touch kills.
    this.contactPass();
    if (this.player.justLanded && fallSpeed > 240) {
      this.game.camera.addTrauma(Math.min(0.5, (fallSpeed - 200) / 700));
      this.game.camera.punch(-0.02);
    }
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

  // TLDR Fast moves can hop over a thin hazard between two frames. Re-run the deadly contact tests at
  // in-between positions (every ~3px of travel) so a touch always counts.
  sweepHazards(before) {
    const p = this.player;
    if (this.deathTimer > 0) return;
    const dx = p.x - before.x;
    const dy = p.y - before.y;
    const dist = Math.hypot(dx, dy);
    // A transform swaps the hitbox, so the line between the two boxes means nothing: never sweep across it.
    if (p.mode !== before.mode || p.width !== before.w || p.height !== before.h) return;
    if (dist < 4 || dist > 64) return;
    const steps = Math.min(24, Math.ceil(dist / 3));
    const end = { x: p.x, y: p.y };
    const bus = this.game.bus;
    for (let k = 1; k < steps && this.deathTimer <= 0; k += 1) {
      p.x = before.x + (dx * k) / steps;
      p.y = before.y + (dy * k) / steps;
      const death = findTileDeath(p, this.level);
      // Crush is decided by the real step only; in-between points are for hazards.
      if (death && death.cause !== "crush") {
        bus.emit("player:died", death);
        break;
      }
      if (this.touchAll(p, bus)) break;
    }
    p.x = end.x;
    p.y = end.y;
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
    // Enemy moved onto the player after its own check, or a type never checks: test everything once more.
    this.contactPass();
    const death = findTileDeath(this.player, this.level);
    if (death) this.game.bus.emit("player:died", death);
  }

  // TLDR Run every deadly contact test once at the player's current position. True when it killed.
  touchAll(p, bus) {
    for (const e of this.level.dynamicEntities) {
      if (e.dead) continue;
      if (e.tag === "enemy" && typeof e.resolvePlayerContact === "function") e.resolvePlayerContact(p, bus);
      else if ((e.type === "SawBlade" || e.type === "LaserGrid") && typeof e.touch === "function") e.touch(p, bus);
      else if (TIMED_HAZARDS.has(e.type)) e.update(0, p, bus); // zero-time update = contact test only
      if (p.dead || this.deathTimer > 0) return true;
    }
    return false;
  }

  // TLDR One authoritative pass over every deadly entity at the final positions of this step.
  // Entity updates still test on their own; this catches the frames where they missed.
  contactPass() {
    const p = this.player;
    if (!p || p.dead || this.deathTimer > 0) return;
    const bus = this.game.bus;
    if (this.touchAll(p, bus)) return;
    for (const proj of this.projectiles) {
      if (proj.dead) continue;
      proj.update?.(0, this.level, p, bus);
      if (p.dead || this.deathTimer > 0) return;
    }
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
    const goal = this.level.dynamicEntities.find((e) => e.type === "Goal" || e.type === "RunGoal");
    if (this.player.justLanded) cam.kick(Math.min(4, 1 + Math.abs(this.player.lastLandSpeed ?? 160) / 160));
    cam.follow(this.player, dt, goal);
    cam.x = Math.max(0, Math.min(this.level.pixelWidth - cam.width, cam.x));
    cam.y = Math.max(0, Math.min(this.level.pixelHeight - cam.height, cam.y));
  }

  handleDeath(cause, payload = {}) {
    if (this.debugOverlay.godMode && cause !== "fall") return;
    if (this.deathTimer > 0 || !this.player || this.player.dead) return;
    if (absorbHit(this.player, cause)) return;
    // First hit is final: flag dead at once and stop the body, no waiting for the biped to settle.
    const p = this.player;
    p.dead = true;
    p.vx = 0;
    p.vy = 0;
    p.slamming = false;
    p.focusing = false;
    p.cancelAim?.();
    this.deathCause = cause;
    this.stats.addDeath();
    this.deathTimer = DEATH_CAM.hold;
    this.finalDeath = this.stats.deaths >= CONFIG.run.maxDeaths;
    this.deathCam.start(cause, payload, this.stats.deaths, this.game.camera, this.game.rng?.next?.() ?? Math.random(), this.finalDeath);
    this.game.time?.setTimeScale(CONFIG.time.defaultTimeScale);
    this.effects.death(this.player);
    this.game.bus.emit("player:died:accepted", { cause, respawnDelay: this.deathTimer });
  }

  respawn() {
    this.deathCam.stop(this.game.camera);
    this.fade = 1;
    this.fadeHold = 0.2;
    this.dim = 0;
    if (this.player) this.player.dead = false;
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
    this.hud.hints.reset();
    this.game.bus.emit("player:respawned");
  }

  // TLDR Off-screen layer the size of the screen, cleared for each use.
  worldLayer(canvas) {
    if (!this.layerCanvas) this.layerCanvas = document.createElement("canvas");
    const layer = this.layerCanvas;
    if (layer.width !== canvas.width || layer.height !== canvas.height) {
      layer.width = canvas.width;
      layer.height = canvas.height;
    }
    const lctx = layer.getContext("2d");
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.imageSmoothingEnabled = false;
    lctx.clearRect(0, 0, layer.width, layer.height);
    return lctx;
  }

  render(ctx, camera, alpha = 1) {
    if (!this.level) {
      renderLoading(ctx, this.loadingError ?? TEXT.play.loading);
      return;
    }
    const cam = this.game.camera;
    // Zoomed frames: draw the world 1:1 into a layer, then scale the finished picture.
    // Scaling tile by tile leaves hairline gaps between tiles.
    const zoomed = cam.zoom !== 1 || cam.roll !== 0;
    const wctx = zoomed ? this.worldLayer(ctx.canvas) : ctx;
    renderBackground(wctx, cam.x, this.level.meta?.theme);
    renderScenery(wctx, cam.x);
    renderBackdrop(wctx);
    const shake = cam.getOffset(this.game.rng);
    const aiming = this.player?.mode === "orb" && this.player.isAiming && this.player.aimAnchor;
    wctx.save();
    wctx.translate(Math.round(-cam.x + shake.x), Math.round(-cam.y + shake.y));
    this.level.render(wctx, { x: cam.x, y: cam.y, width: cam.width, height: cam.height });
    renderLeverPrompts(wctx, this.player, this.level);
    for (const projectile of this.projectiles) projectile.render(wctx);
    wctx.fillStyle = "#ff4060";
    for (const [mx, my] of this.marks ?? []) wctx.fillText("x", mx, my + 14);
    this.particles.render(wctx);
    if (this.player) {
      renderSpotlight(wctx, this.player);
      this.juice.renderGhosts(wctx);
      wctx.save();
      this.juice.applyTransform(wctx, this.player);
      applyOutline(wctx);
      this.player.render(wctx, alpha);
      wctx.restore();
    }
    if (aiming) renderAimTrajectory(wctx, this.player, this.level);
    wctx.restore();
    if (zoomed) {
      ctx.fillStyle = "#04060c";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.save();
      cam.applyView(ctx);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(wctx.canvas, 0, 0);
      ctx.restore();
    }
    if (this.player) {
      ctx.save();
      cam.applyView(ctx);
      this.darkness.render(ctx, cam, this.player, this.level);
      ctx.restore();
    }
    this.postFx.apply(ctx, { speed: this.player ? Math.hypot(this.player.vx, this.player.vy) : 0 });
    if (aiming) renderAimDragIndicator(ctx, this.player);

    if (this.dim > 0.01) {
      const { width: dw, height: dh } = ctx.canvas;
      ctx.save();
      ctx.globalAlpha = this.dim;
      ctx.fillStyle = PALETTE.bgBottom;
      ctx.fillRect(0, 0, dw, dh);
      ctx.restore();
    }
    this.hud.render(ctx, {
      // Guides wait until the character is actually visible.
      showHints: this.intro >= 4 && this.fade < 0.1 && this.deathTimer <= 0 && !this.respawning && !this.player?.dead,
      player: this.player,
      terminalText: this.activeTerminalText,
      stats: this.stats,
      level: this.level,
      screen: this.player
        ? {
          x: cam.toScreen(this.player.x + this.player.width / 2, 0).x,
          top: cam.toScreen(0, this.player.y).y,
          bottom: cam.toScreen(0, this.player.y + this.player.height).y,
        }
        : undefined,
    });
    this.deathCam.render(ctx, cam, this.player);
    if (this.fade > 0.003) {
      const f = this.fade * this.fade * (3 - 2 * this.fade);
      ctx.save();
      ctx.globalAlpha = f;
      ctx.fillStyle = PALETTE.bgBottom;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }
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
