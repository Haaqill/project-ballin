// TLDR Wire services and start the game.
import { CONFIG } from "./settings.js";
import { Game } from "./Game.js";
import { EventBus } from "./EventBus.js";
import { Input } from "./Input.js";
import { Rng } from "./Rng.js";
import { Time } from "./Time.js";
import { Camera } from "./Camera.js";
import { Renderer } from "./Renderer.js";
import { Sprites } from "./Sprites.js";
import { Audio } from "./Audio.js";
import { mountOverlay } from "./overlay.js";
import { MenuScene } from "./MenuScene.js";
import { TuningPanel } from "./TuningPanel.js";
import { SaveData, defaultStorage } from "./SaveData.js";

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
const audio = new Audio(bus, defaultStorage());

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
game.save = new SaveData();

// TLDR Tuning panel lives here so it works in every scene.
const tuningPanel = new TuningPanel();
game.tuningPanel = tuningPanel;
document.addEventListener("keydown", (event) => {
  if (!event.repeat && CONFIG.input.keys.tuning.includes(event.code)) {
    tuningPanel.toggle();
  }
});

// TLDR Volume keys work in every scene.
document.addEventListener("keydown", (event) => {
  const { volumeDown, volumeUp, musicToggle } = CONFIG.input.keys;
  if (volumeDown.includes(event.code)) audio.stepVolume(-1);
  if (volumeUp.includes(event.code)) audio.stepVolume(1);
  if (musicToggle.includes(event.code) && !event.repeat) audio.toggleChannel("music");
});

mountOverlay(game);
game.setScene(new MenuScene(game));
game.start();
