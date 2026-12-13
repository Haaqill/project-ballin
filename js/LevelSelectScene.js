import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { TEXT } from "./strings.js";
import { loadAllLevelInfo } from "./LevelCatalog.js";
import { openScene } from "./scenes.js";
import { formatTime } from "./RunStats.js";
import { PointerTracker, hit, fillBackground, drawHeading, drawRowBox, drawHint, cue } from "./ui.js";

const RANK_COLORS = Object.freeze({ S: PALETTE.gold, A: PALETTE.green, B: PALETTE.cyan, C: PALETTE.guide });

// TLDR Scrollable level list with lock state and chips; locked levels cannot start.
export class LevelSelectScene {
  constructor(game) {
    this.game = game;
    this.sceneId = "levels";
    const save = game.save;
    this.selected = save?.hasProgress() ? save.continueLevel() : 0;
    this.scroll = 0;
    this.levelInfo = [];
    this.denyTimer = 0;
    this.resetTimer = 0;
    this.pointer = new PointerTracker();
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
    this.game.input.setBindings(CONFIG.input.keys);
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
    const l = CONFIG.ui.levelSelect;
    return {
      x: (CONFIG.display.width - l.rowWidth) / 2,
      y: l.firstRowY + slot * (l.rowHeight + l.rowGap),
      width: l.rowWidth,
      height: l.rowHeight,
    };
  }

  rowAt(x, y) {
    for (let slot = 0; slot < this.visible; slot += 1) {
      if (hit(this.rowRect(slot), x, y)) return this.scroll + slot;
    }
    return -1;
  }

  isUnlocked(index) {
    return this.game.save ? this.game.save.isUnlocked(index) : index === 0;
  }

  update(dt) {
    this.denyTimer = Math.max(0, this.denyTimer - dt);
    this.resetTimer = Math.max(0, this.resetTimer - dt);
    const input = this.game.input;
    const before = this.selected;
    if (input.wasPressed("resetSave")) this.requestReset();
    if (input.wasPressed("menuUp")) this.selected = (this.selected + this.count - 1) % this.count;
    if (input.wasPressed("menuDown")) this.selected = (this.selected + 1) % this.count;

    const mouse = input.mouse;
    if (this.pointer.moved(mouse)) {
      const hovered = this.rowAt(mouse.x, mouse.y);
      if (hovered >= 0) this.selected = hovered;
    }
    if (this.selected !== before) cue(this.game, "move");
    this.keepSelectionVisible();

    if (input.wasPressed("back")) {
      cue(this.game, "back");
      openScene(this.game, "menu");
      return;
    }
    const clicked = mouse.pressed && this.rowAt(mouse.x, mouse.y) === this.selected;
    if (input.wasPressed("confirm") || clicked) this.startSelected();
  }

  // TLDR First press arms, second press within the window erases progress.
  requestReset() {
    if (this.resetTimer <= 0) {
      this.resetTimer = CONFIG.menu.resetConfirmTime;
      cue(this.game, "warn");
      return;
    }
    cue(this.game, "reset");
    this.resetTimer = 0;
    this.game.save?.reset();
    this.selected = 0;
  }

  startSelected() {
    if (this.starting) return;
    if (!this.isUnlocked(this.selected)) {
      this.denyTimer = CONFIG.ui.levelSelect.denyTime;
      cue(this.game, "deny");
      return;
    }
    this.starting = true;
    cue(this.game, "start");
    this.game.audio?.unlock();
    openScene(this.game, "play", this.selected);
  }

  // TLDR One row: number, name, and right-aligned status (locked/chips/done).
  renderRow(ctx, slot) {
    const l = CONFIG.ui.levelSelect;
    const theme = CONFIG.theme.warehouse;
    const save = this.game.save;
    const index = this.scroll + slot;
    const r = this.rowRect(slot);
    const unlocked = this.isUnlocked(index);
    const active = index === this.selected;
    const info = this.levelInfo[index];
    const textColor = !unlocked ? PALETTE.locked : active ? theme.playerAccent : theme.player;

    drawRowBox(ctx, r, { active, denied: active && this.denyTimer > 0 });
    ctx.textAlign = "left";
    ctx.font = CONFIG.ui.fonts.item;
    ctx.fillStyle = textColor;
    ctx.fillText(String(index + 1).padStart(2, "0"), r.x + l.numberX, r.y + l.textY);
    const name = unlocked ? (info?.name ?? TEXT.levelSelect.loadingName) : TEXT.levelSelect.lockedName;
    ctx.fillText(name, r.x + l.nameX, r.y + l.textY);

    ctx.textAlign = "right";
    ctx.font = CONFIG.ui.fonts.hint;
    const rightX = r.x + r.width - l.rightPad;
    if (!unlocked) {
      ctx.fillStyle = PALETTE.locked;
      ctx.fillText(TEXT.levelSelect.locked, rightX, r.y + l.rightTextY);
      return;
    }
    const total = info?.chips ?? 0;
    const got = save?.chipsFor(index) ?? 0;
    const done = save?.isCompleted(index);
    const best = save?.bestFor?.(index);
    const chipsY = best?.time ? r.y + l.rightTextY - 5 : r.y + l.rightTextY;
    ctx.fillStyle = done ? PALETTE.green : theme.guide;
    ctx.fillText(done ? TEXT.levelSelect.chipsDone(got, total) : TEXT.levelSelect.chips(got, total), rightX, chipsY);
    if (best?.time) {
      ctx.fillStyle = RANK_COLORS[best.rank] ?? theme.guide;
      ctx.fillText(TEXT.levelSelect.best(best.rank ?? "-", formatTime(best.time)), rightX, r.y + l.rightTextY + 6);
    }
  }

  render(ctx) {
    const { width } = CONFIG.display;
    const l = CONFIG.ui.levelSelect;
    fillBackground(ctx);
    drawHeading(ctx, TEXT.levelSelect.title, l.titleY, l.titleRuleY, l.titleRuleHalfW);
    for (let slot = 0; slot < this.visible; slot += 1) this.renderRow(ctx, slot);

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.theme.warehouse.guide;
    ctx.font = CONFIG.ui.fonts.small;
    if (this.scroll > 0) ctx.fillText(TEXT.levelSelect.scrollUp, width / 2, l.firstRowY - l.arrowUpLift);
    if (this.scroll + this.visible < this.count) {
      ctx.fillText(TEXT.levelSelect.scrollDown, width / 2, l.firstRowY + this.visible * (l.rowHeight + l.rowGap) + l.arrowDownDrop);
    }
    drawHint(ctx, this.resetTimer > 0 ? TEXT.levelSelect.resetConfirm : TEXT.levelSelect.hint, l.hintBottom);
  }

  exit() {}
}
