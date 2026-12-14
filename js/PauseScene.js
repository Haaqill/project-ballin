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
    ctx.save();
    ctx.fillStyle = PALETTE.pauseDim;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  exit() {}
}
