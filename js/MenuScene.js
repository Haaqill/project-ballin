import { CONFIG } from "./settings.js";
import { TEXT } from "./strings.js";
import { renderMenuStage, renderMenuTitle, renderMenuItem } from "./MenuArt.js";
import { loadAllLevelInfo } from "./LevelCatalog.js";
import { openScene } from "./scenes.js";
import { PointerTracker, hit, drawHint, cue } from "./ui.js";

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

    const mouse = input.mouse;
    if (this.pointer.moved(mouse)) {
      const hovered = this.itemAt(mouse.x, mouse.y);
      if (hovered >= 0) this.selected = hovered;
    }
    if (this.selected !== before) cue(this.game, "move");
    const clicked = mouse.pressed && this.itemAt(mouse.x, mouse.y) === this.selected;
    if (input.wasPressed("confirm") || clicked) this.activate(this.items[this.selected]);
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
    const { width } = CONFIG.display;
    const m = CONFIG.ui.menu;
    renderMenuStage(ctx, this.time);
    renderMenuTitle(ctx);
    this.items.forEach((item, index) => {
      renderMenuItem(ctx, this.itemRect(index), item.label, this.focus[index] ?? 0);
    });

    ctx.textAlign = "center";
    if (this.items[0].id === "continue") {
      const index = this.game.save.continueLevel();
      const name = this.levelInfo[index]?.name ?? "";
      ctx.fillStyle = CONFIG.theme.warehouse.guide;
      ctx.font = CONFIG.ui.fonts.small;
      ctx.fillText(TEXT.menu.continueLevel(index + 1, name), width / 2, this.itemRect(0).y - m.continueLabelLift);
    }
    drawHint(ctx, TEXT.menu.hint, m.hintBottom);
  }

  exit() {}
}
