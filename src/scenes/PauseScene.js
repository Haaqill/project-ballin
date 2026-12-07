export class PauseScene {
  constructor(game) {
    this.game = game;
  }

  update() {}

  render(ctx) {
    const { width, height } = this.game.config.display;
    ctx.fillStyle = "rgba(16, 19, 24, 0.75)";
    ctx.fillRect(0, 0, width, height);
  }
}
