import { Sprites } from "./Sprites.js";
import { loadAllLevelInfo } from "./LevelCatalog.js";

const ITEM_WIDTH = 190;
const ITEM_HEIGHT = 22;
const ITEM_GAP = 6;
const FIRST_ITEM_Y = 138;

/**
 * Main menu: CONTINUE (or NEW GAME when there is no save), LEVEL SELECT and CREDITS.
 * Keyboard: menuUp/menuDown + confirm. Mouse: hover selects, click confirms.
 */
export class MenuScene {
  constructor(game) {
    this.game = game;
    this.selected = 0;
    this.time = 0;
    this.levelInfo = [];
    this.lastMouse = { x: -1, y: -1 };
    this.items = this.buildItems();
    this.starting = false;
  }

  buildItems() {
    const hasProgress = this.game.save?.hasProgress() ?? false;
    return [
      { id: hasProgress ? "continue" : "new", label: hasProgress ? "CONTINUE" : "NEW GAME" },
      { id: "levels", label: "LEVEL SELECT" },
      { id: "credits", label: "CREDITS" },
    ];
  }

  enter() {
    this.game.input.setBindings(this.game.config.input.keys);
    this.game.time.setTimeScale(this.game.config.time.defaultTimeScale);
    this.items = this.buildItems();
    this.starting = false;
    loadAllLevelInfo().then((info) => {
      this.levelInfo = info;
    });
  }

  itemRect(index) {
    const { width } = this.game.config.display;
    return {
      x: (width - ITEM_WIDTH) / 2,
      y: FIRST_ITEM_Y + index * (ITEM_HEIGHT + ITEM_GAP),
      width: ITEM_WIDTH,
      height: ITEM_HEIGHT,
    };
  }

  itemAt(x, y) {
    return this.items.findIndex((_, index) => {
      const r = this.itemRect(index);
      return x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
    });
  }

  update(dt) {
    this.time += dt;
    const input = this.game.input;
    if (input.wasPressed("menuUp")) this.selected = (this.selected + this.items.length - 1) % this.items.length;
    if (input.wasPressed("menuDown")) this.selected = (this.selected + 1) % this.items.length;

    const mouse = input.mouse;
    if (mouse.x !== this.lastMouse.x || mouse.y !== this.lastMouse.y) {
      this.lastMouse = { x: mouse.x, y: mouse.y };
      const hovered = this.itemAt(mouse.x, mouse.y);
      if (hovered >= 0) this.selected = hovered;
    }

    let activate = input.wasPressed("confirm");
    if (mouse.pressed && this.itemAt(mouse.x, mouse.y) === this.selected) activate = true;
    if (activate) this.activate(this.items[this.selected]);
  }

  activate(item) {
    if (!item || this.starting) return;
    this.game.audio?.unlock();
    if (item.id === "credits") {
      import("./CreditsScene.js").then(({ CreditsScene }) => {
        this.game.setScene(new CreditsScene(this.game));
      });
      return;
    }
    if (item.id === "levels") {
      import("./LevelSelectScene.js").then(({ LevelSelectScene }) => {
        this.game.setScene(new LevelSelectScene(this.game));
      });
      return;
    }
    this.starting = true;
    const index = item.id === "continue" ? this.game.save?.continueLevel() ?? 0 : 0;
    import("./PlayScene.js").then(({ PlayScene }) => {
      this.game.setScene(new PlayScene(this.game, index));
    });
  }

  render(ctx) {
    const { width, height } = this.game.config.display;
    const theme = this.game.config.theme.warehouse;

    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, theme.backgroundTop);
    gradient.addColorStop(1, theme.backgroundBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Factory floor and a few background machines.
    ctx.fillStyle = "#1a2128";
    for (const [x, w, h] of [[20, 46, 60], [96, 30, 36], [350, 54, 72], [424, 28, 44]]) {
      ctx.fillRect(x, height - 32 - h, w, h);
    }
    ctx.fillStyle = "#26323b";
    ctx.fillRect(0, height - 32, width, 32);
    ctx.fillStyle = theme.playerAccent;
    ctx.fillRect(0, height - 32, width, 2);

    // Title.
    ctx.textAlign = "center";
    ctx.fillStyle = theme.player;
    ctx.font = "bold 34px monospace";
    ctx.fillText("UNIT-B", width / 2, 70);
    ctx.fillStyle = theme.playerAccent;
    ctx.fillRect(width / 2 - 62, 78, 124, 2);
    ctx.fillStyle = theme.guide;
    ctx.font = "10px monospace";
    ctx.fillText("BIPED  /  ORB", width / 2, 96);

    // Mascots: the two modes either side of the menu.
    const bob = Math.sin(this.time * 3) * 2;
    const biped = Sprites.get("biped_idle", 0);
    const orb = Sprites.get("orb_normal", 0);
    if (biped) ctx.drawImage(biped, Math.round(96), Math.round(height - 32 - biped.height));
    if (orb) ctx.drawImage(orb, Math.round(width - 110), Math.round(height - 32 - orb.height + bob));

    // Items.
    ctx.font = "bold 12px monospace";
    this.items.forEach((item, index) => {
      const r = this.itemRect(index);
      const active = index === this.selected;
      ctx.fillStyle = active ? "rgba(255, 157, 66, 0.18)" : "rgba(255, 255, 255, 0.04)";
      ctx.fillRect(r.x, r.y, r.width, r.height);
      if (active) {
        ctx.strokeStyle = theme.playerAccent;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.width - 1, r.height - 1);
      }
      ctx.fillStyle = active ? theme.playerAccent : theme.player;
      ctx.fillText(item.label, width / 2, r.y + 15);
    });

    // What Continue will load.
    const first = this.items[0];
    if (first.id === "continue") {
      const index = this.game.save.continueLevel();
      const info = this.levelInfo[index];
      ctx.fillStyle = theme.guide;
      ctx.font = "9px monospace";
      const name = info ? info.name : "";
      ctx.fillText(`Level ${index + 1}${name ? `: ${name}` : ""}`, width / 2, this.itemRect(0).y - 4);
    }

    ctx.fillStyle = theme.guide;
    ctx.font = "9px monospace";
    ctx.fillText("W/S or arrows: select   Enter / Space / click: confirm", width / 2, height - 10);
  }

  exit() {}
}
