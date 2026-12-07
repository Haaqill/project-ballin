import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { Sprites } from "../../render/Sprites.js";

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
    const cx = player.x + player.width / 2;
    const cy = player.y + player.height / 2;
    const tx = this.x + this.width / 2;
    const ty = this.y + this.height / 2;
    this.active = Math.hypot(cx - tx, cy - ty) <= CONFIG.hud.terminalPromptDistance;
  }

  render(ctx) {
    const sprite = Sprites.get("terminal");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
    } else {
      ctx.fillStyle = "#4b565e";
      ctx.fillRect(Math.round(this.x), Math.round(this.y), this.width, this.height);
    }
    if (this.active) {
      ctx.fillStyle = "#70b7d2";
      ctx.fillRect(Math.round(this.x + this.width / 2 - 1), Math.round(this.y - 4), 2, 2);
    }
  }
}
