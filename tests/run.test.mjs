import test from "node:test";
import assert from "node:assert/strict";
import { RunStats, formatTime, computeRank, shareText } from "../js/RunStats.js";
import { SaveData } from "../js/SaveData.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test("formatTime shows m:ss.t and tolerates bad input", () => {
  assert.equal(formatTime(83.4), "1:23.4");
  assert.equal(formatTime(0), "0:00.0");
  assert.equal(formatTime(NaN), "0:00.0");
});

test("RunStats counts time, deaths, kills and best combo", () => {
  const s = new RunStats();
  s.tick(1.5); s.addDeath(); s.addKill(); s.noteCombo(3); s.noteCombo(1);
  assert.deepEqual([s.time, s.deaths, s.kills, s.bestCombo], [1.5, 1, 1, 3]);
  s.reset();
  assert.equal(s.time, 0);
});

test("rank: S needs all chips, no deaths, under par", () => {
  const base = { chips: 3, totalChips: 3, deaths: 0, time: 100, par: 150 };
  assert.equal(computeRank(base), "S");
  assert.equal(computeRank({ ...base, deaths: 2 }), "A");
  assert.equal(computeRank({ ...base, deaths: 9 }), "B");
  assert.equal(computeRank({ ...base, chips: 1, deaths: 9 }), "C");
});

test("SaveData keeps best time, best rank, fewest deaths, top combo", () => {
  const save = new SaveData(memory(), 3);
  save.completeLevel(0, ["a"], { time: 100, rank: "B", deaths: 5, combo: 2 });
  save.completeLevel(0, ["a"], { time: 120, rank: "A", deaths: 7, combo: 1 });
  assert.deepEqual(save.bestFor(0), { time: 100, rank: "A", deaths: 5, combo: 2 });
  assert.equal(save.bestFor(1), null);
});

test("completeLevel without a run still works and corrupt best data is ignored", () => {
  const storage = memory();
  const save = new SaveData(storage, 3);
  save.completeLevel(0, []);
  assert.equal(save.bestFor(0), null);
  storage.setItem(save.key, JSON.stringify({ version: 1, unlocked: 1, lastLevel: 1, completed: { 0: { chips: [], best: { time: "x", rank: "Z" } } } }));
  assert.equal(new SaveData(storage, 3).bestFor(0), null);
});

test("shareText is one readable line", () => {
  const t = shareText({ levelIndex: 0, levelName: "Gudang Servis", rank: "S", time: 83.4, deaths: 0, chips: 3, totalChips: 3 });
  assert.match(t, /Rank S \| 1:23\.4 \| 0 deaths/);
});
