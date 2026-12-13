// TLDR Lazy scene registry: openScene(game, "menu") avoids circular imports.
const LOADERS = Object.freeze({
  menu: () => import("./MenuScene.js").then((m) => m.MenuScene),
  levels: () => import("./LevelSelectScene.js").then((m) => m.LevelSelectScene),
  credits: () => import("./CreditsScene.js").then((m) => m.CreditsScene),
  play: () => import("./PlayScene.js").then((m) => m.PlayScene),
  pause: () => import("./PauseScene.js").then((m) => m.PauseScene),
  gameOver: () => import("./GameOverScene.js").then((m) => m.GameOverScene),
});

export function openScene(game, name, ...args) {
  return LOADERS[name]().then((SceneClass) => game.setScene(new SceneClass(game, ...args)));
}
