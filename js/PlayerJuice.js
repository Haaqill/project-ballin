// TLDR Visual-only reaction to movement: squash/stretch and afterimages.
import { FEEL } from "./uiConfig.js";

export class PlayerJuice {
  constructor() {
    this.scaleX = 1;
    this.scaleY = 1;
    this.ghosts = [];
    this.ghostTimer = 0;
  }

  update(dt, player) {
    const pulse = player.justJumped ? FEEL.jumpStretch : player.justLanded ? FEEL.landSquash : null;
    if (pulse) {
      this.scaleX = pulse.x;
      this.scaleY = pulse.y;
    }
    const ease = Math.min(1, FEEL.recover * dt);
    this.scaleX += (1 - this.scaleX) * ease;
    this.scaleY += (1 - this.scaleY) * ease;

    for (const ghost of this.ghosts) ghost.life -= dt;
    this.ghosts = this.ghosts.filter((ghost) => ghost.life > 0);
    this.ghostTimer += dt;
    const fast = player.slamming || player.dashTimer > 0 || Math.hypot(player.vx, player.vy) > FEEL.ghostSpeed;
    if (!fast || this.ghostTimer < FEEL.ghostEvery) return;
    this.ghostTimer = 0;
    this.ghosts.push({ x: player.x, y: player.y, width: player.width, height: player.height, life: FEEL.ghostLife });
  }

  renderGhosts(ctx) {
    ctx.save();
    ctx.fillStyle = FEEL.ghostColor;
    for (const g of this.ghosts) {
      ctx.globalAlpha = FEEL.ghostAlpha * (g.life / FEEL.ghostLife);
      ctx.fillRect(Math.round(g.x), Math.round(g.y), g.width, g.height);
    }
    ctx.restore();
  }

  // scale around the feet; caller owns save/restore
  applyTransform(ctx, player) {
    const footX = player.x + player.width / 2;
    const footY = player.y + player.height;
    ctx.translate(footX, footY);
    ctx.scale(this.scaleX, this.scaleY);
    ctx.translate(-footX, -footY);
  }
}
