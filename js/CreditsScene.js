import { CREDITS } from "./credits.js";

const CARD_WIDTH = 130;
const CARD_GAP = 20;
const CARD_TOP = 54;
const CARD_HEIGHT = 168;
const PHOTO_W = 84;
const PHOTO_H = 108;
const BUTTON_Y = 234;
const BUTTON_H = 18;

/**
 * Largest source rectangle with the destination's aspect ratio, centred in the image
 * (CSS "object-fit: cover"): the photo is cropped to fit, never stretched.
 */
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

/** Largest font size (px) from `start` down to `min` at which `text` fits `maxWidth`. */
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

/** Credits: name, photo and NIM for each person, paged when there are many. */
export class CreditsScene {
  constructor(game, people = CREDITS) {
    this.game = game;
    this.people = people;
    this.page = 0;
    this.photos = [];
    this.lastMouse = { x: -1, y: -1 };
    this.hover = null;
  }

  get perPage() {
    return Math.max(1, this.game.config.credits.perPage);
  }

  get pageCount() {
    return Math.max(1, Math.ceil(this.people.length / this.perPage));
  }

  enter() {
    this.game.input.setBindings(this.game.config.input.keys);
    this.photos = this.people.map((person) => loadPhoto(person.photo));
  }

  backRect() {
    const { width } = this.game.config.display;
    return { x: (width - 90) / 2, y: BUTTON_Y, width: 90, height: BUTTON_H };
  }

  arrowRect(side) {
    const back = this.backRect();
    const x = side < 0 ? back.x - 36 : back.x + back.width + 10;
    return { x, y: BUTTON_Y, width: 26, height: BUTTON_H };
  }

  hit(rect, x, y) {
    return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
  }

  changePage(step) {
    if (this.pageCount <= 1) return;
    this.page = (this.page + step + this.pageCount) % this.pageCount;
  }

  update() {
    const input = this.game.input;
    const mouse = input.mouse;
    if (mouse.x !== this.lastMouse.x || mouse.y !== this.lastMouse.y) {
      this.lastMouse = { x: mouse.x, y: mouse.y };
      this.hover = null;
      if (this.hit(this.backRect(), mouse.x, mouse.y)) this.hover = "back";
      else if (this.pageCount > 1 && this.hit(this.arrowRect(-1), mouse.x, mouse.y)) this.hover = "prev";
      else if (this.pageCount > 1 && this.hit(this.arrowRect(1), mouse.x, mouse.y)) this.hover = "next";
    }

    if (input.wasPressed("left")) this.changePage(-1);
    if (input.wasPressed("right")) this.changePage(1);

    let goBack = input.wasPressed("back") || input.wasPressed("confirm");
    if (mouse.pressed) {
      if (this.hit(this.backRect(), mouse.x, mouse.y)) goBack = true;
      else if (this.pageCount > 1 && this.hit(this.arrowRect(-1), mouse.x, mouse.y)) this.changePage(-1);
      else if (this.pageCount > 1 && this.hit(this.arrowRect(1), mouse.x, mouse.y)) this.changePage(1);
    }
    if (goBack) {
      import("./MenuScene.js").then(({ MenuScene }) => {
        this.game.setScene(new MenuScene(this.game));
      });
    }
  }

  visiblePeople() {
    const start = this.page * this.perPage;
    return this.people.slice(start, start + this.perPage).map((person, offset) => ({ person, index: start + offset }));
  }

  cardRect(slot, count) {
    const { width } = this.game.config.display;
    const total = count * CARD_WIDTH + (count - 1) * CARD_GAP;
    return { x: Math.round((width - total) / 2) + slot * (CARD_WIDTH + CARD_GAP), y: CARD_TOP, width: CARD_WIDTH, height: CARD_HEIGHT };
  }

  drawFitted(ctx, text, x, y, maxWidth, startSize, minSize, weight = "bold") {
    const measure = (t, size) => {
      ctx.font = `${weight} ${size}px monospace`;
      return ctx.measureText(t).width;
    };
    const size = fitFontSize(measure, text, maxWidth, startSize, minSize);
    ctx.font = `${weight} ${size}px monospace`;
    ctx.fillText(text, x, y);
  }

