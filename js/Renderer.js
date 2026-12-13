// TLDR Canvas frame setup.
export class Renderer {
  constructor(context, canvas, config) {
    this.context = context;
    this.canvas = canvas;
    this.config = config;
  }

  render(scene, camera, alpha = 1) {
    const ctx = this.context;
    ctx.save();
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    scene?.render?.(ctx, camera, alpha);
    ctx.restore();
  }
}
