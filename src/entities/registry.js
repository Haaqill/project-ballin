import { Roller } from "./enemies/Roller.js";
import { Spiker } from "./enemies/Spiker.js";
import { Turret } from "./enemies/Turret.js";
import { Lever } from "./objects/Lever.js";
import { Door } from "./objects/Door.js";
import { Crate } from "./objects/Crate.js";
import { ImpactButton } from "./objects/ImpactButton.js";
import { BreakablePanel } from "./objects/BreakablePanel.js";
import { Bumper } from "./objects/Bumper.js";
import { LaserGrid } from "./objects/LaserGrid.js";
import { Checkpoint } from "./objects/Checkpoint.js";
import { Goal } from "./objects/Goal.js";
import { Collectible } from "./objects/Collectible.js";
import { Terminal } from "./objects/Terminal.js";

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
