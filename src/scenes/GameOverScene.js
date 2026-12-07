export class GameOverScene {
  constructor(game) {
    this.game = game;
  }

  update() {}

  render(ctx) {
    const { width, height } = this.game.config.display;
    ctx.fillStyle = "#101318";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#d8dfe5";
    ctx.textAlign = "center";
    ctx.font = "20px monospace";
    ctx.fillText("GAME OVER", width / 2, height / 2);
  }
}
