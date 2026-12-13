// TLDR Fixed-step loop and scene switching.
export class Game {
  constructor({ canvas, bus, input, rng, time, camera, renderer, config }) {
    this.canvas = canvas;
    this.bus = bus;
    this.input = input;
    this.rng = rng;
    this.time = time;
    this.camera = camera;
    this.renderer = renderer;
    this.config = config;

    this.currentScene = null;
    this.audio = null;
    this.running = false;
    this.accumulator = 0;
    this.lastTimestamp = 0;
    this.fixedStep = config.loop.fixedStep;
  }

  setScene(scene) {
    if (this.currentScene?.exit) {
      this.currentScene.exit();
    }
    this.currentScene = scene;
    this.bus?.emit("scene:changed", { scene: scene.sceneId ?? null });
    if (scene.enter) {
      scene.enter();
    }
  }

  start() {
    if (this.running) {
      return;
    }
    this.running = true;
    this.lastTimestamp = performance.now();
    requestAnimationFrame((timestamp) => this.frame(timestamp));
  }

  stop() {
    this.running = false;
  }

  frame(timestamp) {
    if (!this.running) {
      return;
    }

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const frameDelta = Math.min(rawDelta, this.config.loop.maxFrameDelta);
    this.accumulator += frameDelta;

    let updateCount = 0;
    while (this.accumulator >= this.fixedStep) {
      const scaledStep = this.time.step(this.fixedStep);
      if (scaledStep > 0) {
        this.currentScene?.update(scaledStep);
        // TLDR One-shot inputs reach exactly one update, and survive hit-stop.
        this.input.endFrame();
      }
      this.accumulator -= this.fixedStep;
      updateCount += 1;
      if (updateCount >= this.config.loop.maxUpdatesPerFrame) {
        this.accumulator = 0;
        break;
      }
    }

    const alpha = this.fixedStep > 0 ? this.accumulator / this.fixedStep : 1;
    this.camera.update(frameDelta, this.rng);
    this.audio?.update();
    this.renderer.render(this.currentScene, this.camera, alpha);
    requestAnimationFrame((nextTimestamp) => this.frame(nextTimestamp));
  }
}
