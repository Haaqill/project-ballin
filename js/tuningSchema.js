// TLDR Values tunable from F6; add an item to expose one.
// path = dotted CONFIG path in an unfrozen section
export const TUNING_SCHEMA = [
  {
    group: "Biped",
    items: [
      { path: "biped.runSpeed", label: "Kecepatan lari", min: 40, max: 240, step: 5, unit: "px/s" },
      { path: "biped.acceleration", label: "Akselerasi", min: 200, max: 3000, step: 50, unit: "px/s²" },
      { path: "biped.deceleration", label: "Deselerasi", min: 200, max: 3000, step: 50, unit: "px/s²" },
      { path: "biped.jumpSpeed", label: "Kecepatan lompat", min: -420, max: -120, step: 5, unit: "px/s" },
      { path: "biped.jumpCutMultiplier", label: "Potong lompat", min: 0, max: 1, step: 0.05 },
      { path: "biped.coyoteTime", label: "Coyote time", min: 0, max: 0.3, step: 0.01, unit: "s" },
      { path: "biped.jumpBufferTime", label: "Jump buffer", min: 0, max: 0.3, step: 0.01, unit: "s" },
    ],
  },
  {
    group: "Fisika dunia",
    items: [
      {
        path: "physics.gravity",
        label: "Gravitasi Biped",
        min: 200,
        max: 1600,
        step: 10,
        unit: "px/s²",
        hint: "Juga menjadi batas kecepatan jatuh Biped.",
      },
    ],
  },
  {
    group: "Orb: bidik",
    items: [
      { path: "orb.maxPullDistance", label: "Tarikan maksimum", min: 20, max: 140, step: 5, unit: "px" },
      { path: "orb.maxLaunchSpeed", label: "Kecepatan tembak maks", min: 150, max: 900, step: 10, unit: "px/s" },
      { path: "orb.aimTimeScale", label: "Skala waktu bidik", min: 0.05, max: 1, step: 0.05 },
    ],
  },
  {
    group: "Orb: fisika",
    items: [
      { path: "orb.gravity", label: "Gravitasi Orb", min: 200, max: 1600, step: 10, unit: "px/s²" },
      { path: "orb.restitution", label: "Elastisitas pantulan", min: 0, max: 1, step: 0.05 },
      { path: "orb.bounceRestThreshold", label: "Ambang berhenti memantul", min: 0, max: 100, step: 5, unit: "px/s" },
      { path: "orb.rollingFriction", label: "Gesekan gelinding", min: 20, max: 600, step: 10, unit: "px/s²" },
      { path: "orb.attackSpeedThreshold", label: "Ambang serang", min: 50, max: 600, step: 5, unit: "px/s" },
      { path: "orb.hitStopDuration", label: "Hit-stop", min: 0, max: 0.2, step: 0.01, unit: "s" },
    ],
  },
  {
    group: "Transform",
    items: [
      { path: "orb.transformDelay", label: "Jeda transform", min: 0, max: 1, step: 0.05, unit: "s" },
      { path: "orb.transformMinSpeed", label: "Kecepatan maks untuk kembali Biped", min: 5, max: 150, step: 5, unit: "px/s" },
    ],
  },
];

