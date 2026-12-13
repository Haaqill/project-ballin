// TLDR Patrols, spots the player, winds up (flashing), then dashes.
import { CONFIG } from "./settings.js";
import { Enemy } from "./Enemy.js";
import { blit } from "./draw.js";
import { stepGrounded, bounceAtLimits, centerOf } from "./EnemyMotion.js";

export class Charger extends Enemy {
  // y = floor, x = left edge. props: range (tiles), direction
  constructor({ x, y, props = {} }) {
    const c = CONFIG.enemy;
    super({ x, y: y - c.chargerHeight, width: c.chargerWidth, height: c.chargerHeight, type: "Charger", spriteBase: "charger", props });
    this.direction = props.direction === -1 ? -1 : 1;
    this.startX = this.x;
    this.range = (props.range ?? c.chargerRangeTiles) * CONFIG.physics.tileSize;
    this.state = "patrol";
    this.stateTimer = 0;
    this.clock = 0;
    this.ground = false;
  }

  enter(state, duration = 0) {
    this.state = state;
    this.stateTimer = duration;
  }

  // TLDR True when the player is in the same row band and within sight range.
  spots(player) {
    const c = CONFIG.enemy;
    const me = centerOf(this);
    const you = centerOf(player);
    return Math.abs(you.x - me.x) <= c.chargerSightTiles * CONFIG.physics.tileSize && Math.abs(you.y - me.y) <= c.chargerSightBand;
  }

  speedFor(state) {
    const c = CONFIG.enemy;
    if (state === "dash") return this.direction * c.chargerDashSpeed;
    if (state === "patrol") return this.direction * c.chargerPatrolSpeed;
    return 0;
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    const c = CONFIG.enemy;
    this.clock += dt;
    this.stateTimer -= dt;
    if (this.state === "patrol" && this.spots(player)) {
      this.direction = centerOf(player).x < centerOf(this).x ? -1 : 1;
      this.enter("windup", c.chargerWindup);
    } else if (this.state === "windup" && this.stateTimer <= 0) this.enter("dash", c.chargerDashTime);
    else if (this.state === "dash" && this.stateTimer <= 0) this.enter("recover", c.chargerCooldown);
    else if (this.state === "recover" && this.stateTimer <= 0) this.enter("patrol");

    this.vx = this.speedFor(this.state);
    const next = stepGrounded(this, dt, level);
    if (this.state === "patrol") bounceAtLimits(this, next, this.range);
    else if (this.state === "dash" && (next.wallLeft || next.wallRight)) this.enter("recover", c.chargerCooldown);
    this.resolvePlayerContact(player, bus);
  }

  render(ctx) {
    const blink = Math.floor(this.clock * CONFIG.enemy.chargerBlinkRate) % 2 === 0;
    const alert = this.state === "windup" && blink;
    const name = this.dead ? "charger_dead" : alert ? "charger_alert" : "charger_active";
    if (!blit(ctx, name, this.x, this.y)) super.render(ctx);
  }
}
