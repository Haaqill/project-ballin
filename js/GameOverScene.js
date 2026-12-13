import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { TEXT } from "./strings.js";
import { openScene } from "./scenes.js";
import { fillBackground } from "./ui.js";

// TLDR End screen (level complete / game over) with chip count; any jump/click returns to menu.
export class GameOverScene {
  constructor(game, { won = false, chips = 0, totalChips = CONFIG.hud.totalCollectibles } = {}) {
    this.game = game;
    this.won = won;
    this.chips = chips;
    this.totalChips = totalChips;
  }

  enter() {
    this.game.time.setTimeScale(CONFIG.time.defaultTimeScale);
  }

  update() {
    if (this.game.input.wasPressed("jump") || this.game.input.mouse.pressed) openScene(this.game, "menu");
  }

  render(ctx) {
    const { width, height } = CONFIG.display;
    const theme = CONFIG.theme.warehouse;
    const g = CONFIG.ui.gameOver;
    fillBackground(ctx, true);
    ctx.textAlign = "center";
    ctx.fillStyle = this.won ? PALETTE.green : PALETTE.warn;
    ctx.font = CONFIG.ui.fonts.heading;
    ctx.fillText(this.won ? TEXT.gameOver.won : TEXT.gameOver.lost, width / 2, height / 2 - g.titleLift);
    ctx.fillStyle = theme.player;
    ctx.font = CONFIG.ui.fonts.body;
    ctx.fillText(TEXT.gameOver.chips(this.chips, this.totalChips), width / 2, height / 2 + g.chipsDrop);
    ctx.fillStyle = theme.guide;
    ctx.font = CONFIG.ui.fonts.hint;
    ctx.fillText(TEXT.gameOver.hint, width / 2, height / 2 + g.hintDrop);
  }

  exit() {}
}
