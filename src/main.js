import { CONFIG } from "./config.js";
import { Game } from "./core/Game.js";
import { EventBus } from "./core/EventBus.js";
import { Input } from "./core/Input.js";
import { Rng } from "./core/Rng.js";
import { Time } from "./core/Time.js";
import { Camera } from "./core/Camera.js";
import { Renderer } from "./render/Renderer.js";
import { MenuScene } from "./scenes/MenuScene.js";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d", { alpha: false });
context.imageSmoothingEnabled = false;

const bus = new EventBus();
const input = new Input(document, canvas);
const rng = new Rng();
const time = new Time();
const camera = new Camera(CONFIG.display.width, CONFIG.display.height);
const renderer = new Renderer(context, canvas, CONFIG);

const game = new Game({
  canvas,
  bus,
  input,
  rng,
  time,
  camera,
  renderer,
  config: CONFIG,
});

game.setScene(new MenuScene(game));
game.start();
