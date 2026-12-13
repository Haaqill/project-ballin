import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { TEXT } from "./strings.js";

export class Hud {
  constructor(bus = null) {
    this.bus = bus;
    this.collectedIds = new Set();
    this.totalCollectibles = CONFIG.hud.totalCollectibles;
    this.unsubscribers = [];
    if (this.bus) {
      this.unsubscribers.push(
        this.bus.on("collectible:collected", (payload) => {
          if (payload?.id) this.collectedIds.add(payload.id);
        }),
      );
    }
  }

  reset(totalCollectibles = CONFIG.hud.totalCollectibles) {
    this.collectedIds.clear();
    this.totalCollectibles = totalCollectibles;
  }

  // TLDR Draw top bar, transform warning and terminal text box.
  render(ctx, { player, muted = false, terminalText = null }) {
    const cfg = CONFIG.hud;
    const theme = CONFIG.theme.warehouse;
    const width = CONFIG.display.width;
    ctx.save();
    ctx.font = cfg.font;

    ctx.fillStyle = theme.guide;
    ctx.textAlign = "left";
    ctx.fillText(TEXT.hud.controls(muted), cfg.margin, cfg.lineY);

    const modeLabel = player?.mode === "orb" ? TEXT.hud.modeOrb : TEXT.hud.modeBiped;
    const comboText = player?.combo > 0 ? TEXT.hud.combo(player.combo) : "";
    ctx.textAlign = "right";
    ctx.fillStyle = player?.combo > 0 ? theme.playerAccent : theme.player;
    ctx.fillText(TEXT.hud.status(modeLabel, comboText, TEXT.hud.chips(this.collectedIds.size, this.totalCollectibles)), width - cfg.margin, cfg.lineY);

    if (player?.transformFeedbackTimer > 0) {
      ctx.fillStyle = PALETTE.warn;
      ctx.textAlign = "center";
      ctx.fillText(TEXT.hud.transformBlocked, width / 2, cfg.feedbackY);
    }

    if (terminalText) this.renderTerminalBox(ctx, terminalText);
    ctx.restore();
  }

  renderTerminalBox(ctx, text) {
    const cfg = CONFIG.hud;
    const { width, height } = CONFIG.display;
    const boxW = Math.min(cfg.boxMaxWidth, width - cfg.boxSidePad);
    const boxX = (width - boxW) / 2;
    const boxY = height - cfg.boxHeight - cfg.boxBottomGap;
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
