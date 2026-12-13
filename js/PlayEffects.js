// TLDR Maps game events to particles, hit-stop and shake (presets in CONFIG.fx).
import { CONFIG } from "./settings.js";

const centerOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

export class PlayEffects {
  constructor(game, particles, getPlayer) {
    this.game = game;
    this.particles = particles;
    this.getPlayer = getPlayer;
  }

  burst(preset, at) {
    const { count, color, speed, life } = preset;
    this.particles.emitBurst(at.x, at.y, count, color, speed, life);
  }

  impactFeedback() {
    this.game.time.triggerHitStop(CONFIG.orb.hitStopDuration);
    this.game.camera.shake();
  }

  // TLDR Subscribe all feedback events; returns unsubscribe fns.
  bind(bus) {
    const atPlayer = (preset) => () => {
      const player = this.getPlayer();
      if (player) this.burst(preset, centerOf(player));
    };
    return [
      bus.on("mode:changed", atPlayer(CONFIG.fx.transform)),
      bus.on("enemy:defeated", ({ enemy }) => {
        this.impactFeedback();
        if (enemy) this.burst(CONFIG.fx.enemyDefeated, centerOf(enemy));
      }),
      bus.on("panel:broken", () => {
        this.impactFeedback();
        atPlayer(CONFIG.fx.panelBroken)();
      }),
      bus.on("collectible:collected", atPlayer(CONFIG.fx.collectible)),
      bus.on("checkpoint:activated", atPlayer(CONFIG.fx.checkpoint)),
      bus.on("pad:bounced", atPlayer(CONFIG.fx.padBounce)),
      bus.on("teleport:used", atPlayer(CONFIG.fx.teleport)),
      bus.on("enemy:hit", ({ enemy }) => {
        this.impactFeedback();
        if (enemy) this.burst(CONFIG.fx.enemyHit, centerOf(enemy));
      }),
      bus.on("crumble:fell", ({ at }) => {
        if (at) this.burst(CONFIG.fx.crumble, at);
      }),
    ];
  }

  landingDust(player) {
    this.burst(CONFIG.fx.dust, { x: player.x + player.width / 2, y: player.y + player.height });
  }

  death(player) {
    this.burst(CONFIG.fx.death, centerOf(player));
    this.game.camera.shake();
  }
}
