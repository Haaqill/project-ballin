import { CONFIG } from "./config.js";
import { Game } from "./core/Game.js";
import { EventBus } from "./core/EventBus.js";
import { Input } from "./core/Input.js";
import { Rng } from "./core/Rng.js";
import { Time } from "./core/Time.js";
import { Camera } from "./core/Camera.js";
import { Renderer } from "./render/Renderer.js";
import { Sprites } from "./render/Sprites.js";
import { Audio } from "./audio/Audio.js";
import { MenuScene } from "./scenes/MenuScene.js";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d", { alpha: false });
context.imageSmoothingEnabled = false;
Sprites.init();

const bus = new EventBus();
const input = new Input(document, canvas);
const rng = new Rng();
const time = new Time();
const camera = new Camera(CONFIG.display.width, CONFIG.display.height);
const renderer = new Renderer(context, canvas, CONFIG);
const audio = new Audio(bus);

const unlockAudio = () => audio.unlock();
document.addEventListener("keydown", unlockAudio, { once: true });
document.addEventListener("mousedown", unlockAudio, { once: true });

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
game.audio = audio;

game.setScene(new MenuScene(game));
game.start();
