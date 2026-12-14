import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { TEXT } from "./strings.js";
import { CREDITS } from "./credits.js";
import { openScene } from "./scenes.js";
import { PointerTracker, hit, fillBackground, drawHeading, drawRowBox, drawHint, cue } from "./ui.js";

// TLDR Source rect cropped to cover the destination, centred, never stretched.
export function coverRect(srcW, srcH, dstW, dstH) {
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  if (srcRatio > dstRatio) {
    const sw = srcH * dstRatio;
    return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / dstRatio;
  return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}

// TLDR Largest font size from start down to min at which text fits maxWidth.
export function fitFontSize(measure, text, maxWidth, start, min) {
  for (let size = start; size > min; size -= 1) {
    if (measure(text, size) <= maxWidth) return size;
  }
  return min;
}

function loadPhoto(src) {
  const ImageClass = globalThis.Image;
  if (!src || !ImageClass) return { image: null, ready: false };
  const entry = { image: new ImageClass(), ready: false };
  entry.image.onload = () => {
    entry.ready = true;
  };
  entry.image.onerror = () => {
    entry.ready = false; // keep the silhouette
  };
  entry.image.src = src;
  return entry;
}

// TLDR Credits: name, photo and NRP per person, paged when many.
export class CreditsScene {
  constructor(game, people = CREDITS) {
    this.game = game;
    this.sceneId = "credits";
    this.people = people;
    this.page = 0;
    this.photos = [];
    this.pointer = new PointerTracker();
    this.hover = null;
  }

  get perPage() {
    return Math.max(1, CONFIG.credits.perPage);
  }

  get pageCount() {
    return Math.max(1, Math.ceil(this.people.length / this.perPage));
  }

  enter() {
    this.game.input.setBindings(CONFIG.input.keys);
    this.photos = this.people.map((person) => loadPhoto(person.photo));
  }

  backRect() {
    const c = CONFIG.ui.credits;
    return { x: (CONFIG.display.width - c.backWidth) / 2, y: c.buttonY, width: c.backWidth, height: c.buttonHeight };
  }

  arrowRect(side) {
    const c = CONFIG.ui.credits;
    const back = this.backRect();
    const x = side < 0 ? back.x - c.arrowLeftGap : back.x + back.width + c.arrowRightGap;
    return { x, y: c.buttonY, width: c.arrowWidth, height: c.buttonHeight };
  }

  // TLDR Which button is under the mouse: "back" | "prev" | "next" | null.
  buttonAt(x, y) {
    if (hit(this.backRect(), x, y)) return "back";
    if (this.pageCount > 1 && hit(this.arrowRect(-1), x, y)) return "prev";
    if (this.pageCount > 1 && hit(this.arrowRect(1), x, y)) return "next";
    return null;
  }

  changePage(step) {
    if (this.pageCount <= 1) return;
    this.page = (this.page + step + this.pageCount) % this.pageCount;
    cue(this.game, "page");
  }

  update() {
    const input = this.game.input;
    const mouse = input.mouse;
    if (this.pointer.moved(mouse)) this.hover = this.buttonAt(mouse.x, mouse.y);

    if (input.wasPressed("left")) this.changePage(-1);
    if (input.wasPressed("right")) this.changePage(1);

    let goBack = input.wasPressed("back") || input.wasPressed("confirm");
    if (mouse.pressed) {
      const button = this.buttonAt(mouse.x, mouse.y);
      if (button === "back") goBack = true;
      else if (button === "prev") this.changePage(-1);
      else if (button === "next") this.changePage(1);
    }
    if (goBack) {
      cue(this.game, "back");
      openScene(this.game, "menu");
    }
  }

  visiblePeople() {
    const start = this.page * this.perPage;
    return this.people.slice(start, start + this.perPage).map((person, offset) => ({ person, index: start + offset }));
  }

  cardRect(slot, count) {
    const c = CONFIG.ui.credits;
    const total = count * c.cardWidth + (count - 1) * c.cardGap;
    return {
      x: Math.round((CONFIG.display.width - total) / 2) + slot * (c.cardWidth + c.cardGap),
      y: c.cardTop,
      width: c.cardWidth,
      height: c.cardHeight,
    };
  }

  drawFitted(ctx, text, x, y, maxWidth, startSize, minSize, weight = "bold") {
    const measure = (t, size) => {
      ctx.font = `${weight} ${size}px ${CONFIG.ui.fontFamily}`;
      return ctx.measureText(t).width;
    };
    const size = fitFontSize(measure, text, maxWidth, startSize, minSize);
    ctx.font = `${weight} ${size}px ${CONFIG.ui.fontFamily}`;
    ctx.fillText(text, x, y);
  }

  // TLDR Placeholder shown while loading, when photo is null, or file is missing.
  drawSilhouette(ctx, px, py, person) {
    const c = CONFIG.ui.credits;
    ctx.fillStyle = PALETTE.silhouette;
    ctx.beginPath();
    ctx.arc(px + c.photoWidth / 2, py + c.silhouetteHeadY, c.silhouetteHeadR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + c.photoWidth / 2, py + c.photoHeight + c.silhouetteBodyDrop, c.silhouetteBodyR, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = CONFIG.theme.warehouse.guide;
    ctx.textAlign = "center";
    ctx.font = CONFIG.ui.fonts.initials;
    const initials = (person.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
    ctx.fillText(initials, px + c.photoWidth / 2, py + c.photoHeight - c.initialsLift);
  }

  drawPhoto(ctx, rect, entry, person) {
    const c = CONFIG.ui.credits;
    const px = rect.x + (rect.width - c.photoWidth) / 2;
    const py = rect.y + c.photoTop;
    ctx.fillStyle = PALETTE.photoBg;
    ctx.fillRect(px, py, c.photoWidth, c.photoHeight);
    if (entry?.ready && entry.image.naturalWidth > 0) {
      const { sx, sy, sw, sh } = coverRect(entry.image.naturalWidth, entry.image.naturalHeight, c.photoWidth, c.photoHeight);
      ctx.drawImage(entry.image, sx, sy, sw, sh, px, py, c.photoWidth, c.photoHeight);
    } else {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, c.photoWidth, c.photoHeight);
      ctx.clip();
      this.drawSilhouette(ctx, px, py, person);
      ctx.restore();
    }
    ctx.fillStyle = CONFIG.theme.warehouse.playerAccent;
    const L = 8;
    const x0 = px - 2;
    const y0 = py - 2;
    const x1 = px + c.photoWidth + 2;
    const y1 = py + c.photoHeight + 2;
    for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
      ctx.fillRect(dx > 0 ? x : x - L, y - (dy > 0 ? 0 : 1), L, 1);
      ctx.fillRect(x - (dx > 0 ? 0 : 1), dy > 0 ? y : y - L, 1, L);
    }
  }

  // TLDR Card: accent top bar, corner-bracket photo frame, name, divider, NRP chip.
  drawCard(ctx, { person, index }, rect) {
    const c = CONFIG.ui.credits;
    const theme = CONFIG.theme.warehouse;
    const centerX = rect.x + rect.width / 2;
    const maxW = rect.width - c.textPad;
    ctx.fillStyle = PALETTE.menuMachine;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    ctx.fillStyle = PALETTE.steelDark;
    ctx.fillRect(rect.x, rect.y + rect.height - 1, rect.width, 1);
    ctx.fillStyle = theme.playerAccent;
    ctx.fillRect(rect.x, rect.y, rect.width, 3);
    this.drawPhoto(ctx, rect, this.photos[index], person);
    ctx.textAlign = "center";
    ctx.fillStyle = theme.player;
    this.drawFitted(ctx, person.name ?? "", centerX, rect.y + c.nameY, maxW, c.nameFontStart, c.nameFontMin);
    ctx.fillStyle = PALETTE.steelBody;
    ctx.fillRect(centerX - 14, rect.y + c.nameY + 3, 28, 1);
    ctx.fillStyle = theme.guide;
    ctx.font = CONFIG.ui.fonts.small;
    ctx.fillText(TEXT.credits.idLabel, centerX, rect.y + c.idLabelY);
    ctx.fillStyle = theme.playerAccent;
    this.drawFitted(ctx, String(person.id ?? ""), centerX, rect.y + c.idY, maxW, c.idFontStart, c.idFontMin);
  }

  drawButton(ctx, rect, label, active) {
    const theme = CONFIG.theme.warehouse;
    drawRowBox(ctx, rect, { active, idleFill: PALETTE.cardIdle, idleStroke: PALETTE.steelBody });
    ctx.fillStyle = active ? theme.playerAccent : theme.player;
    ctx.textAlign = "center";
    ctx.font = CONFIG.ui.fonts.button;
    ctx.fillText(label, rect.x + rect.width / 2, rect.y + CONFIG.ui.credits.buttonTextY);
  }

  render(ctx) {
    const { width } = CONFIG.display;
    const c = CONFIG.ui.credits;
    fillBackground(ctx);
    drawHeading(ctx, TEXT.credits.title, c.titleY, c.titleRuleY, c.titleRuleHalfW);
    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.theme.warehouse.guide;
    ctx.font = CONFIG.ui.fonts.small;
    ctx.fillText(TEXT.credits.subtitle, width / 2, c.titleRuleY + 11);
    if (this.pageCount > 1) {
      ctx.textAlign = "right";
      ctx.fillStyle = CONFIG.theme.warehouse.guide;
      ctx.font = CONFIG.ui.fonts.hint;
      ctx.fillText(TEXT.credits.page(this.page + 1, this.pageCount), width - c.pageLabelRight, c.pageLabelY);
    }

    const visible = this.visiblePeople();
    visible.forEach((entry, slot) => this.drawCard(ctx, entry, this.cardRect(slot, visible.length)));

    drawHint(ctx, this.pageCount > 1 ? TEXT.credits.hintPaged : TEXT.credits.hint, c.hintBottom);
    this.drawButton(ctx, this.backRect(), TEXT.credits.back, this.hover === "back");
    if (this.pageCount > 1) {
      this.drawButton(ctx, this.arrowRect(-1), TEXT.credits.prev, this.hover === "prev");
      this.drawButton(ctx, this.arrowRect(1), TEXT.credits.next, this.hover === "next");
    }
  }

  exit() {}
}
