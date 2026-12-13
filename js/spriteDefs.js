// TLDR Declarative sprite table: name -> { size(), paint(ctx, w, h, frame) }.
// (add a sprite = add one entry; Sprites.js caches and builds on demand)
import { CONFIG } from "./settings.js";
import { PALETTE as C } from "./palette.js";

const T = () => CONFIG.physics.tileSize;
const E = () => CONFIG.enemy;
const O = () => CONFIG.objects;
const rect = (ctx, color, ...args) => {
  ctx.fillStyle = color;
  ctx.fillRect(...args);
};
const disc = (ctx, color, x, y, r) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

// TLDR Biped leg rects per pose; run frames cycle.
// [x, y, w, h] pairs
const BIPED_LEGS = {
  idle: [[2, 14, 3, 6], [7, 14, 3, 6]],
  jump: [[2, 14, 3, 4], [7, 13, 3, 4]],
  fall: [[2, 14, 3, 6], [7, 14, 3, 5]],
  run: [
    [[2, 14, 3, 6], [7, 14, 3, 4]],
    [[3, 14, 3, 5], [6, 14, 3, 5]],
    [[2, 14, 3, 4], [7, 14, 3, 6]],
    [[3, 14, 3, 5], [6, 14, 3, 5]],
  ],
};

function bipedDef(pose) {
  return {
    size: () => [CONFIG.biped.width, CONFIG.biped.height],
    paint(ctx, w, h, frame) {
      const th = CONFIG.theme.warehouse;
      rect(ctx, th.player, 2, 0, 8, 7);
      rect(ctx, th.playerAccent, 3, 2, 6, 2);
      rect(ctx, C.torso, 2, 7, 8, 7);
      rect(ctx, th.playerAccent, 4, 9, 4, 2);
      const legs = pose === "run" ? BIPED_LEGS.run[frame % 4] : BIPED_LEGS[pose];
      for (const leg of legs) rect(ctx, th.player, ...leg);
    },
  };
}

function orbDef(charged) {
  return {
    size: () => [CONFIG.orb.diameter, CONFIG.orb.diameter],
    paint(ctx) {
      const r = CONFIG.orb.radius;
      disc(ctx, charged ? CONFIG.theme.warehouse.playerAccent : CONFIG.theme.warehouse.player, r, r, r);
      disc(ctx, charged ? C.cream : C.steelMid, r, r, 2);
    },
  };
}

const rollerSize = () => [E().rollerWidth, E().rollerHeight];
const spikerSize = () => [E().spikerWidth, E().spikerHeight];
const turretSize = () => [E().turretWidth, E().turretHeight];

function rollerDef(active) {
  return ({
    size: rollerSize,
    paint(ctx, w, h) {
      rect(ctx, active ? C.steelRoller : C.steelBody, 0, 2, w, h - 2);
      rect(ctx, C.steelDark, 1, h - 3, 4, 3);
      rect(ctx, C.steelDark, w - 5, h - 3, 4, 3);
      rect(ctx, active ? C.red : C.greenDark, w / 2 - 2, 0, 4, 3);
    },
  });
}

function spikerDef(active) {
  return ({
    size: spikerSize,
    paint(ctx, w, h) {
      rect(ctx, active ? C.spikerBody : C.steelBody, 0, 4, w, h - 4);
      ctx.fillStyle = active ? C.orange : C.steelGrey;
      ctx.beginPath();
      ctx.moveTo(2, 4);
      ctx.lineTo(w / 2, 0);
      ctx.lineTo(w - 2, 4);
      ctx.fill();
      rect(ctx, active ? C.red : C.greenDark, w / 2 - 2, 7, 4, 3);
    },
  });
}

function turretDef(active) {
  return ({
    size: turretSize,
    paint(ctx, w, h) {
      rect(ctx, active ? C.steelTurret : C.steelBody, 1, 3, w - 2, h - 3);
      rect(ctx, C.steelDark, 0, h - 4, w, 4);
      rect(ctx, active ? C.red : C.greenDark, w / 2 - 2, 5, 4, 3);
    },
  });
}

const tileDef = (paint) => ({ size: () => [T(), T()], paint });

