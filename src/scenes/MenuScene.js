export class MenuScene {
  constructor(game) {
    this.game = game;
  }

  enter() {
    this.game.input.setBindings(this.game.config.input.keys);
  }

  update(dt) {
    if (this.game.input.wasPressed("jump") || this.game.input.mouse.pressed) {
      this.game.audio?.unlock();
      import("./PlayScene.js").then(({ PlayScene }) => {
        this.game.setScene(new PlayScene(this.game));
      });
    }
  }

  render(ctx) {
    const { width, height } = this.game.config.display;
    const theme = this.game.config.theme.warehouse;
    ctx.fillStyle = theme.backgroundBottom;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = theme.player;
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "center";
    ctx.fillText("UNIT-B", width / 2, height / 2 - 18);
    ctx.fillStyle = theme.guide;
    ctx.font = "12px monospace";
    ctx.fillText("Press SPACE or click to start", width / 2, height / 2 + 18);
  }

  exit() {}
}
