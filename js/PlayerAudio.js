import { CONFIG } from "./settings.js";
import { Footsteps } from "./Footsteps.js";

const clamp01 = (value) => Math.max(0, Math.min(1, value));

// TLDR Turns player state changes into sounds: jumps, landings, steps, abilities, aiming, combo, shield.
// Reads the player only; also publishes the player's position as the audio listener.
export class PlayerAudio {
  constructor(audio) {
    this.audio = audio;
    this.footsteps = new Footsteps(audio);
    this.reset();
  }

  reset() {
    this.prev = {};
    this.sinceGround = 0;
    this.glideTimer = CONFIG.audio.player.glidePulse;
    this.aimTimer = 0;
    this.aimDistance = 0;
    this.prevVy = 0;
    this.footsteps.reset();
  }

  // TLDR Compare this frame's value to the last under `key`: "rise", "fall" or null. First sight never fires.
  edge(key, value) {
    const had = key in this.prev;
    const before = this.prev[key];
    this.prev[key] = value;
    if (!had || value === before) return null;
    return value > before ? "rise" : "fall";
  }

  update(dt, player, level) {
    const audio = this.audio;
    if (!audio) return;
    audio.setListener({ x: player.x + player.width / 2, y: player.y + player.height / 2 });
    this.sinceGround = player.ground ? 0 : this.sinceGround + dt;
    const wasSlamming = this.prev.slamming === true;

    if (player.justJumped) audio.play(this.jumpSound(player));
    if (player.justLanded && player.mode === "biped") this.land(wasSlamming);
    this.footsteps.update(player, level);
    this.abilities(dt, player);
    this.aim(dt, player);

    const combo = this.edge("combo", player.combo ?? 0);
    if (combo === "rise") this.comboBlip(player.combo);
    if (this.edge("shield", Boolean(player.shield)) === "fall" && player.invulnerable > 0) audio.play("shieldBreak");
    this.prevVy = player.vy;
  }

  jumpSound(player) {
    if (this.sinceGround <= CONFIG.audio.player.jumpGroundGrace) return "jump";
    return player.wallLeft || player.wallRight ? "wallJump" : "doubleJump";
  }

  land(wasSlamming) {
    if (wasSlamming) {
      this.audio.play("slamImpact");
      return;
    }
    const cfg = CONFIG.audio.player;
    const strength = clamp01((this.prevVy - cfg.landMinSpeed) / (cfg.landMaxSpeed - cfg.landMinSpeed));
    this.audio.play("land", { gain: cfg.landMinGain + (1 - cfg.landMinGain) * strength });
  }

  comboBlip(combo) {
    const cfg = CONFIG.audio.player;
    this.audio.play("combo", { rate: 1 + cfg.comboRateStep * Math.min(combo, cfg.comboRateMaxSteps) });
  }

  abilities(dt, player) {
    const audio = this.audio;
    if (this.edge("slamming", Boolean(player.slamming)) === "rise") audio.play("slam");
    if (this.edge("dashing", player.dashTimer > 0) === "rise") audio.play("dash");
    const focus = this.edge("focusing", Boolean(player.focusing));
    if (focus) audio.play(focus === "rise" ? "focusOn" : "focusOff");

    const gliding = player.mode === "biped" && !player.ground && player.abilities.includes("glide")
      && Math.abs(player.vy - CONFIG.movement.glideFallSpeed) < 0.5;
    this.glideTimer = gliding ? this.glideTimer + dt : CONFIG.audio.player.glidePulse;
    if (gliding && this.glideTimer >= CONFIG.audio.player.glidePulse) {
      this.glideTimer = 0;
      audio.play("glide");
    }
  }

  // TLDR Pitch of the pull tick follows how far the sling is drawn.
  aim(dt, player) {
    const cfg = CONFIG.audio.player;
    const aiming = Boolean(player.isAiming);
    if (this.edge("aiming", aiming) === "rise") this.audio.play("aimStart");
    if (!aiming || !player.aimAnchor || !player.aimMouse) return;
    this.aimTimer += dt;
    const distance = Math.hypot(player.aimMouse.x - player.aimAnchor.x, player.aimMouse.y - player.aimAnchor.y);
    if (this.aimTimer < cfg.aimPulse || Math.abs(distance - this.aimDistance) < cfg.aimMinMove) return;
    this.aimTimer = 0;
    this.aimDistance = distance;
    this.audio.play("aimPull", { strength: clamp01(distance / CONFIG.orb.maxPullDistance) });
  }
}