export const SPRITE_DEFS = {
  biped_idle: bipedDef("idle"),
  biped_run: bipedDef("run"),
  biped_jump: bipedDef("jump"),
  biped_fall: bipedDef("fall"),
  orb_normal: orbDef(false),
  orb_charged: orbDef(true),
  roller_active: rollerDef(true),
  roller_dead: rollerDef(false),
  spiker_active: spikerDef(true),
  spiker_dead: spikerDef(false),
  turret_active: turretDef(true),
  turret_dead: turretDef(false),
  projectile: {
    size: () => {
      const d = E().projectileRadius * 2 + E().projectileSpritePad * 2;
      return [d, d];
    },
    paint(ctx, d) {
      disc(ctx, C.red, d / 2, d / 2, E().projectileRadius);
      rect(ctx, C.blush, d / 2 - 1, d / 2 - 1, 2, 2);
    },
  },
  tile_solid: tileDef((ctx, s) => {
    rect(ctx, C.steelTile, 0, 0, s, s);
    rect(ctx, C.steelMid, 0, 0, s, 2);
    rect(ctx, C.steelDark, 0, s - 2, s, 2);
    rect(ctx, C.steelDark, 2, 4, 4, 4);
    rect(ctx, C.steelDark, 10, 8, 4, 4);
  }),
  tile_spike: tileDef((ctx, s) => {
    ctx.fillStyle = CONFIG.theme.warehouse.playerAccent;
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 8, s);
      ctx.lineTo(i * 8 + 4, 2);
      ctx.lineTo(i * 8 + 8, s);
      ctx.fill();
    }
  }),
  tile_electric: tileDef((ctx, s) => {
    rect(ctx, C.cyan, 0, 6, s, 4);
    rect(ctx, C.ice, 2, 7, s - 4, 2);
  }),
  lever_off: leverDef(false),
  lever_on: leverDef(true),
  door_closed: doorDef(false),
  door_open: doorDef(true),
  crate: {
    size: () => [O().crateSize, O().crateSize],
    paint(ctx, s) {
      rect(ctx, C.wood, 0, 0, s, s);
      ctx.strokeStyle = C.woodDark;
      ctx.strokeRect(1, 1, s - 2, s - 2);
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(s - 2, s - 2);
      ctx.stroke();
    },
  },
  impact_button_off: buttonDef(false),
  impact_button_on: buttonDef(true),
  breakable_panel: {
    size: () => [O().breakableWidth, O().breakableHeight],
    paint(ctx, w, h) {
      rect(ctx, C.steelLight, 0, 0, w, h);
      ctx.strokeStyle = C.steelDark;
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(w - 4, h / 2);
      ctx.lineTo(4, h - 2);
      ctx.stroke();
    },
  },
  bumper: {
    size: () => [O().bumperSize, O().bumperSize],
    paint(ctx, s) {
      disc(ctx, CONFIG.theme.warehouse.playerAccent, s / 2, s / 2, s / 2);
      disc(ctx, C.cream, s / 2, s / 2, s / 4);
    },
  },
  checkpoint_off: checkpointDef(false),
  checkpoint_on: checkpointDef(true),
  goal: {
    size: () => [O().goalWidth, O().goalHeight],
    paint(ctx, w, h) {
      rect(ctx, C.steelMid, 0, 0, w, h);
      rect(ctx, C.green, 3, 3, w - 6, h - 3);
      rect(ctx, C.mint, w / 2 - 2, 8, 4, 8);
    },
  },
  collectible: {
    size: () => {
      const d = O().collectibleRadius * 2 + 2;
      return [d, d];
    },
    paint(ctx, d) {
      rect(ctx, C.gold, 2, 1, d - 4, d - 2);
      rect(ctx, C.goldLight, 4, 3, d - 8, d - 6);
    },
  },
  terminal: {
    size: () => [O().terminalWidth, O().terminalHeight],
    paint(ctx, w, h) {
      rect(ctx, C.steelBody, 2, 2, w - 4, h - 2);
      rect(ctx, C.bgTop, 3, 4, w - 6, 7);
      rect(ctx, C.cyan, 4, 5, w - 8, 2);
      rect(ctx, C.cyan, 4, 8, w - 10, 2);
    },
  },
};

function leverDef(active) {
  return {
    size: () => [O().leverWidth, O().leverHeight],
    paint(ctx, w, h) {
      rect(ctx, C.steelMid, 1, h - 4, w - 2, 4);
      ctx.strokeStyle = active ? C.green : CONFIG.theme.warehouse.playerAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w / 2, h - 4);
      ctx.lineTo(active ? w - 2 : 2, 2);
      ctx.stroke();
    },
  };
}

function doorDef(open) {
  return {
    size: () => [T(), T() * 2],
    paint(ctx, w, h) {
      if (open) {
        rect(ctx, C.steelGhost, 0, 0, w, h);
        return;
      }
      rect(ctx, C.steelMid, 0, 0, w, h);
      rect(ctx, CONFIG.theme.warehouse.playerAccent, 3, 6, w - 6, 4);
      rect(ctx, CONFIG.theme.warehouse.playerAccent, 3, h - 10, w - 6, 4);
    },
  };
}

function buttonDef(on) {
  return {
    size: () => [O().impactButtonWidth, O().impactButtonHeight],
    paint(ctx, w, h) {
      rect(ctx, on ? C.green : CONFIG.theme.warehouse.playerAccent, 0, 0, w, h);
      rect(ctx, C.steelDark, 2, h - 2, w - 4, 2);
    },
  };
}

function checkpointDef(on) {
  return {
    size: () => [O().checkpointWidth, O().checkpointHeight],
    paint(ctx, w, h) {
      rect(ctx, C.steelMid, w / 2 - 2, 4, 4, h - 4);
      rect(ctx, on ? C.green : C.guide, 2, 0, w - 4, 6);
    },
  };
}
