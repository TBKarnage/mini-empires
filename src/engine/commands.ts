import { getEffectiveBuildingStats } from './combat';
import { ageAtLeast, BUILDING_DEFS, TECH_DEFS, UNIT_DEFS } from './data';
import { canPlaceBuilding, findNearestWalkableAround, findPath } from './pathfinding';
import type {
  AgeId,
  BuildingEntity,
  BuildingType,
  GameState,
  PlayerId,
  ResourceBag,
  ResourceType,
  TechId,
  UnitEntity,
  UnitStance,
  UnitType,
} from './types';

export function canAfford(bag: ResourceBag, cost: Partial<ResourceBag>): boolean {
  if ((cost.food ?? 0) > bag.food) return false;
  if ((cost.wood ?? 0) > bag.wood) return false;
  if ((cost.gold ?? 0) > bag.gold) return false;
  if ((cost.stone ?? 0) > bag.stone) return false;
  return true;
}

export function deductCost(bag: ResourceBag, cost: Partial<ResourceBag>): void {
  bag.food -= cost.food ?? 0;
  bag.wood -= cost.wood ?? 0;
  bag.gold -= cost.gold ?? 0;
  bag.stone -= cost.stone ?? 0;
}

export function refundCost(bag: ResourceBag, cost: Partial<ResourceBag>): void {
  bag.food += cost.food ?? 0;
  bag.wood += cost.wood ?? 0;
  bag.gold += cost.gold ?? 0;
  bag.stone += cost.stone ?? 0;
}

export function countQualifyingAgeBuildings(
  state: GameState,
  owner: PlayerId,
  age: AgeId
): number {
  const seenTypes = new Set<BuildingType>();
  for (const b of state.buildings) {
    if (b.owner !== owner || b.hp <= 0 || !b.completed) continue;
    if (b.type === 'town_center' || b.type === 'house' || b.type === 'farm' || b.type === 'palisade_wall' || b.type === 'stone_wall') {
      continue;
    }
    const def = BUILDING_DEFS[b.type];
    if (def.age === age) {
      seenTypes.add(b.type);
    }
  }
  return seenTypes.size;
}

export function checkTechAvailability(
  state: GameState,
  owner: PlayerId,
  techId: TechId
): { available: boolean; reason?: string } {
  const player = state.players[owner];
  const def = TECH_DEFS[techId];

  if (player.researched.includes(techId)) {
    return { available: false, reason: 'Already researched' };
  }

  // Check if already queued in any building of this owner
  for (const b of state.buildings) {
    if (b.owner !== owner || b.hp <= 0) continue;
    if (b.queue.some((q) => q.kind === 'tech' && q.techId === techId)) {
      return { available: false, reason: 'Currently researching' };
    }
  }

  if (def.advancesToAge) {
    if (player.age !== def.age) {
      return { available: false, reason: 'Wrong Age' };
    }
    if (def.requiredBuildingAgeCount) {
      const have = countQualifyingAgeBuildings(
        state,
        owner,
        def.requiredBuildingAgeCount.age
      );
      if (have < def.requiredBuildingAgeCount.count) {
        const ageName = def.requiredBuildingAgeCount.age;
        return {
          available: false,
          reason: `Need ${def.requiredBuildingAgeCount.count} distinct ${ageName.charAt(0).toUpperCase() + ageName.slice(1)} Age buildings (${have}/${def.requiredBuildingAgeCount.count})`,
        };
      }
    }
  } else {
    if (!ageAtLeast(player.age, def.age)) {
      return { available: false, reason: `Requires ${def.age.toUpperCase()} Age` };
    }
    if (def.prerequisiteTech && !player.researched.includes(def.prerequisiteTech)) {
      return {
        available: false,
        reason: `Requires ${TECH_DEFS[def.prerequisiteTech].name}`,
      };
    }
  }

  if (!canAfford(player.resources, def.cost)) {
    return { available: false, reason: 'Insufficient resources' };
  }

  return { available: true };
}

export function addClickMarker(
  state: GameState,
  gx: number,
  gy: number,
  kind: 'move' | 'attack' | 'gather'
): void {
  state.clickMarkers.push({
    id: state.nextEntityId++,
    gx,
    gy,
    kind,
    ttl: 0.55,
  });
}

export function commandUnitsMove(
  state: GameState,
  unitIds: readonly number[],
  destX: number,
  destY: number,
  attackMove = false
): void {
  const units = state.units.filter((u) => unitIds.includes(u.id) && u.hp > 0);
  if (units.length === 0) return;

  // Box formation offsets so units don't stack on identical destination tile
  const cols = Math.max(1, Math.ceil(Math.sqrt(units.length)));
  units.forEach((u, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const offsetX = units.length > 1 ? (col - (cols - 1) * 0.5) * 0.95 : 0;
    const offsetY = units.length > 1 ? (row - Math.floor((units.length - 1) / cols) * 0.5) * 0.95 : 0;
    const tx = Math.max(1, Math.min(state.width - 2, destX + offsetX));
    const ty = Math.max(1, Math.min(state.height - 2, destY + offsetY));
    u.order = attackMove ? 'attack_move' : 'move';
    u.targetX = tx;
    u.targetY = ty;
    u.targetEntityId = null;
    u.path = findPath(state, u.x, u.y, tx, ty);
    u.pathCooldown = 0.25;
  });
}

