// TLDR Reactive HUD: lives, energy, abilities, progress, damage feedback.
// Reads player/stats/level only; never changes game state.
import { CONFIG } from "./settings.js";
import { TEXT } from "./strings.js";
import { UI, REVEAL, HINT } from "./uiConfig.js";
import { Reveal } from "./Reveal.js";

function heart(ctx, x, y, size) {
  const r = size / 4;
  ctx.beginPath();
  ctx.moveTo(x + size / 2, y + size);
  ctx.lineTo(x, y + r * 1.6);
  ctx.arc(x + r, y + r * 1.4, r, Math.PI, 0);
  ctx.arc(x + r * 3, y + r * 1.4, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
}

export class HudKit {
  constructor() {
    this.reset();
  }

  reset() {
    this.clock = 0;
    this.deaths = 0;
    this.lostTimer = 0;
    this.flashTimer = 0;
    this.flashColor = UI.flash.hit;
    this.ghostEnergy = CONFIG.energy.max;
    this.hadShield = false;
    this.best = 0;
    this.chips = 0;
    this.show = { lives: new Reveal(), energy: new Reveal(), progress: new Reveal(), chips: new Reveal(), sling: new Reveal() };
    this.show.lives.ping(REVEAL.holdLives);
    this.checkpoint = null;
  }

  flash(color) {
    this.flashTimer = UI.flash.time;
    this.flashColor = color;
  }

  update(dt, player, stats, chips) {
    this.clock += dt;
    this.lostTimer = Math.max(0, this.lostTimer - dt);
    this.flashTimer = Math.max(0, this.flashTimer - dt);
    if (stats.deaths > this.deaths) {
      this.lostTimer = UI.hearts.lostTime;
      this.flash(UI.flash.hit);
      this.show.lives.ping(REVEAL.holdLives);
      this.show.progress.ping(REVEAL.holdProgress);
    }
    this.deaths = stats.deaths;
    if (this.hadShield && !player.shield) this.flash(UI.flash.shield);
    this.hadShield = player.shield;
    if (chips > this.chips) this.show.chips.ping(REVEAL.holdChips);
    this.chips = chips;
    if (player.checkpoint !== this.checkpoint) this.show.progress.ping(REVEAL.holdProgress);
    this.checkpoint = player.checkpoint;
    this.show.lives.update(dt, CONFIG.run.maxDeaths - stats.deaths <= UI.hearts.dangerAt);
    this.show.energy.update(dt, player.energy < CONFIG.energy.max - 1);
    this.show.sling.update(dt, player.mode === "orb");
    this.show.progress.update(dt);
    this.show.chips.update(dt);
    this.ghostEnergy = Math.max(player.energy, this.ghostEnergy - UI.energy.ghostSpeed * dt);
  }

  render(ctx, { player, stats, level, screen, chipsText }) {
    const lives = Math.max(0, CONFIG.run.maxDeaths - stats.deaths);
    const { width } = CONFIG.display;
    ctx.save();
    this.renderOverlay(ctx, lives);
    this.show.lives.draw(ctx, UI.hearts.x, UI.hearts.y, () => this.renderHearts(ctx, lives));
    this.show.energy.draw(ctx, UI.energy.x, UI.energy.y, () => this.renderEnergy(ctx, player));
    this.show.progress.draw(ctx, width / 2, UI.progress.y, () => this.renderProgress(ctx, player, level));
    this.show.chips.draw(ctx, width - UI.hearts.x, UI.hearts.y + 22, () => {
      ctx.textAlign = "right";
      ctx.font = UI.intro.font;
      ctx.fillStyle = UI.progress.fill;
      ctx.fillText(chipsText, width - UI.hearts.x, UI.hearts.y + 22 + UI.hearts.size);
    });
    this.show.sling.draw(ctx, screen.x, screen.bottom, () => this.renderSling(ctx, player, screen));
    ctx.restore();
  }

  // remaining sling shots as pips under the orb
  renderSling(ctx, player, screen) {
    const d = HINT.slingDots;
    const total = CONFIG.orb.maxCharges;
    const left = screen.x - (total * (d.size + d.gap) - d.gap) / 2;
    for (let i = 0; i < total; i += 1) {
      ctx.fillStyle = i < player.charges ? d.color : UI.hearts.empty;
      ctx.fillRect(Math.round(left + i * (d.size + d.gap)), Math.round(screen.bottom + d.drop), d.size, d.size);
    }
  }

  renderOverlay(ctx, lives) {
    const { width, height } = CONFIG.display;
    if (this.flashTimer > 0) {
      ctx.globalAlpha = UI.flash.alpha * (this.flashTimer / UI.flash.time);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, width, height);
    }
    if (lives <= UI.hearts.dangerAt) {
      const d = UI.danger;
      ctx.globalAlpha = d.alpha * (0.6 + 0.4 * Math.sin(this.clock * UI.hearts.beat));
      ctx.fillStyle = d.color;
      ctx.fillRect(0, 0, d.edge, height);
      ctx.fillRect(width - d.edge, 0, d.edge, height);
      ctx.fillRect(0, height - d.edge, width, d.edge);
    }
    ctx.globalAlpha = 1;
    if (lives === 1) {
      ctx.textAlign = "center";
      ctx.fillStyle = UI.danger.lastLifeText;
      ctx.fillText(TEXT.kit.lastLife, width / 2, UI.danger.textY);
    }
  }

  renderHearts(ctx, lives) {
    const h = UI.hearts;
    for (let i = 0; i < CONFIG.run.maxDeaths; i += 1) {
      const x = h.x + i * (h.size + h.gap);
      ctx.fillStyle = i < lives ? h.full : h.empty;
      const beating = lives <= h.dangerAt && i < lives ? Math.max(0, Math.sin(this.clock * h.beat)) * 2 : 0;
      heart(ctx, x - beating / 2, h.y - beating / 2, h.size + beating);
      // the heart just lost floats up and fades
      if (i === lives && this.lostTimer > 0) {
        const t = 1 - this.lostTimer / h.lostTime;
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = h.full;
        heart(ctx, x - t * 4, h.y - t * 4, h.size + t * 8);
        ctx.globalAlpha = 1;
      }
    }
  }

  renderEnergy(ctx, player) {
    const e = UI.energy;
    const scale = e.width / CONFIG.energy.max;
    ctx.fillStyle = e.back;
    ctx.fillRect(e.x, e.y, e.width, e.height);
    ctx.fillStyle = e.ghost;
    ctx.fillRect(e.x, e.y, this.ghostEnergy * scale, e.height);
    ctx.fillStyle = player.energy < CONFIG.energy.dashCost ? e.low : e.color;
    ctx.fillRect(e.x, e.y, player.energy * scale, e.height);
  }

  renderProgress(ctx, player, level) {
    const goal = level?.dynamicEntities.find((entity) => entity.type === "Goal");
    if (!goal) return;
    const p = UI.progress;
    const x = (CONFIG.display.width - p.width) / 2;
    const at = Math.max(0, Math.min(1, player.x / goal.x));
    this.best = Math.max(this.best, at);
    ctx.fillStyle = p.back;
    ctx.fillRect(x, p.y, p.width, p.height);
    ctx.fillStyle = p.fill;
    ctx.fillRect(x, p.y, p.width * at, p.height);
    ctx.fillStyle = p.best;
    ctx.fillRect(x + p.width * this.best, p.y - 2, 1, p.height + 4);
    ctx.fillStyle = p.exit;
    ctx.fillRect(x + p.width, p.y - 3, 3, p.height + 6);
  }
}
