import {
  checkTechAvailability,
  commandUnitsBuildOrFarm,
  commandUnitsGatherNode,
  commandUnitsMove,
  placeBuildingFoundation,
  queueResearchTech,
  queueTrainUnit,
} from './commands';
import { BUILDING_DEFS } from './data';
import { canPlaceBuilding } from './pathfinding';
import type { BuildingEntity, BuildingType, GameState, ResourceType, TechId, UnitType } from './types';

function findBuildSpotNear(
  state: GameState,
  type: BuildingType,
  cx: number,
  cy: number
): { gx: number; gy: number } | null {
  for (let r = 3; r <= 13; r += 1) {
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        if (Math.abs(dx) < r - 1 && Math.abs(dy) < r - 1) continue;
        const gx = Math.round(cx + dx);
        const gy = Math.round(cy + dy);
        if (canPlaceBuilding(state, type, gx, gy, 2)) {
          return { gx, gy };
        }
      }
    }
  }
  return null;
}

export function updateAI(state: GameState, dt: number): void {
  const ai = state.ai;
  const aiPlayer = state.players[2];
  ai.decisionTimer -= dt;
  ai.attackTimer -= dt;

  if (ai.decisionTimer > 0) return;

  // Decision cadence scales with difficulty
  ai.decisionTimer =
    state.difficulty === 'hard' ? 1.8 : state.difficulty === 'normal' ? 3.0 : 4.8;

  // Subtle economy trickle on Hard, slight restraint on Easy
  if (state.difficulty === 'hard') {
    aiPlayer.resources.food += 6;
    aiPlayer.resources.wood += 6;
    aiPlayer.resources.gold += 3;
  }

  const aiBuildings = state.buildings.filter((b) => b.owner === 2 && b.hp > 0);
  const aiUnits = state.units.filter((u) => u.owner === 2 && u.hp > 0);
  const tc = aiBuildings.find((b) => b.type === 'town_center' && b.completed);
  const baseCenter = tc
    ? { gx: tc.gx + 1, gy: tc.gy + 1 }
    : aiBuildings[0]
      ? { gx: aiBuildings[0].gx, gy: aiBuildings[0].gy }
      : { gx: 43, gy: 11 };

  const villagers = aiUnits.filter((u) => u.type === 'villager');
  const maxVillagers =
    state.difficulty === 'hard' ? 22 : state.difficulty === 'normal' ? 16 : 10;

  // 1. Finish any incomplete AI buildings if no villager is building them
  for (const b of aiBuildings) {
    if (!b.completed) {
      const hasBuilder = villagers.some((v) => v.order === 'build' && v.targetEntityId === b.id);
      if (!hasBuilder && villagers.length > 0) {
        const helper = villagers.find((v) => v.order === 'idle') ?? villagers[0];
        commandUnitsBuildOrFarm(state, [helper.id], b.id);
      }
    }
  }

  // 2. Assign idle villagers to balanced resource gathering (Food, Wood, Gold, Stone)
  const idleVillagers = villagers.filter((v) => v.order === 'idle');
  for (const v of idleVillagers) {
    const counts: Record<ResourceType, number> = { food: 0, wood: 0, gold: 0, stone: 0 };
    for (const other of villagers) {
      if (other.order === 'gather' && other.lastResourceType) {
        counts[other.lastResourceType]++;
      }
    }

    let desired: ResourceType = 'food';
    if (counts.food <= counts.wood) desired = 'food';
    else if (counts.wood <= counts.gold + 2) desired = 'wood';
    else if (counts.gold <= counts.stone + 1) desired = 'gold';
    else desired = 'stone';

    // Prefer an unworked completed AI Farm if desired is food
    if (desired === 'food') {
      const freeFarm = aiBuildings.find(
        (b) =>
          b.type === 'farm' &&
          b.completed &&
          b.farmFoodRemaining > 0 &&
          !villagers.some((vil) => vil.order === 'gather' && vil.targetEntityId === -b.id)
      );
      if (freeFarm) {
        commandUnitsBuildOrFarm(state, [v.id], freeFarm.id);
        continue;
      }
    }

    // Find closest matching natural resource node
    let bestNode = null;
    let bestDist = Infinity;
    for (const r of state.resources) {
      if (r.amount <= 0 || r.type !== desired) continue;
      const d = Math.hypot(r.gx - baseCenter.gx, r.gy - baseCenter.gy);
      if (d < bestDist) {
        bestDist = d;
        bestNode = r;
      }
    }
    // Fallback to any nearby resource if desired ran dry
    if (!bestNode) {
      for (const r of state.resources) {
        if (r.amount <= 0) continue;
        const d = Math.hypot(r.gx - baseCenter.gx, r.gy - baseCenter.gy);
        if (d < bestDist) {
          bestDist = d;
          bestNode = r;
        }
      }
    }
    if (bestNode) {
      commandUnitsGatherNode(state, [v.id], bestNode.id);
    }
  }

  // Helper to check if AI already owns or is constructing a building type
  const countBuilding = (type: BuildingType) =>
    aiBuildings.filter((b) => b.type === type).length;

  const tryBuild = (type: BuildingType): BuildingEntity | null => {
    if (villagers.length === 0) return null;
    const spot = findBuildSpotNear(state, type, baseCenter.gx, baseCenter.gy);
    if (!spot) return null;
    const builder = villagers.find((v) => v.order === 'idle') ?? villagers[0];
    return placeBuildingFoundation(state, 2, type, spot.gx, spot.gy, [builder.id]);
  };

  // 3. Build Houses ahead of pop cap
  const pendingHouses = aiBuildings.filter((b) => b.type === 'house' && !b.completed).length;
  if (aiPlayer.popCap < 95 && aiPlayer.popUsed + 3 >= aiPlayer.popCap && pendingHouses === 0) {
    tryBuild('house');
  }

  // 4. Scripted AoE2 Build Order per Age
  if (countBuilding('lumber_camp') === 0) tryBuild('lumber_camp');
  else if (countBuilding('mill') === 0) tryBuild('mill');
  else if (countBuilding('barracks') === 0) tryBuild('barracks');
  else if (countBuilding('mining_camp') === 0 && villagers.length >= 6) tryBuild('mining_camp');
  else if (countBuilding('farm') < Math.min(6, Math.floor(villagers.length / 2.5))) {
    tryBuild('farm');
  }

  if (aiPlayer.age !== 'dark') {
    if (countBuilding('archery_range') === 0) tryBuild('archery_range');
    else if (countBuilding('stable') === 0) tryBuild('stable');
    else if (countBuilding('blacksmith') === 0) tryBuild('blacksmith');
    else if (state.difficulty !== 'easy' && countBuilding('watch_tower') < 1) {
      tryBuild('watch_tower');
    }
  }

  if (aiPlayer.age === 'castle' || aiPlayer.age === 'imperial') {
    if (countBuilding('siege_workshop') === 0) tryBuild('siege_workshop');
    else if (countBuilding('monastery') === 0 && state.difficulty !== 'easy') tryBuild('monastery');
    else if (countBuilding('university') === 0 && state.difficulty === 'hard') tryBuild('university');
    else if (countBuilding('castle') === 0 && aiPlayer.resources.stone >= 650) tryBuild('castle');
  }

  // 5. Town Center Age Advancement & Villager Training
  if (tc && tc.queue.length < 2) {
    const ageTech: TechId | null =
      aiPlayer.age === 'dark'
        ? 'age_feudal'
        : aiPlayer.age === 'feudal' && state.difficulty !== 'easy'
          ? 'age_castle'
          : aiPlayer.age === 'castle' && state.difficulty === 'hard'
            ? 'age_imperial'
            : null;

    if (ageTech && checkTechAvailability(state, 2, ageTech).available) {
      queueResearchTech(state, tc.id, ageTech);
    } else if (villagers.length < maxVillagers && aiPlayer.popUsed < aiPlayer.popCap) {
      queueTrainUnit(state, tc.id, 'villager');
    }
  }

  // 6. Research Blacksmith / Military upgrades on Normal & Hard
  if (state.difficulty !== 'easy') {
    const priorityTechs: TechId[] = [
      'forging',
      'fletching',
      'scale_mail',
      'man_at_arms',
      'pikeman',
      'crossbowman',
      'iron_casting',
      'bodkin_arrow',
      'paladin',
      'champion',
    ];
    for (const b of aiBuildings) {
      if (!b.completed || b.queue.length > 0) continue;
      const researches = BUILDING_DEFS[b.type].researches;
      for (const tid of priorityTechs) {
        if (researches.includes(tid) && checkTechAvailability(state, 2, tid).available) {
          queueResearchTech(state, b.id, tid);
          break;
        }
      }
    }
  }

  // 7. Train Counter-Aware Military Army
  const maxMilitary =
    state.difficulty === 'hard' ? 32 : state.difficulty === 'normal' ? 18 : 9;
  const militaryUnits = aiUnits.filter((u) => u.type !== 'villager');

  if (militaryUnits.length < maxMilitary && aiPlayer.popUsed < aiPlayer.popCap) {
    // Inspect Player 1 composition to pick counters on Normal/Hard
    const p1Units = state.units.filter((u) => u.owner === 1 && u.hp > 0);
    const p1Cav = p1Units.filter((u) => u.type === 'scout' || u.type === 'knight').length;
    const p1Archers = p1Units.filter((u) => u.type === 'archer').length;

    for (const b of aiBuildings) {
      if (!b.completed || b.type === 'town_center' || b.queue.length >= 2) continue;
      const trainable = BUILDING_DEFS[b.type].trains;
      if (trainable.length === 0) continue;

      let pick: UnitType = trainable[0];
      if (b.type === 'barracks') {
        pick = p1Cav >= 3 && aiPlayer.age !== 'dark' ? 'spearman' : 'militia';
      } else if (b.type === 'archery_range') {
        pick = p1Archers >= 4 ? 'skirmisher' : 'archer';
      } else if (b.type === 'stable') {
        pick = aiPlayer.age === 'castle' || aiPlayer.age === 'imperial' ? 'knight' : 'scout';
      } else if (b.type === 'castle') {
        pick = aiPlayer.age === 'imperial' ? 'trebuchet' : 'knight';
      }
      queueTrainUnit(state, b.id, pick);
    }
  }

  // 8. Launch Timed Attack Waves toward Player 1
  const waveThreshold =
    state.difficulty === 'hard' ? 7 : state.difficulty === 'normal' ? 5 : 4;
  if (ai.attackTimer <= 0 && militaryUnits.length >= waveThreshold) {
    ai.waveCount++;
    ai.attackTimer =
      state.difficulty === 'hard' ? 68 : state.difficulty === 'normal' ? 95 : 135;

    const p1Targets = state.buildings.filter((b) => b.owner === 1 && b.hp > 0);
    const targetBld =
      p1Targets.find((b) => b.type === 'town_center') ?? p1Targets[0];
    const dest = targetBld
      ? { x: targetBld.gx + 1, y: targetBld.gy + 1 }
      : { x: 11, y: 43 };

    const attackers = militaryUnits
      .filter((u) => u.order === 'idle' || u.order === 'move')
      .map((u) => u.id);
    if (attackers.length > 0) {
      commandUnitsMove(state, attackers, dest.x, dest.y, true);
    }
  }
}
