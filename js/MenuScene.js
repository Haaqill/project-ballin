import { CONFIG } from "./settings.js";
import { TEXT } from "./strings.js";
import { renderMenuStage } from "./MenuArt.js";
import { loadAllLevelInfo } from "./LevelCatalog.js";
import { openScene } from "./scenes.js";
import { PointerTracker, hit, cue } from "./ui.js";

// TLDR Main menu: CONTINUE/NEW GAME, LEVEL SELECT, CREDITS.
// Keys: menuUp/menuDown + confirm. Mouse: hover selects, click confirms.
export class MenuScene {
  constructor(game) {
    this.game = game;
    this.sceneId = "menu";
    this.selected = 0;
    this.time = 0;
    this.levelInfo = [];
    this.pointer = new PointerTracker();
    this.items = this.buildItems();
    this.starting = false;
    this.focus = [];
  }

  buildItems() {
    const hasProgress = this.game.save?.hasProgress() ?? false;
    return [
      { id: hasProgress ? "continue" : "new", label: hasProgress ? TEXT.menu.continue : TEXT.menu.newGame },
      { id: "levels", label: TEXT.menu.levelSelect },
      { id: "credits", label: TEXT.menu.credits },
    ];
  }

  enter() {
    this.game.input.setBindings(CONFIG.input.keys);
    this.game.time.setTimeScale(CONFIG.time.defaultTimeScale);
    this.items = this.buildItems();
    this.starting = false;
    loadAllLevelInfo().then((info) => {
      this.levelInfo = info;
    });
  }

  itemRect(index) {
    const m = CONFIG.ui.menu;
    return {
      x: (CONFIG.display.width - m.itemWidth) / 2,
      y: m.firstItemY + index * (m.itemHeight + m.itemGap),
      width: m.itemWidth,
      height: m.itemHeight,
    };
  }

  itemAt(x, y) {
    return this.items.findIndex((_, index) => hit(this.itemRect(index), x, y));
  }

  update(dt) {
    this.time += dt;
    const input = this.game.input;
    const n = this.items.length;
    const before = this.selected;
    this.items.forEach((_, i) => {
      const from = this.focus[i] ?? 0;
      this.focus[i] = from + ((i === this.selected ? 1 : 0) - from) * Math.min(1, CONFIG.ui.menu.ease * dt);
    });
    if (input.wasPressed("menuUp")) this.selected = (this.selected + n - 1) % n;
    if (input.wasPressed("menuDown")) this.selected = (this.selected + 1) % n;

    if (this.selected !== before) cue(this.game, "move");
    if (input.wasPressed("confirm")) this.activate(this.items[this.selected]);
  }

  activate(item) {
    if (!item || this.starting) return;
    this.game.audio?.unlock();
    if (item.id === "credits" || item.id === "levels") {
      cue(this.game, "confirm");
      openScene(this.game, item.id);
      return;
    }
    this.starting = true;
    cue(this.game, "start");
    const index = item.id === "continue" ? this.game.save?.continueLevel() ?? 0 : 0;
    openScene(this.game, "play", index);
  }

  render(ctx) {
    renderMenuStage(ctx, this.time);
  }

  exit() {}
}
