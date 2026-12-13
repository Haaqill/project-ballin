import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { CONFIG } from "../js/settings.js";
import { CREDITS } from "../js/credits.js";
import { CreditsScene, coverRect, fitFontSize } from "../js/CreditsScene.js";
import { MenuScene } from "../js/MenuScene.js";
import { SaveData } from "../js/SaveData.js";
import { Input } from "../js/Input.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 30));
const noop = () => {};

function fakeCtx(calls = []) {
  return new Proxy({}, {
    get: (_t, prop) => {
      if (prop === "createLinearGradient") return () => ({ addColorStop: noop });
      if (prop === "measureText") return (text) => ({ width: String(text).length * 6 });
      return (...args) => calls.push([String(prop), ...args]);
    },
    set: () => true,
  });
}

async function setup({ people = CREDITS, mouse = null } = {}) {
  const canvas = { width: 480, height: 270, addEventListener: noop, removeEventListener: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 270 }) };
  const input = new Input({ addEventListener: noop, removeEventListener: noop }, canvas);
  input.setBindings(CONFIG.input.keys);
  const state = { scene: null };
  const game = { config: CONFIG, input, save: new SaveData({ getItem: () => null, setItem: noop }, 3), audio: null, time: { setTimeScale: noop }, setScene: (s) => { state.scene = s; } };
  const scene = new CreditsScene(game, people);
  scene.enter();
  return { scene, game, input, state };
}
const key = (input, code, scene) => {
  input.onKeyDown({ code, preventDefault: noop });
  scene.update(1 / 60);
  input.endFrame();
  input.onKeyUp({ code, preventDefault: noop });
};
const person = (n) => ({ name: `Person ${n}`, id: `00${n}`, photo: null });

test("credits data: at least two people, each with a name, an NRP string and an existing photo file", () => {
  assert.ok(CREDITS.length >= 2);
  for (const entry of CREDITS) {
    assert.equal(typeof entry.name, "string");
    assert.ok(entry.name.length > 0);
    assert.equal(typeof entry.id, "string", "NRP is text so leading zeros survive");
    if (entry.photo !== null) {
      assert.ok(fs.existsSync(new URL(`../${entry.photo}`, import.meta.url)), `photo exists: ${entry.photo}`);
    }
  }
});

test("coverRect crops to the target aspect ratio instead of stretching", () => {
  // Wide image into a portrait frame: crop the sides, keep full height, centred.
  const wide = coverRect(400, 200, 84, 108);
  assert.equal(wide.sh, 200);
  assert.ok(Math.abs(wide.sw / wide.sh - 84 / 108) < 1e-9);
  assert.ok(Math.abs(wide.sx - (400 - wide.sw) / 2) < 1e-9);
  // Tall image: crop top and bottom, keep full width.
  const tall = coverRect(200, 600, 84, 108);
  assert.equal(tall.sw, 200);
  assert.ok(Math.abs(tall.sw / tall.sh - 84 / 108) < 1e-9);
  assert.ok(Math.abs(tall.sy - (600 - tall.sh) / 2) < 1e-9);
  // Same aspect ratio: the whole image.
  assert.deepEqual(coverRect(168, 216, 84, 108), { sx: 0, sy: 0, sw: 168, sh: 216 });
});

test("fitFontSize shrinks long text to fit and stops at the minimum", () => {
  const measure = (text, size) => text.length * size * 0.6;
  assert.equal(fitFontSize(measure, "SHORT", 118, 12, 8), 12);
  const size = fitFontSize(measure, "A VERY LONG FULL NAME HERE", 118, 12, 8);
  assert.ok(size < 12 && size >= 8);
  assert.equal(fitFontSize(measure, "X".repeat(200), 118, 12, 8), 8);
});

test("credits render for two people and draw each name and NRP", async () => {
  const { scene } = await setup();
  const calls = [];
  scene.render(fakeCtx(calls));
  const texts = calls.filter((c) => c[0] === "fillText").map((c) => c[1]);
  for (const entry of CREDITS) {
    assert.ok(texts.includes(entry.name), `draws name ${entry.name}`);
    assert.ok(texts.includes(entry.id), `draws NRP ${entry.id}`);
  }
  assert.ok(texts.includes("CREDITS"));
  assert.ok(texts.includes("BACK"));
  assert.equal(scene.pageCount, 1);
  assert.ok(!texts.includes(">"), "no page arrows for a single page");
});

