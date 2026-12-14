// TLDR Visual readability and post-processing. Set enabled:false to turn an effect off.
export const FX = Object.freeze({
  backdrop: { enabled: true, color: "#04060c", alpha: 0.55 },
  terrain: { enabled: true, top: "#b8c8dc", side: "#5f7ca0", topWidth: 2, sideWidth: 1 },
  spotlight: { enabled: true, radius: 32, color: "255,240,190", alpha: 0.05 },
  outline: { enabled: true, color: "#ffffff", blur: 1 },
  bloom: { enabled: true, scale: 0.25, blur: 2, alpha: 0.07, threshold: "brightness(0.6) contrast(3)" },
  // feedback trail: each frame keeps part of the last one
  motionBlur: { enabled: true, minSpeed: 90, maxSpeed: 340, maxAlpha: 0.32 },
  // colour fringing, only near the screen edges (offset in canvas px)
  chromatic: { enabled: true, offset: 1.2, inner: 0.55, alpha: 0.55 },
  // lens dirt: smudges and specks that only show near bright light sources
  dirt: { enabled: true, alpha: 0.55, blobs: 46, specks: 220 },
  vignette: { enabled: true, inner: 0.4, alpha: 0.3 },
});

export const DARK = Object.freeze({
  color: "#010206",
  alpha: 0.97,
  fadeSpeed: 4,
  halo: 26,
  beamLength: 150,
  beamSpread: 0.55,
  turnSpeed: 12,
  lampRadius: 64,
  flickerRate: 23,
  flickerAmount: 0.05,
});
