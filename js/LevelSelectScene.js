import { loadAllLevelInfo } from "./LevelCatalog.js";

const ROW_WIDTH = 300;
const ROW_HEIGHT = 28;
const ROW_GAP = 5;
const FIRST_ROW_Y = 66;

/** Level list with lock state and chips per level. Locked levels cannot be started. */
export class LevelSelectScene {
  constructor(game) {
    this.game = game;
    const save = game.save;
    this.selected = save?.hasProgress() ? save.continueLevel() : 0;
    this.scroll = 0;
    this.levelInfo = [];
    this.denyTimer = 0;
    this.lastMouse = { x: -1, y: -1 };
    this.starting = false;
    this.keepSelectionVisible();
  }

  get count() {
    return this.game.config.levels.length;
  }

  get visible() {
    return Math.min(this.count, this.game.config.menu.visibleLevels);
  }

  enter() {
    this.game.input.setBindings(this.game.config.input.keys);
    loadAllLevelInfo().then((info) => {
      this.levelInfo = info;
    });
  }

  keepSelectionVisible() {
    if (this.selected < this.scroll) this.scroll = this.selected;
    if (this.selected >= this.scroll + this.visible) this.scroll = this.selected - this.visible + 1;
    this.scroll = Math.max(0, Math.min(this.count - this.visible, this.scroll));
  }

  rowRect(slot) {
    const { width } = this.game.config.display;
    return {
      x: (width - ROW_WIDTH) / 2,
      y: FIRST_ROW_Y + slot * (ROW_HEIGHT + ROW_GAP),
      width: ROW_WIDTH,
      height: ROW_HEIGHT,
    };
  }

  rowAt(x, y) {
    for (let slot = 0; slot < this.visible; slot += 1) {
      const r = this.rowRect(slot);
      if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) return this.scroll + slot;
    }
    return -1;
  }

  isUnlocked(index) {
    return this.game.save ? this.game.save.isUnlocked(index) : index === 0;
  }

  update(dt) {
    this.denyTimer = Math.max(0, this.denyTimer - dt);
    const input = this.game.input;
    if (input.wasPressed("menuUp")) this.selected = (this.selected + this.count - 1) % this.count;
    if (input.wasPressed("menuDown")) this.selected = (this.selected + 1) % this.count;

    const mouse = input.mouse;
    if (mouse.x !== this.lastMouse.x || mouse.y !== this.lastMouse.y) {
      this.lastMouse = { x: mouse.x, y: mouse.y };
      const hovered = this.rowAt(mouse.x, mouse.y);
      if (hovered >= 0) this.selected = hovered;
    }
    this.keepSelectionVisible();

    if (input.wasPressed("back")) {
      this.goBack();
      return;
    }
    let activate = input.wasPressed("confirm");
    if (mouse.pressed && this.rowAt(mouse.x, mouse.y) === this.selected) activate = true;
    if (activate) this.startSelected();
  }

  goBack() {
    import("./MenuScene.js").then(({ MenuScene }) => {
      this.game.setScene(new MenuScene(this.game));
    });
  }

  startSelected() {
    if (this.starting) return;
    if (!this.isUnlocked(this.selected)) {
      this.denyTimer = 0.3;
      return;
    }
    this.starting = true;
    this.game.audio?.unlock();
    const index = this.selected;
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

    ctx.textAlign = "center";
    ctx.fillStyle = theme.player;
    ctx.font = "bold 20px monospace";
    ctx.fillText("LEVEL SELECT", width / 2, 40);
    ctx.fillStyle = theme.playerAccent;
    ctx.fillRect(width / 2 - 56, 46, 112, 2);

    const save = this.game.save;
    for (let slot = 0; slot < this.visible; slot += 1) {
      const index = this.scroll + slot;
      const r = this.rowRect(slot);
      const unlocked = this.isUnlocked(index);
      const active = index === this.selected;
      const denied = active && this.denyTimer > 0;
      const info = this.levelInfo[index];

      ctx.fillStyle = denied ? "rgba(255, 123, 114, 0.28)" : active ? "rgba(255, 157, 66, 0.18)" : "rgba(255, 255, 255, 0.04)";
      ctx.fillRect(r.x, r.y, r.width, r.height);
      if (active) {
        ctx.strokeStyle = denied ? "#ff7b72" : theme.playerAccent;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.width - 1, r.height - 1);
      }

      ctx.textAlign = "left";
      ctx.font = "bold 12px monospace";
      ctx.fillStyle = !unlocked ? "#5d6870" : active ? theme.playerAccent : theme.player;
      ctx.fillText(String(index + 1).padStart(2, "0"), r.x + 10, r.y + 18);
      ctx.fillStyle = unlocked ? (active ? theme.playerAccent : theme.player) : "#5d6870";
      ctx.fillText(unlocked ? (info?.name ?? "...") : "???", r.x + 38, r.y + 18);

      ctx.textAlign = "right";
      ctx.font = "10px monospace";
      if (!unlocked) {
        ctx.fillStyle = "#5d6870";
        ctx.fillText("LOCKED", r.x + r.width - 10, r.y + 17);
      } else {
        const total = info?.chips ?? 0;
        const got = save?.chipsFor(index) ?? 0;
        ctx.fillStyle = save?.isCompleted(index) ? "#72d48f" : theme.guide;
        ctx.fillText(save?.isCompleted(index) ? `DONE  CHIPS ${got}/${total}` : `CHIPS ${got}/${total}`, r.x + r.width - 10, r.y + 17);
      }
    }

    ctx.textAlign = "center";
    ctx.fillStyle = theme.guide;
    ctx.font = "9px monospace";
    if (this.scroll > 0) ctx.fillText("^", width / 2, FIRST_ROW_Y - 6);
    if (this.scroll + this.visible < this.count) {
      ctx.fillText("v", width / 2, FIRST_ROW_Y + this.visible * (ROW_HEIGHT + ROW_GAP) + 4);
    }
    ctx.fillText("W/S or arrows: select   Enter / Space / click: play   Esc: back", width / 2, height - 10);
  }

  exit() {}
}