test("a loaded photo is drawn cropped; a missing one falls back to a silhouette without errors", async () => {
  const photo = { naturalWidth: 400, naturalHeight: 200 };
  const people = [{ name: "With Photo", id: "1", photo: "x.png" }, { name: "No Photo", id: "2", photo: null }];
  const { scene } = await setup({ people });
  scene.photos[0] = { image: photo, ready: true };
  const calls = [];
  assert.doesNotThrow(() => scene.render(fakeCtx(calls)));
  const draws = calls.filter((c) => c[0] === "drawImage");
  assert.equal(draws.length, 1, "only the person with a loaded photo gets drawImage");
  assert.equal(draws[0].length, 10, "uses the cropped 9-argument form");
  assert.ok(calls.some((c) => c[0] === "arc"), "silhouette drawn for the other person");
});

test("photos are requested from the configured paths when the browser has Image", async () => {
  const requested = [];
  globalThis.Image = class {
    set src(value) { requested.push(value); }
  };
  try {
    await setup();
  } finally {
    delete globalThis.Image;
  }
  assert.deepEqual(requested, CREDITS.filter((c) => c.photo).map((c) => c.photo));
});

test("more people than fit on a page are split across pages and navigable", async () => {
  const people = [1, 2, 3, 4, 5].map(person);
  const { scene } = await setup({ people });
  assert.equal(scene.pageCount, 2);
  assert.deepEqual(scene.visiblePeople().map((v) => v.person.name), ["Person 1", "Person 2", "Person 3"]);
  key(scene.game.input, "ArrowRight", scene);
  assert.equal(scene.page, 1);
  assert.deepEqual(scene.visiblePeople().map((v) => v.person.name), ["Person 4", "Person 5"]);
  key(scene.game.input, "ArrowRight", scene);
  assert.equal(scene.page, 0, "wraps around");
  key(scene.game.input, "ArrowLeft", scene);
  assert.equal(scene.page, 1);
  const calls = [];
  scene.render(fakeCtx(calls));
  const texts = calls.filter((c) => c[0] === "fillText").map((c) => c[1]);
  assert.ok(texts.includes("2/2") && texts.includes("<") && texts.includes(">"));
});

test("a single person is centred and arrows do nothing with one page", async () => {
  const { scene } = await setup({ people: [person(1)] });
  const rect = scene.cardRect(0, 1);
  assert.equal(rect.x + rect.width / 2, 240, "centred in the 480 px screen");
  key(scene.game.input, "ArrowRight", scene);
  assert.equal(scene.page, 0);
});

test("card layout stays inside the screen for the maximum people per page", async () => {
  const { scene } = await setup({ people: [1, 2, 3].map(person) });
  for (let slot = 0; slot < 3; slot += 1) {
    const r = scene.cardRect(slot, 3);
    assert.ok(r.x >= 0 && r.x + r.width <= 480, `card ${slot} inside the screen`);
  }
  const a = scene.cardRect(0, 3);
  const b = scene.cardRect(1, 3);
  assert.ok(b.x >= a.x + a.width, "cards do not overlap");
});

test("Esc, Enter and clicking BACK return to the main menu", async () => {
  for (const how of ["Escape", "Enter", "click"]) {
    const { scene, game, input, state } = await setup();
    if (how === "click") {
      const r = scene.backRect();
      input.onMouseMove({ clientX: r.x + 5, clientY: r.y + 5 });
      input.onMouseDown({ button: 0, clientX: r.x + 5, clientY: r.y + 5, preventDefault: noop });
      scene.update(1 / 60);
    } else {
      key(input, how, scene);
    }
    await tick();
    assert.equal(state.scene?.constructor.name, "MenuScene", `${how} goes back`);
    assert.equal(game.input, input);
  }
});

test("clicking the page arrows changes the page", async () => {
  const { scene, input } = await setup({ people: [1, 2, 3, 4].map(person) });
  const next = scene.arrowRect(1);
  input.onMouseMove({ clientX: next.x + 5, clientY: next.y + 5 });
  input.onMouseDown({ button: 0, clientX: next.x + 5, clientY: next.y + 5, preventDefault: noop });
  scene.update(1 / 60);
  assert.equal(scene.page, 1);
});

test("main menu has a CREDITS button that opens the credits screen", async () => {
  const { game, input, state } = await setup();
  const menu = new MenuScene(game);
  menu.enter();
  const index = menu.items.findIndex((i) => i.id === "credits");
  assert.ok(index >= 0, "CREDITS item exists");
  assert.equal(menu.items[index].label, "CREDITS");
  const rect = menu.itemRect(index);
  assert.ok(rect.y + rect.height < 238, "button sits above the floor strip");
  input.onMouseMove({ clientX: rect.x + 10, clientY: rect.y + 5 });
  menu.update(1 / 60);
  input.endFrame();
  assert.equal(menu.selected, index);
  input.onMouseDown({ button: 0, clientX: rect.x + 10, clientY: rect.y + 5, preventDefault: noop });
  menu.update(1 / 60);
  await tick();
  assert.equal(state.scene?.constructor.name, "CreditsScene");
});
