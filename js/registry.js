// TLDR Entity type to class map.
import { Roller } from "./Roller.js";
import { Spiker } from "./Spiker.js";
import { Turret } from "./Turret.js";
import { Lever } from "./Lever.js";
import { Door } from "./Door.js";
import { Crate } from "./Crate.js";
import { ImpactButton } from "./ImpactButton.js";
import { BreakablePanel } from "./BreakablePanel.js";
import { Bumper } from "./Bumper.js";
import { LaserGrid } from "./LaserGrid.js";
import { Checkpoint } from "./Checkpoint.js";
import { Goal } from "./Goal.js";
import { Collectible } from "./Collectible.js";
import { Terminal } from "./Terminal.js";
import { Hopper } from "./Hopper.js";
import { Drone } from "./Drone.js";
import { Charger } from "./Charger.js";
import { Brute } from "./Brute.js";
import { SawBlade } from "./SawBlade.js";
import { JumpPad } from "./JumpPad.js";
import { WindZone } from "./WindZone.js";
import { CrumblePlatform } from "./CrumblePlatform.js";
import { Teleporter } from "./Teleporter.js";
import { Terrain } from "./Terrain.js";
import { Jammer } from "./Jammer.js";
import { ShieldPickup } from "./ShieldPickup.js";
import { DarkZone, Lamp } from "./LightEntities.js";
import { ModeZone } from "./ModeZone.js";
import { HiddenBlock, PopSpike, Dropper, FakeFloor, FakeChip, FakeCheckpoint, FakeGoal, RunGoal, Chaser } from "./Trolls.js";
import { Piston, Orbiter, Seeker, Meteor } from "./Gimmicks.js";
import { SlidePlatform, JumpVanish, FlipBelt } from "./MovingStage.js";
import { FakeWall, Conveyor, BlinkBlock, Crystal, Lava } from "./CaveGimmicks.js";

export const ENTITY_REGISTRY = Object.freeze({
  Roller,
  Spiker,
  Turret,
  Lever,
  Door,
  Crate,
  ImpactButton,
  BreakablePanel,
  Bumper,
  LaserGrid,
  Checkpoint,
  Goal,
  Collectible,
  Terminal,
  Hopper,
  Drone,
  Charger,
  Brute,
  SawBlade,
  JumpPad,
  WindZone,
  CrumblePlatform,
  Teleporter,
  Jammer,
  ModeZone,
  DarkZone,
  Lamp,
  ShieldPickup,
  FakeWall,
  Conveyor,
  BlinkBlock,
  Crystal,
  Lava,
  HiddenBlock,
  PopSpike,
  Dropper,
  FakeFloor,
  FakeChip,
  FakeCheckpoint,
  FakeGoal,
  RunGoal,
  Chaser,
  Terrain,
  Piston,
  Orbiter,
  Seeker,
  Meteor,
  SlidePlatform,
  JumpVanish,
  FlipBelt,
});

export function createEntity(data) {
  const EntityClass = ENTITY_REGISTRY[data.type];
  if (!EntityClass) {
    throw new Error(`Unknown entity type '${data.type}'`);
  }
  const entity = new EntityClass(data);
  if (!entity.type) {
    entity.type = data.type;
  }
  return entity;
}