  drawPhoto(ctx, theme, rect, entry, person) {
    const px = rect.x + (rect.width - PHOTO_W) / 2;
    const py = rect.y + 10;
    ctx.fillStyle = "#11171c";
    ctx.fillRect(px, py, PHOTO_W, PHOTO_H);
    if (entry?.ready && entry.image.naturalWidth > 0) {
      const { sx, sy, sw, sh } = coverRect(entry.image.naturalWidth, entry.image.naturalHeight, PHOTO_W, PHOTO_H);
      ctx.drawImage(entry.image, sx, sy, sw, sh, px, py, PHOTO_W, PHOTO_H);
    } else {
      // Silhouette placeholder: shown while loading, when `photo` is null, or if the file is missing.
      ctx.fillStyle = "#3a4650";
      ctx.beginPath();
      ctx.arc(px + PHOTO_W / 2, py + 40, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + PHOTO_W / 2, py + PHOTO_H + 6, 34, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = theme.guide;
      ctx.textAlign = "center";
      ctx.font = "bold 14px monospace";
      const initials = (person.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
      ctx.fillText(initials, px + PHOTO_W / 2, py + PHOTO_H - 10);
    }
    ctx.strokeStyle = theme.playerAccent;
    ctx.strokeRect(px - 0.5, py - 0.5, PHOTO_W + 1, PHOTO_H + 1);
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
    ctx.fillText("CREDITS", width / 2, 34);
    ctx.fillStyle = theme.playerAccent;
    ctx.fillRect(width / 2 - 40, 40, 80, 2);
    if (this.pageCount > 1) {
      ctx.textAlign = "right";
      ctx.fillStyle = theme.guide;
      ctx.font = "10px monospace";
      ctx.fillText(`${this.page + 1}/${this.pageCount}`, width - 14, 30);
      ctx.textAlign = "center";
    }

    const visible = this.visiblePeople();
    visible.forEach(({ person, index }, slot) => {
      const rect = this.cardRect(slot, visible.length);
      const centerX = rect.x + rect.width / 2;
      ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      this.drawPhoto(ctx, theme, rect, this.photos[index], person);

      ctx.textAlign = "center";
      ctx.fillStyle = theme.player;
      this.drawFitted(ctx, person.name ?? "", centerX, rect.y + 136, rect.width - 12, 12, 8);
      ctx.fillStyle = theme.guide;
      ctx.font = "9px monospace";
      ctx.fillText("NIM", centerX, rect.y + 150);
      ctx.fillStyle = theme.playerAccent;
      this.drawFitted(ctx, String(person.id ?? ""), centerX, rect.y + 162, rect.width - 12, 11, 8);
    });

    const back = this.backRect();
    const drawButton = (rect, label, active) => {
      ctx.fillStyle = active ? "rgba(255, 157, 66, 0.18)" : "rgba(255, 255, 255, 0.05)";
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      ctx.strokeStyle = active ? theme.playerAccent : "#4b565e";
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
      ctx.fillStyle = active ? theme.playerAccent : theme.player;
      ctx.textAlign = "center";
      ctx.font = "bold 11px monospace";
      ctx.fillText(label, rect.x + rect.width / 2, rect.y + 13);
    };
    drawButton(back, "BACK", this.hover === "back");
    if (this.pageCount > 1) {
      drawButton(this.arrowRect(-1), "<", this.hover === "prev");
      drawButton(this.arrowRect(1), ">", this.hover === "next");
    }

    ctx.textAlign = "center";
    ctx.fillStyle = theme.guide;
    ctx.font = "9px monospace";
    ctx.fillText(this.pageCount > 1 ? "A/D or arrows: page   Esc / Enter / click: back" : "Esc / Enter / click: back", width / 2, height - 6);
  }

  exit() {}
}
