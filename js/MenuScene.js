import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { TEXT } from "./strings.js";
import { Sprites } from "./Sprites.js";
import { loadAllLevelInfo } from "./LevelCatalog.js";
import { openScene } from "./scenes.js";
import { PointerTracker, hit, fillBackground, drawRowBox, drawHint } from "./ui.js";

// TLDR Main menu: CONTINUE/NEW GAME, LEVEL SELECT, CREDITS.
// Keys: menuUp/menuDown + confirm. Mouse: hover selects, click confirms.
export class MenuScene {
  constructor(game) {
    this.game = game;
    this.selected = 0;
    this.time = 0;
    this.levelInfo = [];
    this.pointer = new PointerTracker();
    this.items = this.buildItems();
    this.starting = false;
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
    if (input.wasPressed("menuUp")) this.selected = (this.selected + n - 1) % n;
    if (input.wasPressed("menuDown")) this.selected = (this.selected + 1) % n;

    const mouse = input.mouse;
    if (this.pointer.moved(mouse)) {
      const hovered = this.itemAt(mouse.x, mouse.y);
      if (hovered >= 0) this.selected = hovered;
    }
    const clicked = mouse.pressed && this.itemAt(mouse.x, mouse.y) === this.selected;
    if (input.wasPressed("confirm") || clicked) this.activate(this.items[this.selected]);
  }

  activate(item) {
    if (!item || this.starting) return;
    this.game.audio?.unlock();
    if (item.id === "credits" || item.id === "levels") {
      openScene(this.game, item.id);
      return;
    }
    this.starting = true;
    const index = item.id === "continue" ? this.game.save?.continueLevel() ?? 0 : 0;
    openScene(this.game, "play", index);
  }

  renderBackdrop(ctx) {
    const { width, height } = CONFIG.display;
    const m = CONFIG.ui.menu;
    const theme = CONFIG.theme.warehouse;
    const floorY = height - m.floorHeight;
    fillBackground(ctx);
    ctx.fillStyle = PALETTE.menuMachine;
    for (const [x, w, h] of m.machines) ctx.fillRect(x, floorY - h, w, h);
    ctx.fillStyle = PALETTE.menuFloor;
    ctx.fillRect(0, floorY, width, m.floorHeight);
    ctx.fillStyle = theme.playerAccent;
    ctx.fillRect(0, floorY, width, m.floorRuleHeight);
  }

  renderTitle(ctx) {
    const { width } = CONFIG.display;
    const m = CONFIG.ui.menu;
    const theme = CONFIG.theme.warehouse;
    ctx.textAlign = "center";
    ctx.fillStyle = theme.player;
    ctx.font = CONFIG.ui.fonts.title;
    ctx.fillText(TEXT.menu.title, width / 2, m.titleY);
    ctx.fillStyle = theme.playerAccent;
    ctx.fillRect(width / 2 - m.titleRuleHalfW, m.titleRuleY, m.titleRuleHalfW * 2, 2);
    ctx.fillStyle = theme.guide;
    ctx.font = CONFIG.ui.fonts.hint;
    ctx.fillText(TEXT.menu.subtitle, width / 2, m.subtitleY);
  }

  // TLDR The two player modes stand either side of the menu; orb bobs.
  // bob = sin(t * speed) * amplitude
  renderMascots(ctx) {
    const { width, height } = CONFIG.display;
    const m = CONFIG.ui.menu;
    const floorY = height - m.floorHeight;
    const bob = Math.sin(this.time * m.bobSpeed) * m.bobAmplitude;
    const biped = Sprites.get("biped_idle", 0);
    const orb = Sprites.get("orb_normal", 0);
    if (biped) ctx.drawImage(biped, Math.round(m.bipedX), Math.round(floorY - biped.height));
    if (orb) ctx.drawImage(orb, Math.round(width - m.orbRightInset), Math.round(floorY - orb.height + bob));
  }

  render(ctx) {
    const { width, height } = CONFIG.display;
    const m = CONFIG.ui.menu;
    const theme = CONFIG.theme.warehouse;
    this.renderBackdrop(ctx);
    this.renderTitle(ctx);
    this.renderMascots(ctx);

    ctx.font = CONFIG.ui.fonts.item;
    this.items.forEach((item, index) => {
      const r = this.itemRect(index);
      const active = index === this.selected;
      drawRowBox(ctx, r, { active });
      ctx.fillStyle = active ? theme.playerAccent : theme.player;
      ctx.fillText(item.label, width / 2, r.y + m.itemTextY);
    });

    if (this.items[0].id === "continue") {
      const index = this.game.save.continueLevel();
      const name = this.levelInfo[index]?.name ?? "";
      ctx.fillStyle = theme.guide;
      ctx.font = CONFIG.ui.fonts.small;
      ctx.fillText(TEXT.menu.continueLevel(index + 1, name), width / 2, this.itemRect(0).y - m.continueLabelLift);
    }
    drawHint(ctx, TEXT.menu.hint, m.hintBottom);
  }

  exit() {}
}
