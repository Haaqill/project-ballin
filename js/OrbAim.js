// TLDR Orb slingshot input: begin/update/cancel/launch + aim slow-mo.
import { CONFIG } from "./settings.js";

export function updateOrbAim(game, player) {
  const { input, time, bus } = game;
  const mouse = { x: input.mouse.x, y: input.mouse.y };
  const normalTime = () => time.setTimeScale(CONFIG.time.defaultTimeScale);

  if (player.isAiming && (input.mouse.rightPressed || input.wasPressed("cancel"))) {
    player.cancelAim();
    normalTime();
    return;
  }
  // TLDR No charge left: no aim and no slow-mo.
  if (player.charges <= 0) {
    player.cancelAim();
    normalTime();
    return;
  }
  // TLDR Air-shot may start with mouse already held, so anchor immediately.
  if (input.mouse.pressed || (player.isAiming && !player.aimAnchor && input.mouse.down)) {
    player.beginAim(mouse);
  }
  if (player.isAiming) {
    if (input.mouse.down && player.aimAnchor) player.updateAim(mouse);
    time.setTimeScale(CONFIG.orb.aimTimeScale);
  } else {
    normalTime();
  }
  if (input.mouse.released && player.isAiming && player.aimAnchor) {
    if (player.launch(mouse)) bus.emit("orb:launched", { vx: player.vx, vy: player.vy });
    normalTime();
  }
}
