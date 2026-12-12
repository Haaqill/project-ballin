export class PauseScene {
  constructor(game, previousScene = null) {
    this.game = game;
    this.previousScene = previousScene;
  }

  enter() {
    this.game.time.setTimeScale(this.game.config.time.defaultTimeScale);
  }

  update() {
    if (this.game.input.wasPressed("pause")) {
      if (this.previousScene) {
        this.game.setScene(this.previousScene);
      }
      return;
    }
    if (this.game.input.wasPressed("reload")) {
      const levelIndex = this.previousScene?.levelIndex ?? 0;
      this.previousScene?.cleanup?.();
      import("./PlayScene.js").then(({ PlayScene }) => {
        this.game.setScene(new PlayScene(this.game, levelIndex));
      });
      return;
    }
    if (this.game.input.wasPressed("quitToMenu")) {
      this.previousScene?.cleanup?.();
      import("./MenuScene.js").then(({ MenuScene }) => {
        this.game.setScene(new MenuScene(this.game));
      });
    }
  }

  render(ctx, camera, alpha) {
    this.previousScene?.render?.(ctx, camera, alpha);
    const { width, height } = this.game.config.display;
    const theme = this.game.config.theme.warehouse;
    ctx.save();
    ctx.fillStyle = "rgba(16, 19, 24, 0.78)";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = theme.player;
    ctx.textAlign = "center";
    ctx.font = "bold 20px monospace";
    ctx.fillText("PAUSED", width / 2, height / 2 - 14);
    ctx.fillStyle = theme.guide;
    ctx.font = "10px monospace";
    ctx.fillText("P / ESC: Resume  |  R: Restart  |  BACKSPACE: Main Menu", width / 2, height / 2 + 12);
    ctx.restore();
  }

  exit() {}
}
