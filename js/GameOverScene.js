export class GameOverScene {
  constructor(game, { won = false, chips = 0, totalChips = 3 } = {}) {
    this.game = game;
    this.won = won;
    this.chips = chips;
    this.totalChips = totalChips;
  }

  enter() {
    this.game.time.setTimeScale(this.game.config.time.defaultTimeScale);
  }

  update() {
    if (this.game.input.wasPressed("jump") || this.game.input.mouse.pressed) {
      import("./MenuScene.js").then(({ MenuScene }) => {
        this.game.setScene(new MenuScene(this.game));
      });
    }
  }

  render(ctx) {
    const { width, height } = this.game.config.display;
    const theme = this.game.config.theme.warehouse;
    ctx.fillStyle = theme.backgroundBottom;
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = "center";
    ctx.fillStyle = this.won ? "#72d48f" : "#ff7b72";
    ctx.font = "bold 20px monospace";
    ctx.fillText(this.won ? "LEVEL COMPLETE" : "GAME OVER", width / 2, height / 2 - 20);
    ctx.fillStyle = theme.player;
    ctx.font = "11px monospace";
    ctx.fillText(`Data Chips: ${this.chips} / ${this.totalChips}`, width / 2, height / 2 + 4);
    ctx.fillStyle = theme.guide;
    ctx.font = "10px monospace";
    ctx.fillText("Press SPACE or click for the main menu", width / 2, height / 2 + 26);
  }

  exit() {}
}
