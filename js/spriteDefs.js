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
  hopper_active: hopperDef(true),
  hopper_dead: hopperDef(false),
  drone_active: droneDef(true),
  drone_dead: droneDef(false),
  charger_active: chargerDef("active"),
  charger_alert: chargerDef("alert"),
  charger_dead: chargerDef("dead"),
  brute_active: bruteDef("active"),
  brute_hurt: bruteDef("hurt"),
  brute_dead: bruteDef("dead"),
  jump_pad: {
    size: () => [O().jumpPadWidth, O().jumpPadHeight],
    paint(ctx, w, h, frame) {
      const lift = frame === 1 ? 0 : 2;
      rect(ctx, C.steelDark, 0, h - 2, w, 2);
      rect(ctx, C.neon, 1, lift, w - 2, h - 2 - lift);
      rect(ctx, C.mint, 3, lift, w - 6, 1);
    },
  },
  crumble_tile: {
    size: () => [T(), T()],
    paint(ctx, s, h, frame) {
      rect(ctx, C.woodFallback, 0, 0, s, s);
      rect(ctx, C.woodLight, 0, 0, s, 2);
      rect(ctx, C.woodDark, 0, s - 2, s, 2);
      rect(ctx, C.woodDark, 3, 5, 3, 3);
      rect(ctx, C.woodDark, 10, 8, 3, 3);
      if (frame === 1) {
        ctx.strokeStyle = C.woodDark;
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(5, 7);
        ctx.lineTo(10, 12);
        ctx.lineTo(7, s);
        ctx.stroke();
      }
    },
  },
  teleporter: {
    size: () => [O().teleporterWidth, O().teleporterHeight],
    paint(ctx, w, h, frame) {
      rect(ctx, C.steelDark, 0, h - 3, w, 3);
      rect(ctx, C.violetDark, 1, 2, 2, h - 5);
      rect(ctx, C.violetDark, w - 3, 2, 2, h - 5);
      rect(ctx, frame === 0 ? C.portal : C.violet, 3, 2, w - 6, h - 5);
      rect(ctx, C.portalCore, w / 2 - 1, frame === 0 ? 6 : 10, 2, h - 14);
    },
  },
  saw: {
    size: () => [O().sawRadius * 2 + 2, O().sawRadius * 2 + 2],
    paint(ctx, d) {
      const r = O().sawRadius;
      const c = d / 2;
      ctx.fillStyle = C.steelRoller;
      ctx.beginPath();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const rr = i % 2 === 0 ? r : r - 2;
        ctx.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      disc(ctx, C.steelDark, c, c, 2.5);
      disc(ctx, C.laser, c, c, 1);
    },
  },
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

function hopperDef(active) {
  return {
    size: () => [E().hopperWidth, E().hopperHeight],
    paint(ctx, w, h) {
      rect(ctx, active ? C.violet : C.steelBody, 0, 2, w, h - 4);
      rect(ctx, active ? C.violetDark : C.steelDark, 1, h - 2, 3, 2);
      rect(ctx, active ? C.violetDark : C.steelDark, w - 4, h - 2, 3, 2);
      rect(ctx, active ? C.red : C.greenDark, w / 2 - 2, 3, 4, 3);
    },
  };
}

function droneDef(active) {
  return {
    size: () => [E().droneWidth, E().droneHeight],
    paint(ctx, w, h) {
      rect(ctx, C.steelDark, 1, 0, w - 2, 2);
      rect(ctx, active ? C.steelRoller : C.steelBody, 2, 2, w - 4, h - 4);
      rect(ctx, active ? C.cyan : C.steelGrey, 3, h - 3, w - 6, 3);
      rect(ctx, active ? C.red : C.greenDark, w / 2 - 2, 4, 4, 2);
    },
  };
}

function chargerDef(state) {
  const palette = { active: [C.magma, C.red], alert: [C.orange, C.cream], dead: [C.steelBody, C.greenDark] }[state];
  return {
    size: () => [E().chargerWidth, E().chargerHeight],
    paint(ctx, w, h) {
      rect(ctx, palette[0], 0, 3, w, h - 3);
      rect(ctx, C.steelDark, 1, h - 3, 4, 3);
      rect(ctx, C.steelDark, w - 5, h - 3, 4, 3);
      ctx.fillStyle = state === "dead" ? C.steelGrey : C.cream;
      ctx.beginPath();
      ctx.moveTo(w - 6, 3);
      ctx.lineTo(w - 2, 0);
      ctx.lineTo(w, 3);
      ctx.fill();
      rect(ctx, palette[1], w - 7, 5, 3, 2);
    },
  };
}

function bruteDef(state) {
  const body = { active: C.magmaDark, hurt: C.spikerBody, dead: C.steelBody }[state];
  return {
    size: () => [E().bruteWidth, E().bruteHeight],
    paint(ctx, w, h) {
      rect(ctx, body, 0, 2, w, h - 2);
      rect(ctx, C.steelDark, 0, 0, w, 3);
      rect(ctx, C.steelLight, 2, 4, w - 4, 3);
      rect(ctx, C.steelDark, 1, h - 3, 5, 3);
      rect(ctx, C.steelDark, w - 6, h - 3, 5, 3);
      rect(ctx, state === "dead" ? C.greenDark : C.red, w / 2 - 3, 9, 6, 2);
      if (state === "hurt") {
        ctx.strokeStyle = C.steelDark;
        ctx.beginPath();
        ctx.moveTo(4, 4);
        ctx.lineTo(8, 9);
        ctx.lineTo(6, h);
        ctx.stroke();
      }
    },
  };
}
