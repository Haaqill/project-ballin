import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { TEXT } from "./strings.js";
import { HudHints } from "./HudHints.js";
import { HudKit } from "./HudKit.js";

export class Hud {
  constructor(bus = null) {
    this.bus = bus;
    this.collectedIds = new Set();
    this.totalCollectibles = CONFIG.hud.totalCollectibles;
    this.unsubscribers = [];
    this.age = 0;
    this.toasts = [];
    this.title = null;
    this.lastCombo = 0;
    this.kit = new HudKit();
    this.hints = new HudHints();
    if (this.bus) {
      this.unsubscribers.push(
        this.bus.on("collectible:collected", (payload) => {
          if (!payload?.id) return;
          const had = this.collectedIds.has(payload.id);
          this.collectedIds.add(payload.id);
          if (!had) this.pushToast(TEXT.hud.toastChip(this.collectedIds.size, this.totalCollectibles), PALETTE.gold);
        }),
        this.bus.on("checkpoint:activated", () => this.pushToast(TEXT.hud.toastCheckpoint, PALETTE.green)),
      );
    }
  }

  // TLDR Short floating message (chip, checkpoint, combo).
  pushToast(text, color) {
    this.toasts.push({ text, color, age: 0 });
    if (this.toasts.length > 3) this.toasts.shift();
  }

  // TLDR Level title card shown at the start of an attempt.
  showTitle(levelNumber, name) {
    this.title = { number: levelNumber, name, age: 0 };
  }

  // TLDR Advance fade timers and spot combo growth for a toast.
  update(dt, player, stats, level) {
    this.age += dt;
    if (player && stats) {
      this.kit.update(dt, player, stats, this.collectedIds.size);
      if (level) this.hints.update(dt, { player, level });
    }
    if (this.title) {
      this.title.age += dt;
      if (this.title.age > CONFIG.hud.titleTime) this.title = null;
    }
    for (const toast of this.toasts) toast.age += dt;
    this.toasts = this.toasts.filter((toast) => toast.age < CONFIG.hud.toastTime);
    const combo = player?.combo ?? 0;
    if (combo > this.lastCombo && combo >= CONFIG.hud.comboToastFrom) {
      this.pushToast(TEXT.hud.toastCombo(combo), PALETTE.orange);
    }
    this.lastCombo = combo;
  }

  reset(totalCollectibles = CONFIG.hud.totalCollectibles) {
    this.collectedIds.clear();
    this.totalCollectibles = totalCollectibles;
    this.age = 0;
    this.toasts = [];
    this.title = null;
    this.lastCombo = 0;
    this.kit.reset();
  }

  // TLDR Draw top bar, transform warning and terminal text box.
  render(ctx, { player, terminalText = null, screen = { x: 0, top: 0, bottom: 0 }, stats = null, level = null }) {
    const cfg = CONFIG.hud;
    const width = CONFIG.display.width;
    ctx.save();
    ctx.font = cfg.font;

    if (stats && player && level) {
      this.kit.render(ctx, { player, stats, level, screen, chipsText: TEXT.hud.chips(this.collectedIds.size, this.totalCollectibles) });
      this.hints.render(ctx, screen.x, screen.top);
    }
    if (player?.transformFeedbackTimer > 0) {
      ctx.fillStyle = PALETTE.warn;
      ctx.textAlign = "center";
      ctx.fillText(TEXT.hud.transformBlocked, width / 2, cfg.feedbackY);
    }

    this.renderToasts(ctx);
    this.renderTitle(ctx);
    if (terminalText) this.renderTerminalBox(ctx, terminalText, screen.bottom);
    ctx.restore();
  }

  renderToasts(ctx) {
    const cfg = CONFIG.hud;
    const width = CONFIG.display.width;
    ctx.font = cfg.toastFont;
    ctx.textAlign = "center";
    this.toasts.forEach((toast, slot) => {
      const t = toast.age / cfg.toastTime;
      ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const y = cfg.toastY + slot * 12 - t * cfg.toastRise;
      ctx.fillStyle = PALETTE.toastShadow;
      ctx.fillText(toast.text, width / 2 + 1, y + 1);
      ctx.fillStyle = toast.color;
      ctx.fillText(toast.text, width / 2, y);
    });
    ctx.globalAlpha = 1;
  }

  renderTitle(ctx) {
    if (!this.title) return;
    const cfg = CONFIG.hud;
    const { age } = this.title;
    const fade = cfg.titleFade;
    ctx.globalAlpha = Math.max(0, Math.min(1, age / fade, (cfg.titleTime - age) / fade));
    ctx.textAlign = "center";
    const x = CONFIG.display.width / 2;
    ctx.font = cfg.titleFontBig;
    ctx.fillStyle = PALETTE.toastShadow;
    ctx.fillText(TEXT.hud.levelTitle(this.title.number), x + 1, cfg.titleY + 1);
    ctx.fillStyle = CONFIG.theme.warehouse.playerAccent;
    ctx.fillText(TEXT.hud.levelTitle(this.title.number), x, cfg.titleY);
    ctx.font = cfg.font;
    ctx.fillStyle = PALETTE.white;
    ctx.fillText(TEXT.hud.levelName(this.title.name ?? ""), x, cfg.titleSubY);
    ctx.globalAlpha = 1;
  }

  // TLDR Box sits at the bottom, or jumps to the top when the player is low.
  renderTerminalBox(ctx, text, playerScreenBottom) {
    const cfg = CONFIG.hud;
    const { width, height } = CONFIG.display;
    const boxW = Math.min(cfg.boxMaxWidth, width - cfg.boxSidePad);
    const boxX = (width - boxW) / 2;
    const lowY = height - cfg.boxHeight - cfg.boxBottomGap;
    const boxY = playerScreenBottom > lowY - cfg.boxAvoidMargin ? cfg.boxTopY : lowY;
    ctx.fillStyle = PALETTE.hudBox;
    ctx.fillRect(boxX, boxY, boxW, cfg.boxHeight);
    ctx.strokeStyle = PALETTE.cyan;
    ctx.strokeRect(boxX, boxY, boxW, cfg.boxHeight);
    ctx.fillStyle = PALETTE.white;
    ctx.textAlign = "center";
    ctx.font = cfg.font;
    ctx.fillText(text, width / 2, boxY + cfg.boxTextY);
  }

  destroy() {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
  }
}
