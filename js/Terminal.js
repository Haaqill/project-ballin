// TLDR Proximity text terminal.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { blit, fillBox } from "./draw.js";

export class Terminal extends Entity {
  constructor(data) {
    super({
      x: data.x,
      y: data.y - CONFIG.objects.terminalHeight,
      width: CONFIG.objects.terminalWidth,
      height: CONFIG.objects.terminalHeight,
      tag: "terminal",
    });
    this.type = "Terminal";
    this.id = data.id ?? null;
    this.text = data.props?.text ?? "";
    this.active = false;
  }

  update(player) {
    if (!player) {
      this.active = false;
      return;
    }
    const dx = player.x + player.width / 2 - (this.x + this.width / 2);
    const dy = player.y + player.height / 2 - (this.y + this.height / 2);
    this.active = Math.hypot(dx, dy) <= CONFIG.hud.terminalPromptDistance;
  }

  render(ctx) {
    if (!blit(ctx, "terminal", this.x, this.y)) fillBox(ctx, this, PALETTE.steelBody);
    if (this.active) {
      const m = CONFIG.objects.terminalMarkerSize;
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(Math.round(this.x + this.width / 2 - m / 2), Math.round(this.y - CONFIG.objects.terminalMarkerLift), m, m);
    }
  }
}