export function commandUnitsGatherNode(
  state: GameState,
  unitIds: readonly number[],
  resourceNodeId: number
): void {
  const node = state.resources.find((r) => r.id === resourceNodeId && r.amount > 0);
  if (!node) return;
  const villagers = state.units.filter(
    (u) => unitIds.includes(u.id) && u.hp > 0 && u.type === 'villager'
  );
  for (const v of villagers) {
    if (v.carryType && v.carryType !== node.type) {
      v.carryAmount = 0;
      v.carryType = null;
    }
    v.order = 'gather';
    v.targetEntityId = node.id;
    v.lastResourceType = node.type;
    v.lastGatherPos = { gx: node.gx, gy: node.gy };
    const adj = findNearestWalkableAround(state, node.gx, node.gy, 1, 3);
    if (adj) {
      v.targetX = adj.gx + 0.5;
      v.targetY = adj.gy + 0.5;
      v.path = findPath(state, v.x, v.y, adj.gx, adj.gy);
    }
  }
}

export function commandUnitsBuildOrFarm(
  state: GameState,
  unitIds: readonly number[],
  buildingId: number
): void {
  const b = state.buildings.find((bld) => bld.id === buildingId && bld.hp > 0);
  if (!b) return;
  const villagers = state.units.filter(
    (u) => unitIds.includes(u.id) && u.hp > 0 && u.type === 'villager'
  );
  for (const v of villagers) {
    if (!b.completed || b.hp < b.maxHp) {
      v.order = 'build';
      v.targetEntityId = b.id;
      const adj = b.type === 'farm'
        ? { gx: b.gx, gy: b.gy }
        : findNearestWalkableAround(state, b.gx, b.gy, b.size, 3);
      if (adj) {
        v.targetX = adj.gx + 0.5;
        v.targetY = adj.gy + 0.5;
        v.path = findPath(state, v.x, v.y, adj.gx, adj.gy);
      }
    } else if (b.type === 'farm' && b.farmFoodRemaining > 0) {
      if (v.carryType && v.carryType !== 'food') {
        v.carryAmount = 0;
        v.carryType = null;
      }
      v.order = 'gather';
      v.targetEntityId = -b.id; // Negative ID convention denotes harvesting a Farm building
      v.lastResourceType = 'food';
      v.lastGatherPos = { gx: b.gx, gy: b.gy };
      v.targetX = b.gx + 1.0;
      v.targetY = b.gy + 1.0;
      v.path = findPath(state, v.x, v.y, b.gx + 1, b.gy + 1);
    }
  }
}

export function commandUnitsAttackUnit(
  state: GameState,
  unitIds: readonly number[],
  enemyUnitId: number
): void {
  const target = state.units.find((u) => u.id === enemyUnitId && u.hp > 0);
  if (!target) return;
  for (const u of state.units) {
    if (!unitIds.includes(u.id) || u.hp <= 0) continue;
    if (u.type === 'monk' && target.owner === u.owner) {
      u.order = 'heal';
      u.targetEntityId = target.id;
      continue;
    }
    if (target.owner === u.owner) continue;
    u.order = 'attack_unit';
    u.targetEntityId = target.id;
    u.path = findPath(state, u.x, u.y, target.x, target.y);
    u.pathCooldown = 0.4;
  }
}

export function commandUnitsAttackBuilding(
  state: GameState,
  unitIds: readonly number[],
  enemyBuildingId: number
): void {
  const target = state.buildings.find((b) => b.id === enemyBuildingId && b.hp > 0);
  if (!target) return;
  for (const u of state.units) {
    if (!unitIds.includes(u.id) || u.hp <= 0 || u.owner === target.owner) continue;
    if (u.type === 'monk') continue;
    u.order = 'attack_building';
    u.targetEntityId = target.id;
    const adj = findNearestWalkableAround(state, target.gx, target.gy, target.size, 4);
    if (adj) {
      u.path = findPath(state, u.x, u.y, adj.gx, adj.gy);
      u.pathCooldown = 0.5;
    }
  }
}

export function setUnitsStance(
  state: GameState,
  unitIds: readonly number[],
  stance: UnitStance
): void {
  for (const u of state.units) {
    if (unitIds.includes(u.id) && u.hp > 0) {
      u.stance = stance;
    }
  }
}

