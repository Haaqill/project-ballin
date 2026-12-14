import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { TEXT } from "./strings.js";
import { openScene } from "./scenes.js";
import { fillBackground, drawHeading, drawHint, cue } from "./ui.js";
import { formatTime, shareText } from "./RunStats.js";

const RANK_COLORS = Object.freeze({ S: PALETTE.gold, A: PALETTE.green, B: PALETTE.cyan, C: PALETTE.guide });

// TLDR Results screen after a level (time, deaths, chips, combo, rank) with staggered reveal.
// SPACE/click: next level (or menu after the last), R: retry, E: copy a share line.
// Without `stats` (old callers) it shows the plain chip count.
export class GameOverScene {
  constructor(game, {
    won = false,
    chips = 0,
    totalChips = CONFIG.hud.totalCollectibles,
    stats = null,
    rank = null,
    previous = null,
    levelIndex = 0,
    levelName = "",
    nextIndex = null,
  } = {}) {
    this.game = game;
    this.sceneId = won ? "win" : "lose";
    this.won = won;
    this.chips = chips;
    this.totalChips = totalChips;
    this.stats = stats;
    this.rank = rank;
    this.previous = previous;
    this.levelIndex = levelIndex;
    this.levelName = levelName;
    this.nextIndex = nextIndex;
    this.age = 0;
    this.message = "";
    this.messageTimer = 0;
    this.leaving = false;
    this.newBestTime = Boolean(stats && previous?.time && stats.time < previous.time);
    this.newBestRank = Boolean(rank && previous?.rank && rankUp(previous.rank, rank));
  }

  enter() {
    this.game.time.setTimeScale(CONFIG.time.defaultTimeScale);
  }

  update(dt = 0) {
    const r = CONFIG.ui.results;
    this.age += dt;
    this.messageTimer = Math.max(0, this.messageTimer - dt);
    if (this.leaving || this.age < r.lockTime) return;
    const input = this.game.input;
    // When the on-screen card is up its buttons send keys; a click on one must not also count as a canvas click.
    const click = !this.domCard && input.mouse.pressed;
    if (!this.won) {
      const retry = input.wasPressed("reload") || input.wasPressed("jump") || input.wasPressed("confirm") || click;
      if (!retry && !input.wasPressed("back")) return;
      this.leaving = true;
      cue(this.game, retry ? "start" : "back");
      if (retry) openScene(this.game, "play", this.levelIndex);
      else openScene(this.game, "menu");
      return;
    }
    if (this.stats && input.wasPressed("interact")) {
      this.copyShare();
      return;
    }
    if (this.stats && input.wasPressed("reload")) {
      this.leaving = true;
      cue(this.game, "start");
      openScene(this.game, "play", this.levelIndex);
      return;
    }
    if (input.wasPressed("back")) {
      this.leaving = true;
      cue(this.game, "back");
      openScene(this.game, "menu");
      return;
    }
    if (input.wasPressed("jump") || input.wasPressed("confirm") || click) {
      this.leaving = true;
      cue(this.game, "confirm");
      if (this.nextIndex !== null && this.nextIndex !== undefined) openScene(this.game, "play", this.nextIndex);
      else openScene(this.game, "menu");
    }
  }

  copyShare() {
    const text = shareText({
      levelIndex: this.levelIndex,
      levelName: this.levelName,
      rank: this.rank,
      time: this.stats.time,
      deaths: this.stats.deaths,
      chips: this.chips,
      totalChips: this.totalChips,
    });
    const done = (ok) => {
      this.message = ok ? TEXT.results.copied : TEXT.results.copyFailed;
      this.messageTimer = CONFIG.ui.results.copiedTime;
    };
    try {
      const write = globalThis.navigator?.clipboard?.writeText?.(text);
      if (write?.then) write.then(() => done(true), () => done(false));
      else done(false);
    } catch {
      done(false);
    }
  }

  render(ctx) {
    // The result card is drawn by the DOM (overlay.js).
    fillBackground(ctx, true);
    if (this.domCard) return;
    if (!this.stats) {
      this.renderPlain(ctx);
      return;
    }
    const { width, height } = CONFIG.display;
    const theme = CONFIG.theme.warehouse;
    const r = CONFIG.ui.results;
    fillBackground(ctx, true);
    drawHeading(ctx, TEXT.results.title, r.titleY, r.titleRuleY, r.titleRuleHalfW);
    ctx.textAlign = "center";
    ctx.font = CONFIG.ui.fonts.small;
    ctx.fillStyle = theme.guide;
    const sub = this.nextIndex === null || this.nextIndex === undefined ? TEXT.results.finalSubtitle : "";
    const label = `${this.levelIndex + 1}. ${this.levelName}`;
    ctx.fillText(sub ? `${label}  -  ${sub}` : label, width / 2, r.subtitleY);

    const rows = this.rows();
    rows.forEach((row, i) => {
      if (this.age < i * r.rowDelay) return;
      const y = r.firstRowY + i * r.rowGap;
      const fade = Math.min(1, (this.age - i * r.rowDelay) / 0.2);
      ctx.globalAlpha = fade;
      ctx.textAlign = "left";
      ctx.font = CONFIG.ui.fonts.body;
      ctx.fillStyle = theme.guide;
      ctx.fillText(row.label, r.rowsX, y);
      ctx.textAlign = "right";
      ctx.fillStyle = row.color ?? theme.player;
      ctx.fillText(row.value, r.rowsRight, y);
      if (row.note) {
        ctx.font = CONFIG.ui.fonts.small;
        ctx.fillStyle = row.noteColor ?? theme.guide;
        ctx.fillText(row.note, r.rowsRight, y + r.bestNoteDrop);
      }
      ctx.globalAlpha = 1;
    });

    this.renderRank(ctx, rows.length * r.rowDelay + 0.2);

    ctx.globalAlpha = 1;
    drawHint(ctx, this.messageTimer > 0 ? this.message : this.nextIndex !== null && this.nextIndex !== undefined ? TEXT.results.hintNext : TEXT.results.hintEnd, r.hintBottom);
    drawHint(ctx, TEXT.results.hintExtra, r.hint2Bottom);
  }

