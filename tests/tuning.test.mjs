import test from "node:test";
import assert from "node:assert/strict";

import { CONFIG } from "../js/settings.js";
import { computeLaunchVelocity, stepBiped } from "../js/step.js";
import {
  TUNING_SCHEMA,
  TuningModel,
  getByPath,
  snapToItem,
} from "../js/TuningModel.js";
import { TuningPanel } from "../js/TuningPanel.js";

const allItems = TUNING_SCHEMA.flatMap((group) => group.items);

function freshModel() {
  // Isolated copy so most tests never touch the shared CONFIG.
  return new TuningModel(structuredClone(CONFIG));
}

// Minimal DOM stand-in: just enough surface for TuningPanel.
class FakeNode {
  constructor(tag) {
    this.tag = tag;
    this.className = "";
    this.textContent = "";
    this.children = [];
    this.handlers = {};
    this.attributes = {};
    this.style = {};
    this.hidden = false;
    this.value = "";
    const classes = new Set();
    this.classList = {
      toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
      contains: (name) => classes.has(name),
    };
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
  setAttribute(name, value) {
    this.attributes[name] = value;
  }
  addEventListener(type, fn) {
    this.handlers[type] = fn;
  }
  fire(type) {
    return this.handlers[type]?.();
  }
  blur() {
    this.blurred = true;
  }
  select() {}
  remove() {}
  find(predicate, found = []) {
    if (predicate(this)) found.push(this);
    for (const child of this.children) child.find(predicate, found);
    return found;
  }
}

function fakeDocument({ copyWorks = true } = {}) {
  const body = new FakeNode("body");
  return {
    body,
    createElement: (tag) => new FakeNode(tag),
    execCommand: () => copyWorks,
  };
}

test("every tunable path exists, is numeric, unique, and its default fits its slider", () => {
  const seen = new Set();
  for (const item of allItems) {
    assert.ok(!seen.has(item.path), `duplicate path ${item.path}`);
    seen.add(item.path);
    const value = getByPath(CONFIG, item.path);
    assert.ok(Number.isFinite(value), `${item.path} must be a number in CONFIG`);
    assert.ok(item.min < item.max && item.step > 0, `${item.path} has a bad range`);
    assert.ok(value >= item.min && value <= item.max, `${item.path} default ${value} is outside its slider`);
  }
});

test("tunable CONFIG sections are writable while the others stay frozen", () => {
  assert.equal(Object.isFrozen(CONFIG.physics), false);
  assert.equal(Object.isFrozen(CONFIG.biped), false);
  assert.equal(Object.isFrozen(CONFIG.orb), false);
  assert.equal(Object.isFrozen(CONFIG.enemy), true);
  assert.equal(Object.isFrozen(CONFIG), true);
});

test("snapToItem clamps and removes float noise", () => {
  const coyote = allItems.find((i) => i.path === "biped.coyoteTime");
  assert.equal(snapToItem(0.137, coyote), 0.14);
  assert.equal(snapToItem(99, coyote), coyote.max);
  assert.equal(snapToItem(-5, coyote), coyote.min);
  const jump = allItems.find((i) => i.path === "biped.jumpSpeed");
  assert.equal(snapToItem(-263, jump), -265);
});

test("set stores a snapped value, rejects unknown paths and non-numbers", () => {
  const model = freshModel();
  assert.equal(model.set("orb.restitution", "0.72"), 0.7);
  assert.equal(model.get("orb.restitution"), 0.7);
  assert.equal(model.set("orb.doesNotExist", 1), undefined);
  assert.equal(model.set("orb.restitution", "abc"), undefined);
  assert.equal(model.set("display.width", 100), undefined);
  assert.equal(model.get("orb.restitution"), 0.7);
});

test("reset and resetAll restore captured defaults", () => {
  const model = freshModel();
  const defaultSpeed = model.get("biped.runSpeed");
  model.set("biped.runSpeed", 200);
  model.set("orb.maxLaunchSpeed", 800);
  assert.deepEqual(model.changedPaths().sort(), ["biped.runSpeed", "orb.maxLaunchSpeed"]);
  model.reset("biped.runSpeed");
  assert.equal(model.get("biped.runSpeed"), defaultSpeed);
  assert.equal(model.isChanged("biped.runSpeed"), false);
  model.resetAll();
  assert.deepEqual(model.changedPaths(), []);
});

test("changed values reach the real simulation without a reload", () => {
  const model = new TuningModel(CONFIG);
  const drag = { x: 0, y: CONFIG.orb.maxPullDistance };
  const baseline = computeLaunchVelocity(drag, CONFIG);
  const ground = { getTile: (tx, ty) => (ty >= 5 ? "solid" : "empty") };
  const jumpFrom = () =>
    stepBiped(
      { x: 20, y: 60, width: 12, height: 20, vx: 0, vy: 0, ground: true, coyote: 0, jumpBuffer: 0 },
      { left: false, right: false, jumpPressed: true, jumpReleased: false },
      1 / 120,
      ground,
    );
  const baselineJump = jumpFrom();
  try {
    model.set("orb.maxLaunchSpeed", 600);
    model.set("biped.jumpSpeed", -320);
    assert.ok(Math.abs(computeLaunchVelocity(drag, CONFIG).vy) > Math.abs(baseline.vy));
    assert.ok(jumpFrom().vy < baselineJump.vy, "a stronger jump speed must produce a faster upward velocity");
  } finally {
    model.resetAll();
  }
  assert.equal(CONFIG.orb.maxLaunchSpeed, 450);
  assert.equal(CONFIG.biped.jumpSpeed, -260);
});

test("derived jump numbers match the physics at default values", () => {
  const [height, distance] = freshModel().derived();
  assert.match(height.value, /^56 px \(3\.5 tile\)$/);
  assert.match(distance.value, /^95 px \(6\.0 tile\)$/);
});

test("derived numbers follow gravity changes", () => {
  const model = freshModel();
  model.set("physics.gravity", 400);
  assert.match(model.derived()[0].value, /^85 px/);
});

test("warnings flag settings that make enemies unbeatable", () => {
  const model = freshModel();
  assert.deepEqual(model.warnings(), []);
  model.set("orb.attackSpeedThreshold", 600);
  model.set("orb.maxLaunchSpeed", 400);
  assert.equal(model.warnings().length >= 1, true);
  assert.match(model.warnings()[0], /tidak bisa mengalahkan musuh/);
});

test("toSnippet lists every section and marks only changed values", () => {
  const model = freshModel();
  model.set("biped.runSpeed", 120);
  const text = model.toSnippet();
  assert.match(text, /biped: \{/);
  assert.match(text, /physics: \{/);
  assert.match(text, /orb: \{/);
  assert.match(text, /runSpeed: 120, \/\/ default 110/);
  assert.equal((text.match(/\/\/ default/g) ?? []).length, 1);
});

test("panel builds one slider per tunable value and starts hidden", () => {
  const doc = fakeDocument();
  const panel = new TuningPanel({ document: doc, model: freshModel() });
  assert.equal(panel.visible, false);
  panel.show();
  assert.equal(panel.visible, true);
  assert.equal(doc.body.children.length, 1);
  const sliders = panel.root.find((n) => n.tag === "input");
  assert.equal(sliders.length, allItems.length);
  panel.toggle();
  assert.equal(panel.visible, false);
  panel.toggle();
  assert.equal(panel.visible, true);
  assert.equal(doc.body.children.length, 1, "the DOM must be built only once");
});

test("moving a slider updates the model, the label, and the changed highlight", () => {
  const model = freshModel();
  const panel = new TuningPanel({ document: fakeDocument(), model });
  panel.show();
  const row = panel.rows.get("biped.runSpeed");
  row.slider.value = "150";
  row.slider.fire("input");
  assert.equal(model.get("biped.runSpeed"), 150);
  assert.match(row.value.textContent, /^150 px\/s$/);
  assert.equal(row.row.classList.contains("changed"), true);
  row.slider.fire("change");
  assert.equal(row.slider.blurred, true, "focus must return to the game");
});

test("panel shows derived info and warnings", () => {
  const model = freshModel();
  const panel = new TuningPanel({ document: fakeDocument(), model });
  panel.show();
  assert.equal(panel.derivedBox.children.length, 2);
  assert.equal(panel.warningBox.children.length, 0);
  const row = panel.rows.get("orb.attackSpeedThreshold");
  row.slider.value = "600";
  row.slider.fire("input");
  assert.equal(panel.warningBox.children.length >= 1, true);
});

test("reset-all button restores defaults and the undo button restores one row", () => {
  const model = freshModel();
  const panel = new TuningPanel({ document: fakeDocument(), model });
  panel.show();
  panel.rows.get("orb.restitution").slider.value = "0.3";
  panel.rows.get("orb.restitution").slider.fire("input");
  panel.rows.get("biped.runSpeed").slider.value = "200";
  panel.rows.get("biped.runSpeed").slider.fire("input");
  const undo = panel.rows.get("orb.restitution").row.children[3];
  undo.fire("click");
  assert.equal(model.isChanged("orb.restitution"), false);
  assert.equal(model.isChanged("biped.runSpeed"), true);
  const resetAll = panel.root.find((n) => n.tag === "button" && n.textContent === "Reset semua")[0];
  resetAll.fire("click");
  assert.deepEqual(model.changedPaths(), []);
});

test("copy falls back to execCommand when the Clipboard API is unavailable", async () => {
  const panel = new TuningPanel({ document: fakeDocument({ copyWorks: true }), model: freshModel() });
  panel.show();
  await panel.copy();
  assert.match(panel.statusBox.textContent, /disalin ke clipboard/);
});

test("copy reports failure instead of throwing when every method fails", async () => {
  const logged = [];
  const original = console.log;
  console.log = (text) => logged.push(text);
  try {
    const panel = new TuningPanel({ document: fakeDocument({ copyWorks: false }), model: freshModel() });
    panel.show();
    await panel.copy();
    assert.match(panel.statusBox.textContent, /Gagal menyalin/);
    assert.match(logged[0], /UNIT-B tuning values/);
  } finally {
    console.log = original;
  }
});
