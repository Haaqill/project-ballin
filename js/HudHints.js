// TLDR Floating key-cap tooltip above the player. Each hint retires once performed.
import { HINTS } from "./hintDefs.js";
import { HINT } from "./uiConfig.js";
import { Reveal } from "./Reveal.js";

const learned = new Set(); // lasts for the session

export class HudHints {
  constructor() {
    this.reveal = new Reveal();
    this.current = null;
    this.clock = 0;
  }

  update(dt, state) {
    this.clock += dt;
    for (const hint of HINTS) if (hint.done(state)) learned.add(hint.id);
    const next = HINTS.find((hint) => !learned.has(hint.id) && hint.when(state)) ?? null;
    if (next && next !== this.current) {
      this.current = next;
      this.reveal.value = 0;
    }
    this.reveal.update(dt, Boolean(next));
  }

  render(ctx, x, y) {
    if (!this.current) return;
    const { key, text } = this.current;
    const top = y - HINT.lift - HINT.height + Math.sin(this.clock * HINT.bobRate) * HINT.bob;
    this.reveal.draw(ctx, x, top, () => {
      ctx.font = HINT.font;
      ctx.textAlign = "left";
      const keyWidth = ctx.measureText(key).width + HINT.pad * 2;
      const width = keyWidth + ctx.measureText(text).width + HINT.pad * 2;
      const left = Math.round(x - width / 2);
      ctx.fillStyle = HINT.back;
      ctx.fillRect(left, top, width, HINT.height);
      ctx.fillStyle = HINT.keyColor;
      ctx.fillRect(left + 1, top + 1, keyWidth - 2, HINT.height - 2);
      ctx.fillStyle = HINT.keyText;
      ctx.fillText(key, left + HINT.pad, top + HINT.height - 3);
      ctx.fillStyle = HINT.textColor;
      ctx.fillText(text, left + keyWidth + HINT.pad, top + HINT.height - 3);
    });
  }
}