  rows() {
    const s = this.stats;
    const sc = s.scoring;
    const out = [];
    out.push({
      label: TEXT.results.time,
      value: formatTime(s.time),
      note: this.newBestTime ? TEXT.results.newBest : this.previous?.time ? TEXT.results.best(formatTime(this.previous.time)) : "",
      noteColor: this.newBestTime ? PALETTE.gold : null,
    });
    out.push({ label: TEXT.results.deaths, value: String(s.deaths), color: s.deaths === 0 ? PALETTE.green : null });
    out.push({
      label: TEXT.results.chips,
      value: `${this.chips}/${this.totalChips}`,
      color: this.chips >= this.totalChips ? PALETTE.gold : null,
    });
    out.push({ label: TEXT.results.combo, value: `x${s.combo}` });
    out.push({ label: TEXT.results.kills, value: String(s.kills) });
    if (sc) {
      out.push({ label: "Chips score", value: `+${sc.chipScore}` });
      out.push({ label: `Stunt bonus${sc.bestChain > 1 ? ` (best chain x${Math.min(CONFIG.run.maxMultiplier, sc.bestChain)})` : ""}`, value: `+${sc.stuntScore}`, color: PALETTE.orange });
      for (const bonus of sc.bonuses) out.push({ label: bonus.label, value: `+${bonus.value}`, color: PALETTE.green });
      if (sc.deathPenalty) out.push({ label: "Death penalty", value: `-${sc.deathPenalty}`, color: PALETTE.warn });
      const best = this.previous?.score;
      out.push({ label: "TOTAL SCORE", value: String(s.score), color: PALETTE.gold, note: best !== undefined && s.score > best ? "NEW BEST!" : best !== undefined ? `best ${best}` : "" });
    }
    return out;
  }

  // TLDR Big rank letter pops in after the rows; S rank gets twinkling sparkles.
  renderRank(ctx, startAt) {
    if (!this.rank || this.age < startAt) return;
    const r = CONFIG.ui.results;
    const t = Math.min(1, (this.age - startAt) / r.rankPopTime);
    const scale = t < 1 ? 0.4 + 0.9 * t : 1.3 - 0.3 * Math.min(1, (this.age - startAt - r.rankPopTime) / 0.15);
    const color = RANK_COLORS[this.rank] ?? PALETTE.guide;
    ctx.save();
    ctx.translate(r.rankX, r.rankY);
    ctx.scale(scale, scale);
    ctx.font = r.rankFont;
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.toastShadow;
    ctx.fillText(this.rank, 2, 2);
    ctx.fillStyle = color;
    ctx.fillText(this.rank, 0, 0);
    ctx.restore();
    if (this.newBestRank) {
      ctx.textAlign = "center";
      ctx.font = CONFIG.ui.fonts.small;
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(TEXT.results.newRank, r.rankX, r.rankY + 16);
    }
    if (this.rank === "S") {
      const clock = this.age - startAt;
      for (let i = 0; i < r.sparkles; i += 1) {
        const phase = Math.sin(clock * 3 + i * 1.7);
        if (phase < 0.2) continue;
        const angle = i * 2.4 + clock * 0.3;
        const dist = 38 + (i % 4) * 9;
        ctx.globalAlpha = phase;
        ctx.fillStyle = i % 2 ? PALETTE.goldLight : PALETTE.gold;
        ctx.fillRect(Math.round(r.rankX + Math.cos(angle) * dist), Math.round(r.rankY - 22 + Math.sin(angle) * dist * 0.7), 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  // TLDR Old layout, used when no stats are passed.
  renderPlain(ctx) {
    const { width, height } = CONFIG.display;
    const theme = CONFIG.theme.warehouse;
    const g = CONFIG.ui.gameOver;
    fillBackground(ctx, true);
    ctx.textAlign = "center";
    ctx.fillStyle = this.won ? PALETTE.green : PALETTE.warn;
    ctx.font = CONFIG.ui.fonts.heading;
    ctx.fillText(this.won ? TEXT.gameOver.won : TEXT.gameOver.lost, width / 2, height / 2 - g.titleLift);
    ctx.fillStyle = theme.player;
    ctx.font = CONFIG.ui.fonts.body;
    ctx.fillText(TEXT.gameOver.chips(this.chips, this.totalChips), width / 2, height / 2 + g.chipsDrop);
    ctx.fillStyle = theme.guide;
    ctx.font = CONFIG.ui.fonts.hint;
    ctx.fillText(this.won ? TEXT.gameOver.hint : TEXT.gameOver.failHint, width / 2, height / 2 + g.hintDrop);
  }

  exit() {}
}

const ORDER = ["C", "B", "A", "S"];
function rankUp(previous, current) {
  return ORDER.indexOf(current) > ORDER.indexOf(previous);
}
