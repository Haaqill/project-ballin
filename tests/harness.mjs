// Headless play harness: runs the REAL PlayScene (real Level, Player, entities,
// EventBus, Time, Camera) with scripted keyboard/mouse input, no browser needed.
// Used to prove levels are completable and to reproduce gameplay bugs.
// Not a test file itself (the name does not match *.test.mjs).

import { CONFIG } from "../js/settings.js";
import { EventBus } from "../js/EventBus.js";
import { Input } from "../js/Input.js";
import { Rng } from "../js/Rng.js";
import { Time } from "../js/Time.js";
import { Camera } from "../js/Camera.js";
import { PlayScene } from "../js/PlayScene.js";
import { stepOrb } from "../js/step.js";

const FIXED = CONFIG.loop.fixedStep;
const noop = () => {};

function makeInput() {
  const documentStub = { addEventListener: noop, removeEventListener: noop };
  const canvasStub = {
    width: CONFIG.display.width,
    height: CONFIG.display.height,
    addEventListener: noop,
    removeEventListener: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: CONFIG.display.width, height: CONFIG.display.height }),
  };
  const input = new Input(documentStub, canvasStub);
  input.setBindings(CONFIG.input.keys);
  return input;
}

export class Sim {
  constructor(levelIndex, { save = null } = {}) {
    this.events = [];
    this.bus = new EventBus();
    this.input = makeInput();
    this.nextScene = null;
    this.game = {
      bus: this.bus,
      input: this.input,
      rng: new Rng(1),
      time: new Time(),
      camera: new Camera(CONFIG.display.width, CONFIG.display.height),
      audio: null,
      save,
      setScene: (scene) => {
        this.nextScene = scene;
      },
    };
    for (const name of [
      "player:died", "goal:reached", "checkpoint:activated", "collectible:collected",
      "enemy:defeated", "panel:broken", "lever:changed", "impact-button:activated", "mode:changed",
    ]) {
      this.bus.on(name, (payload) => this.events.push({ name, payload, tick: this.tick }));
    }
    this.tick = 0;
    this.scene = new PlayScene(this.game, levelIndex);
    this.scene.enter();
  }

  async ready() {
    await this.scene.loadPromise;
    if (this.scene.loadingError) throw new Error(this.scene.loadingError);
    return this;
  }

  get player() { return this.scene.player; }
  get level() { return this.scene.level; }
  count(name) { return this.events.filter((e) => e.name === name).length; }
  last(name) { return this.events.filter((e) => e.name === name).at(-1); }

  /** One 1/120 s frame, mirroring Game.frame (hit-stop and slow-mo included). */
  step() {
    const dt = this.game.time.step(FIXED);
    if (dt > 0) this.scene.update(dt);
    this.game.camera.update?.(dt, this.game.rng);
    this.input.endFrame();
    this.tick += 1;
  }

  run(frames) {
    for (let i = 0; i < frames; i += 1) this.step();
  }

  seconds(s) {
    this.run(Math.round(s / FIXED));
  }

  key(code, down) {
    if (down) this.input.onKeyDown({ code, preventDefault: noop });
    else this.input.onKeyUp({ code, preventDefault: noop });
  }

  tap(code, frames = 1) {
    this.key(code, true);
    this.run(frames);
    this.key(code, false);
  }

  /** Hold a key while stepping `frames` frames. */
  hold(code, frames) {
    this.key(code, true);
    this.run(frames);
    this.key(code, false);
  }

  get cx() { return this.player.x + this.player.width / 2; }
  get feetY() { return this.player.y + this.player.height; }

  /** Walk until the player's centre x is within `tolerance` of x (or give up). */
  walkTo(x, { tolerance = 3, maxFrames = 2400 } = {}) {
    for (let i = 0; i < maxFrames; i += 1) {
      const dx = x - this.cx;
      if (Math.abs(dx) <= tolerance) break;
      const code = dx > 0 ? "KeyD" : "KeyA";
      this.key(code, true);
      this.step();
      this.key(code, false);
    }
    this.run(30); // let the run decelerate
    return this;
  }

