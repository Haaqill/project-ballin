import { CONFIG } from "./settings.js";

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

  render(ctx, { player, muted = false, terminalText = null }) {
    const theme = CONFIG.theme.warehouse;
    ctx.save();
    ctx.font = "9px monospace";

    ctx.fillStyle = theme.guide;
    ctx.textAlign = "left";
    ctx.fillText(
      `A/D:Move Space:Jump Q/Shift:Orb E:Use P:Pause M:${muted ? "Muted" : "Audio"}`,
      6,
      14,
    );

    const modeLabel = player?.mode === "orb" ? "ORB" : "BIPED";
    const comboText = player?.combo > 0 ? ` | COMBO x${player.combo}` : "";
    const chipText = `CHIPS ${this.collectedIds.size}/${this.totalCollectibles}`;
    ctx.textAlign = "right";
    ctx.fillStyle = player?.combo > 0 ? theme.playerAccent : theme.player;
    ctx.fillText(`${modeLabel}${comboText} | ${chipText}`, CONFIG.display.width - 6, 14);

    if (player?.transformFeedbackTimer > 0) {
      ctx.fillStyle = "#ff7b72";
      ctx.textAlign = "center";
      ctx.fillText("No standing room or moving too fast", CONFIG.display.width / 2, 28);
    }

    if (terminalText) {
      const boxW = Math.min(440, CONFIG.display.width - 24);
      const boxH = 26;
      const boxX = (CONFIG.display.width - boxW) / 2;
      const boxY = CONFIG.display.height - boxH - 8;
      ctx.fillStyle = "rgba(17, 21, 26, 0.88)";
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = "#70b7d2";
      ctx.strokeRect(boxX, boxY, boxW, boxH);
      ctx.fillStyle = "#d8dfe5";
      ctx.textAlign = "center";
      ctx.font = "9px monospace";
      ctx.fillText(terminalText, CONFIG.display.width / 2, boxY + 16);
    }

    ctx.restore();
  }

  destroy() {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
  }
}
