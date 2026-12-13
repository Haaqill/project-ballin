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