  /** Run in a direction and jump when centre x passes `jumpAt`; hold jump `holdFrames`. */
  runJump(direction, jumpAt, { holdFrames = 80, totalFrames = 160 } = {}) {
    const code = direction > 0 ? "KeyD" : "KeyA";
    this.key(code, true);
    let jumped = false;
    for (let i = 0; i < totalFrames * 3 && !jumped; i += 1) {
      const passed = direction > 0 ? this.cx >= jumpAt : this.cx <= jumpAt;
      if (passed) {
        this.key("Space", true);
        jumped = true;
      }
      this.step();
    }
    for (let i = 0; i < holdFrames; i += 1) this.step();
    this.key("Space", false);
    for (let i = 0; i < totalFrames - holdFrames; i += 1) this.step();
    this.key(code, false);
    this.run(30);
    return this;
  }

  /**
   * Run-and-jump macro. Holds `dir` until centre x reaches `stopAt` (default: never),
   * presses jump when centre x reaches `jumpAt` and holds it `hold` frames (variable jump),
   * then waits until the player is grounded again (or `max` frames pass).
   */
  hop({ dir = 1, jumpAt, hold = 80, stopAt = null, max = 420 } = {}) {
    const code = dir > 0 ? "KeyD" : "KeyA";
    const reached = (x) => (dir > 0 ? this.cx >= x : this.cx <= x);
    let jumpedAt = -1;
    for (let i = 0; i < max; i += 1) {
      const running = stopAt === null || !reached(stopAt);
      if (running) this.key(code, true);
      if (jumpedAt < 0 && reached(jumpAt)) {
        this.key("Space", true);
        jumpedAt = i;
      }
      if (jumpedAt >= 0 && i - jumpedAt === hold) this.key("Space", false);
      this.step();
      if (running) this.key(code, false);
      if (jumpedAt >= 0 && i - jumpedAt > 20 && this.player.ground) break;
    }
    this.key("Space", false);
    this.run(30);
    return this;
  }

  interact() {
    this.tap("KeyE", 2);
    this.run(10);
  }

  transform() {
    this.tap("KeyQ", 1);
    this.run(5);
  }

  /** Aim and release an Orb shot with the given screen-space drag (slingshot: shot goes opposite). */
  shoot(dragX, dragY, { anchor = { x: 240, y: 135 } } = {}) {
    const mouse = (x, y) => this.input.onMouseMove({ clientX: x, clientY: y });
    mouse(anchor.x, anchor.y);
    this.input.onMouseDown({ button: 0, clientX: anchor.x, clientY: anchor.y, preventDefault: noop });
    this.step();
    mouse(anchor.x + dragX, anchor.y + dragY);
    this.step();
    this.input.onMouseUp({ button: 0, clientX: anchor.x + dragX, clientY: anchor.y + dragY });
    this.step();
  }

  /**
   * Find a drag that makes the Orb hit `target` ({x, y, radius}) at >= minSpeed, by
   * simulating the pure stepOrb from the current Orb state. Returns {dx, dy} or null.
   */
  findShot(target, { minSpeed = CONFIG.orb.attackSpeedThreshold, maxSeconds = 4, pulls = [70, 60, 50, 40, 30] } = {}) {
    const p = this.player;
    const maxPull = CONFIG.orb.maxPullDistance;
    let best = null;
    for (const pull of pulls) {
      for (let deg = 0; deg < 360; deg += 2) {
        const rad = (deg * Math.PI) / 180;
        // drag is opposite to the shot direction
        const dragX = -Math.cos(rad) * Math.min(pull, maxPull);
        const dragY = -Math.sin(rad) * Math.min(pull, maxPull);
        const strength = Math.min(Math.hypot(dragX, dragY), maxPull) / maxPull;
        const speed = strength * CONFIG.orb.maxLaunchSpeed;
        let state = {
          x: p.x + p.radius, y: p.y + p.radius, radius: p.radius,
          vx: Math.cos(rad) * speed, vy: Math.sin(rad) * speed,
          resting: false, restCounter: 0, lastNormal: null,
        };
        const steps = Math.round(maxSeconds / FIXED);
        for (let i = 0; i < steps; i += 1) {
          state = stepOrb(state, FIXED, this.level);
          if (state.y > this.level.pixelHeight) break;
          const d = Math.hypot(state.x - target.x, state.y - target.y);
          if (d <= (target.radius ?? 6) && Math.hypot(state.vx, state.vy) >= minSpeed) {
            if (!best || i < best.frames) best = { dx: Math.round(dragX), dy: Math.round(dragY), frames: i };
            break;
          }
        }
        if (best) return best;
      }
    }
    return best;
  }
}

export async function createSim(levelIndex, options) {
  return new Sim(levelIndex, options).ready();
}
