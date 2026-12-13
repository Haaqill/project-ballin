import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { TEXT } from "./strings.js";
import { openScene } from "./scenes.js";
import { cue } from "./ui.js";

// TLDR Overlay on top of the frozen play scene: resume, restart, or quit to menu.
export class PauseScene {
  constructor(game, previousScene = null) {
    this.game = game;
    this.sceneId = "pause";
    this.previousScene = previousScene;
  }

  enter() {
    cue(this.game, "pause");
    this.game.time.setTimeScale(CONFIG.time.defaultTimeScale);
  }

  update() {
    const input = this.game.input;
    if (input.wasPressed("pause")) {
      cue(this.game, "resume");
      if (this.previousScene) this.game.setScene(this.previousScene);
      return;
    }
    if (input.wasPressed("reload")) {
      cue(this.game, "confirm");
      const levelIndex = this.previousScene?.levelIndex ?? 0;
      this.previousScene?.cleanup?.();
      openScene(this.game, "play", levelIndex);
      return;
    }
    if (input.wasPressed("quitToMenu")) {
      cue(this.game, "back");
      this.previousScene?.cleanup?.();
      openScene(this.game, "menu");
    }
  }

  render(ctx, camera, alpha) {
    this.previousScene?.render?.(ctx, camera, alpha);
    const { width, height } = CONFIG.display;
    const theme = CONFIG.theme.warehouse;
    const p = CONFIG.ui.pause;
    ctx.save();
    ctx.fillStyle = PALETTE.pauseDim;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = theme.player;
    ctx.textAlign = "center";
    ctx.font = CONFIG.ui.fonts.heading;
    ctx.fillText(TEXT.pause.title, width / 2, height / 2 - p.titleLift);
    ctx.fillStyle = theme.guide;
    ctx.font = CONFIG.ui.fonts.hint;
    ctx.fillText(TEXT.pause.hint, width / 2, height / 2 + p.hintDrop);
    if (this.game.audio) {
      ctx.fillText(TEXT.pause.volume(Math.round(this.game.audio.volume * 100)), width / 2, height / 2 + p.volumeDrop);
      ctx.fillText(TEXT.pause.music(this.game.audio.musicMuted), width / 2, height / 2 + p.musicDrop);
    }
    ctx.restore();
  }

  exit() {}
}
