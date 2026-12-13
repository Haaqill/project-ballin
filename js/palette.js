// TLDR Single source of truth for every color in the game.
// (edit a value here to restyle everything; never write hex in other files)
export const PALETTE = Object.freeze({
  // TLDR steel / background
  bgTop: "#202a32",
  bgBottom: "#11151a",
  steelDark: "#29343d",
  steelTile: "#34414a",
  steelBody: "#4b565e",
  steelMid: "#566774",
  steelLight: "#697782",
  steelDoor: "#647985",
  steelGrey: "#6b7780",
  steelTurret: "#6c7a86",
  steelRoller: "#7d8b96",
  steelPanel: "#7f93a0",
  guide: "#9aa7af",
  torso: "#aeb9c2",
  white: "#d8dfe5",
  deadFallback: "#70866f",
  deadAccent: "#9bab96",
  // TLDR accent orange
  orange: "#ff9d42",
  orangeSoft: "#ffb36b",
  cream: "#fff3e0",
  peach: "#ffd8a8",
  // TLDR red
  red: "#ff5c5c",
  laser: "#ff6b6b",
  warn: "#ff7b72",
  enemyFallback: "#d85a52",
  spikerBody: "#a35b5b",
  blush: "#ffd6d6",
  // TLDR green
  green: "#72d48f",
  greenAlt: "#70d68c",
  greenDark: "#4c9a6a",
  mint: "#d8f3dc",
  // TLDR blue
  cyan: "#70b7d2",
  ice: "#d8f3ff",
  cyanGhost: "rgba(112, 182, 210, 0.25)",
  steelGhost: "rgba(86, 103, 116, 0.3)",
  // TLDR yellow
  gold: "#ffd166",
  goldLight: "#fff3b0",
  // TLDR wood
  wood: "#9b7a52",
  woodDark: "#6c5234",
  woodFallback: "#a6784b",
  woodLight: "#d8b58b",
  // TLDR ui
  menuMachine: "#1a2128",
  menuFloor: "#26323b",
  locked: "#5d6870",
  rowIdle: "rgba(255, 255, 255, 0.04)",
  cardIdle: "rgba(255, 255, 255, 0.05)",
  rowActive: "rgba(255, 157, 66, 0.18)",
  rowDenied: "rgba(255, 123, 114, 0.28)",
  photoBg: "#11171c",
  silhouette: "#3a4650",
  pauseDim: "rgba(16, 19, 24, 0.78)",
  // TLDR debug
  debugOk: "#7ee787",
  debugProjectile: "#ffa657",
  debugVelocity: "#58a6ff",
  debugPanel: "rgba(17, 21, 26, 0.82)",
  // TLDR overlays
  hudBox: "rgba(17, 21, 26, 0.88)",
  promptBox: "rgba(17, 21, 26, 0.85)",
  aimBar: "rgba(17, 21, 26, 0.8)",
  prompt: "#f2cc60",
});
