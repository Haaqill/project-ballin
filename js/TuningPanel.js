import { CONFIG } from "./settings.js";
import { TEXT } from "./strings.js";
import { TuningModel, formatValue } from "./TuningModel.js";

/**
 * Live tuning panel (toggle with the key bound to `tuning`, F6 by default).
 *
 * It is a plain DOM overlay, so dragging a slider never reaches the game canvas
 * (Input only listens for mouse presses on the canvas). The game keeps running
 * while the panel is open, which is the point: change a value, then play.
 * All state lives in TuningModel; this class only draws and forwards events.
 */
export class TuningPanel {
  constructor({ document: doc = globalThis.document, model = new TuningModel() } = {}) {
    this.document = doc;
    this.model = model;
    this.root = null;
    this.rows = new Map();
    this.derivedBox = null;
    this.warningBox = null;
    this.statusBox = null;
    this.statusTimer = null;
  }

  get visible() {
    return Boolean(this.root) && !this.root.hidden;
  }

  toggle() {
    if (this.visible) this.hide();
    else this.show();
  }

  show() {
    if (!this.root) this.build();
    this.root.hidden = false;
    this.refresh();
  }

  hide() {
    if (this.root) this.root.hidden = true;
  }

  el(tag, className, text) {
    const node = this.document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  build() {
    const root = this.el("aside", "tuning-panel");
    root.setAttribute("aria-label", TEXT.tuning.ariaLabel);
    root.hidden = true;

    const header = this.el("div", "tuning-header");
    header.append(this.el("strong", "", TEXT.tuning.title));
    const close = this.el("button", "tuning-button", TEXT.tuning.close);
    close.type = "button";
    close.title = TEXT.tuning.closeTitle;
    close.addEventListener("click", () => this.hide());
    header.append(close);
    root.append(header);

    for (const group of this.model.schema) {
      const section = this.el("section", "tuning-group");
      section.append(this.el("h3", "", group.group));
      for (const item of group.items) section.append(this.buildRow(item));
      root.append(section);
    }

    this.derivedBox = this.el("div", "tuning-derived");
    this.warningBox = this.el("div", "tuning-warning");
    root.append(this.derivedBox, this.warningBox);

    const actions = this.el("div", "tuning-actions");
    const copy = this.el("button", "tuning-button", TEXT.tuning.copy);
    copy.type = "button";
    copy.addEventListener("click", () => this.copy());
    const reset = this.el("button", "tuning-button", TEXT.tuning.resetAll);
    reset.type = "button";
    reset.addEventListener("click", () => {
      this.model.resetAll();
      this.refresh();
      this.setStatus(TEXT.tuning.resetDone);
    });
    actions.append(copy, reset);
    root.append(actions);

    this.statusBox = this.el("div", "tuning-status");
    root.append(this.statusBox);

    this.document.body.append(root);
    this.root = root;
  }

  buildRow(item) {
    const row = this.el("div", "tuning-row");
    const label = this.el("label", "tuning-label", item.label);
    label.title = item.hint ? `${item.path}: ${item.hint}` : item.path;

    const slider = this.el("input", "tuning-slider");
    slider.type = "range";
    slider.min = String(item.min);
    slider.max = String(item.max);
    slider.step = String(item.step);
    slider.value = String(this.model.get(item.path));
    slider.addEventListener("input", () => {
      this.model.set(item.path, slider.value);
      this.refresh();
    });
    // Give keyboard focus back to the game once the drag ends.
    slider.addEventListener("change", () => slider.blur());

    const value = this.el("span", "tuning-value");
    const undo = this.el("button", "tuning-undo", TEXT.tuning.undo);
    undo.type = "button";
    undo.title = TEXT.tuning.undoTitle;
    undo.addEventListener("click", () => {
      this.model.reset(item.path);
      this.refresh();
      undo.blur();
    });

    row.append(label, slider, value, undo);
    this.rows.set(item.path, { item, row, slider, value });
    return row;
  }

  refresh() {
    if (!this.root) return;
    for (const { item, row, slider, value } of this.rows.values()) {
      const current = this.model.get(item.path);
      if (slider.value !== String(current)) slider.value = String(current);
      value.textContent = `${formatValue(current, item)}${item.unit ? ` ${item.unit}` : ""}`;
      row.classList.toggle("changed", this.model.isChanged(item.path));
    }
    this.derivedBox.textContent = "";
    for (const info of this.model.derived()) {
      this.derivedBox.append(this.el("div", "", `${info.label}: ${info.value}`));
    }
    this.warningBox.textContent = "";
    for (const text of this.model.warnings()) {
      this.warningBox.append(this.el("div", "", TEXT.tuning.warning(text)));
    }
  }

  setStatus(text) {
    if (!this.statusBox) return;
    this.statusBox.textContent = text;
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => {
      this.statusBox.textContent = "";
    }, CONFIG.tuning.statusMs);
  }

  async copy() {
    const text = this.model.toSnippet();
    try {
      await globalThis.navigator.clipboard.writeText(text);
      this.setStatus(TEXT.tuning.copied);
      return;
    } catch {
      // Clipboard API needs a secure context (localhost counts); fall back below.
    }
    try {
      const area = this.el("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      this.document.body.append(area);
      area.select();
      const ok = this.document.execCommand("copy");
      area.remove();
      if (ok) {
        this.setStatus(TEXT.tuning.copied);
        return;
      }
    } catch {
      // fall through to the console
    }
    console.log(text);
    this.setStatus(TEXT.tuning.copyFailed);
  }
}
