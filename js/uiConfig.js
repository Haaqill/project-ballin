// TLDR Every HUD and game-feel number. Colors, sizes, timings.
export const UI = Object.freeze({
  hearts: { x: 6, y: 17, size: 9, gap: 3, full: "#ff4d6d", empty: "#3a3f50", lostTime: 0.7, dangerAt: 2, beat: 9 },
  energy: { x: 6, y: 29, width: 90, height: 5, color: "#35d0ff", low: "#ff7a30", ghost: "#ffffff", back: "#10131c", ghostSpeed: 45 },
  abilities: { x: 6, y: 37, gap: 4, height: 9, pad: 3, font: "7px monospace", ready: "#ffffff", spent: "#5a6072", back: "#10131ccc" },
  progress: { width: 160, y: 17, height: 3, back: "#10131c", fill: "#ffd23f", best: "#ffffff", exit: "#7dffb0" },
  flash: { time: 0.35, hit: "#ff2040", shield: "#7dffb0", alpha: 0.45 },
  danger: { color: "#ff2040", edge: 14, alpha: 0.35, lastLifeText: "#ff8090", textY: 58 },
  intro: { y: 190, color: "#ffffff", font: "10px monospace" },
});

export const FEEL = Object.freeze({
  jumpStretch: { x: 0.92, y: 1.1 },
  landSquash: { x: 1.1, y: 0.9 },
  recover: 14,
  ghostEvery: 0.06,
  ghostLife: 0.14,
  ghostSpeed: 260,
  ghostAlpha: 0.15,
  ghostColor: "#35d0ff",
});

export const REVEAL = Object.freeze({
  speed: 10,
  popScale: 0.35,
  slide: 8,
  holdLives: 3,
  holdProgress: 2.5,
  holdChips: 2.5,
});

export const HINT = Object.freeze({
  font: "7px monospace",
  keyColor: "#ffd23f",
  keyText: "#10131c",
  textColor: "#ffffff",
  back: "#10131ccc",
  height: 11,
  pad: 3,
  lift: 14,
  bob: 2,
  bobRate: 5,
  nearTiles: 6,
  fastFall: 140,
  slingDots: { size: 3, gap: 3, drop: 4, color: "#35d0ff" },
});