export function stopUnits(state: GameState, unitIds: readonly number[]): void {
  for (const u of state.units) {
    if (unitIds.includes(u.id) && u.hp > 0) {
      u.order = 'idle';
      u.targetEntityId = null;
      u.path = [];
    }
  }
}

export function placeBuildingFoundation(
  state: GameState,
  owner: PlayerId,
  type: BuildingType,
  gx: number,
  gy: number,
  builderUnitIds: readonly number[]
): BuildingEntity | null {
  const player = state.players[owner];
  const def = BUILDING_DEFS[type];
  if (!ageAtLeast(player.age, def.age)) return null;
  if (!canAfford(player.resources, def.cost)) return null;
  if (!canPlaceBuilding(state, type, gx, gy, owner)) return null;

  deductCost(player.resources, def.cost);
  const bStats = getEffectiveBuildingStats(type, player);

  const b: BuildingEntity = {
    id: state.nextEntityId++,
    owner,
    type,
    gx,
    gy,
    size: def.size,
    hp: Math.max(25, Math.round(bStats.maxHp * 0.12)),
    maxHp: bStats.maxHp,
    buildProgress: 0.05,
    completed: false,
    queue: [],
    rallyX: gx + def.size * 0.5 + (owner === 1 ? 2 : -2),
    rallyY: gy + def.size * 0.5 + (owner === 1 ? -2 : 2),
    attackCooldown: 0,
    farmFoodRemaining: type === 'farm' ? 325 : 0,
  };
  state.buildings.push(b);

  if (builderUnitIds.length > 0) {
    commandUnitsBuildOrFarm(state, builderUnitIds, b.id);
  }
  return b;
}

export function queueTrainUnit(
  state: GameState,
  buildingId: number,
  unitType: UnitType
): boolean {
  const b = state.buildings.find((bld) => bld.id === buildingId && bld.hp > 0 && bld.completed);
  if (!b || b.queue.length >= 6) return false;
  const player = state.players[b.owner];
  const uDef = UNIT_DEFS[unitType];
  if (!BUILDING_DEFS[b.type].trains.includes(unitType)) return false;
  if (!ageAtLeast(player.age, uDef.age)) return false;
  if (!canAfford(player.resources, uDef.cost)) return false;

  deductCost(player.resources, uDef.cost);
  b.queue.push({
    kind: 'unit',
    unitType,
    remainingTime: uDef.trainTime,
    totalTime: uDef.trainTime,
  });
  return true;
}

export function queueResearchTech(
  state: GameState,
  buildingId: number,
  techId: TechId
): boolean {
  const b = state.buildings.find((bld) => bld.id === buildingId && bld.hp > 0 && bld.completed);
  if (!b || b.queue.length >= 4) return false;
  if (!BUILDING_DEFS[b.type].researches.includes(techId)) return false;

  const check = checkTechAvailability(state, b.owner, techId);
  if (!check.available) return false;

  const tDef = TECH_DEFS[techId];
  deductCost(state.players[b.owner].resources, tDef.cost);
  b.queue.push({
    kind: 'tech',
    techId,
    remainingTime: tDef.researchTime,
    totalTime: tDef.researchTime,
  });
  return true;
}

export function cancelProductionItem(
  state: GameState,
  buildingId: number,
  queueIndex: number
): void {
  const b = state.buildings.find((bld) => bld.id === buildingId && bld.hp > 0);
  if (!b || queueIndex < 0 || queueIndex >= b.queue.length) return;
  const [removed] = b.queue.splice(queueIndex, 1);
  const bag = state.players[b.owner].resources;
  if (removed.kind === 'unit' && removed.unitType) {
    refundCost(bag, UNIT_DEFS[removed.unitType].cost);
  } else if (removed.kind === 'tech' && removed.techId) {
    refundCost(bag, TECH_DEFS[removed.techId].cost);
  }
}

export function marketTrade(
  state: GameState,
  owner: PlayerId,
  mode: 'buy' | 'sell',
  res: Exclude<ResourceType, 'gold'>
): boolean {
  const hasMarket = state.buildings.some(
    (b) => b.owner === owner && b.type === 'market' && b.completed && b.hp > 0
  );
  if (!hasMarket) return false;
  const bag = state.players[owner].resources;
  const buyPrice = res === 'stone' ? 145 : 125;
  const sellGold = res === 'stone' ? 95 : 75;
  if (mode === 'buy') {
    if (bag.gold < buyPrice) return false;
    bag.gold -= buyPrice;
    bag[res] += 100;
    return true;
  } else {
    if (bag[res] < 100) return false;
    bag[res] -= 100;
    bag.gold += sellGold;
    return true;
  }
}

export function findIdleVillagers(state: GameState, owner: PlayerId): UnitEntity[] {
  return state.units.filter(
    (u) => u.owner === owner && u.hp > 0 && u.type === 'villager' && u.order === 'idle'
  );
}
