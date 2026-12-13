// TLDR Background prop layers, far to near. factor = parallax speed.
export const SCENERY = Object.freeze([
  { kind: "windows", factor: 0.25, spacing: 64, y: 110, color: "#ffd23f", alpha: 0.18 },
  { kind: "girder", factor: 0.4, spacing: 120, y: 0, color: "#8090a8", alpha: 0.18 },
  { kind: "pipe", factor: 0.55, spacing: 190, y: 70, color: "#5fb0a0", alpha: 0.2 },
  { kind: "lamp", factor: 0.7, spacing: 150, y: 48, color: "#ffe9a0", alpha: 0.22 },
  { kind: "crates", factor: 0.8, spacing: 170, y: 270, color: "#b08050", alpha: 0.22 },
]);
