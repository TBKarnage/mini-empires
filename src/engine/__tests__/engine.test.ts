import { describe, expect, it } from 'vitest';
import { computeArmorClassDamage, getEffectiveUnitStats } from '../combat';
import {
  checkTechAvailability,
  commandUnitsGatherNode,
  placeBuildingFoundation,
  queueResearchTech,
  queueTrainUnit,
} from '../commands';
import { UNIT_DEFS } from '../data';
import { gridToWorld, screenToGrid, worldToGrid } from '../isoMath';
import { createNewGameState } from '../mapGen';
import { findPath } from '../pathfinding';
import { stepSimulation } from '../simulation';

describe('Mini Empires RTS Engine', () => {
  it('accurately converts 2:1 dimetric isometric coordinates back and forth', () => {
    const { wx, wy } = gridToWorld(14.5, 27.25, 0);
    const back = worldToGrid(wx, wy);
    expect(back.gx).toBeCloseTo(14.5, 4);
    expect(back.gy).toBeCloseTo(27.25, 4);

    const cam = { x: wx, y: wy, zoom: 1.2 };
    const picked = screenToGrid(400, 300, cam, 800, 600);
    expect(picked.gx).toBeCloseTo(14.5, 3);
    expect(picked.gy).toBeCloseTo(27.25, 3);
  });

  it('implements exact AoE2 armor-class counter formula and elevation bonus', () => {
    // Blueprint Section 3.3 example: Spearman (3 melee + 15 anti-cavalry) vs Scout (0 melee, 0 cavalry) = 18
    const spear = UNIT_DEFS.spearman;
    const scout = UNIT_DEFS.scout;
    const res = computeArmorClassDamage(spear.attacks, scout.armors, 0, 0);
    expect(res.damage).toBe(18);
    expect(res.elevationBonus).toBe('even');

    // Spearman vs Militia (has infantry armor class, NOT cavalry armor class -> no +15 bonus!)
    const militia = UNIT_DEFS.militia;
    const vsInfantry = computeArmorClassDamage(spear.attacks, militia.armors, 0, 0);
    expect(vsInfantry.damage).toBe(2); // 3 melee - 1 melee armor = 2

    // High ground (+25%) and uphill (-25%) modifiers
    const highGround = computeArmorClassDamage({ melee: 12 }, { melee: 0 }, 2, 0);
    expect(highGround.damage).toBe(15);
    expect(highGround.elevationBonus).toBe('high');

    const uphill = computeArmorClassDamage({ melee: 12 }, { melee: 0 }, 0, 2);
    expect(uphill.damage).toBe(9);
    expect(uphill.elevationBonus).toBe('low');
  });

  it('generates balanced skirmish state with Fog of War and valid A* paths', () => {
    const state = createNewGameState({
      seed: 42,
      difficulty: 'normal',
      mapTheme: 'green_valley',
    });

    expect(state.players[1].age).toBe('dark');
    expect(state.players[2].age).toBe('dark');
    expect(state.units.filter((u) => u.owner === 1 && u.type === 'villager').length).toBe(4);
    expect(state.buildings.some((b) => b.owner === 1 && b.type === 'town_center')).toBe(true);

    // Player 1 base is visible (fog = 2), far corner is unexplored (fog = 0)
    const tc = state.buildings.find((b) => b.owner === 1 && b.type === 'town_center')!;
    expect(state.tiles[tc.gy * state.width + tc.gx].fog).toBe(2);
    expect(state.tiles[1 * state.width + (state.width - 2)].fog).toBe(0);

    // A* finds a multi-step walkable path across the valley
    const v = state.units.find((u) => u.owner === 1 && u.type === 'villager')!;
    const path = findPath(state, v.x, v.y, v.x + 5, v.y - 4);
    expect(path.length).toBeGreaterThan(0);
  });

  it('supports villager gathering, building construction, and Feudal Age advancement', () => {
    const state = createNewGameState({
      seed: 99,
      difficulty: 'easy',
      fastStart: true,
    });

    const p1 = state.players[1];
    p1.resources.food = 900;
    p1.resources.wood = 600;

    // Fast start begins with 1 Barracks (1 Dark Age qualifying building); need 2 for Feudal Age
    expect(checkTechAvailability(state, 1, 'age_feudal').available).toBe(false);

    const villagers = state.units.filter((u) => u.owner === 1 && u.type === 'villager');
    const mill = placeBuildingFoundation(state, 1, 'mill', 16, 44, [villagers[0].id]);
    expect(mill).not.toBeNull();

    // Advance simulation until the Mill completes
    for (let i = 0; i < 160; i++) {
      stepSimulation(state, 0.2, false, []);
    }
    expect(mill!.completed).toBe(true);

    // Now 2 distinct Dark Age buildings exist (Barracks + Mill), so Feudal Age unlocks!
    expect(checkTechAvailability(state, 1, 'age_feudal').available).toBe(true);
    const tc = state.buildings.find((b) => b.owner === 1 && b.type === 'town_center')!;
    expect(queueResearchTech(state, tc.id, 'age_feudal')).toBe(true);

    // Gather berries with another villager while Feudal Age researches
    const berry = state.resources.find((r) => r.subKind === 'berries')!;
    commandUnitsGatherNode(state, [villagers[1].id], berry.id);

    for (let i = 0; i < 140; i++) {
      stepSimulation(state, 0.25, false, []);
    }

    expect(state.players[1].age).toBe('feudal');
    expect(state.players[1].stats.foodGathered).toBeGreaterThan(0);

    // Train Spearman in Feudal Age and verify tech modifiers
    const barracks = state.buildings.find((b) => b.owner === 1 && b.type === 'barracks')!;
    expect(queueTrainUnit(state, barracks.id, 'spearman')).toBe(true);

    state.players[1].researched.push('forging', 'pikeman');
    const upgSpear = getEffectiveUnitStats('spearman', state.players[1]);
    expect(upgSpear.attacks.cavalry).toBe(22);
    expect(upgSpear.attacks.melee).toBe(5);
  });

  it('keeps Easy AI relaxed with a grace period and small military cap', () => {
    const state = createNewGameState({
      seed: 123,
      difficulty: 'easy',
      mapTheme: 'green_valley',
      fastStart: false,
    });

    // Easy AI starts with 1 fewer villager and leaner stockpile
    expect(state.units.filter((u) => u.owner === 2 && u.type === 'villager').length).toBe(3);
    expect(state.players[2].resources.food).toBeLessThan(state.players[1].resources.food);

    // Simulate 3 full minutes (180 seconds)
    for (let i = 0; i < 720; i++) {
      stepSimulation(state, 0.25, false, []);
    }

    const aiMilAt3Min = state.units.filter((u) => u.owner === 2 && u.type !== 'villager');
    expect(state.ai.waveCount).toBe(0);
    expect(aiMilAt3Min.length).toBeLessThanOrEqual(4);
    expect(state.players[2].age).toBe('dark');

    // Simulate up to 6 minutes total (360 seconds)
    for (let i = 0; i < 720; i++) {
      stepSimulation(state, 0.25, false, []);
    }

    const aiMilAt6Min = state.units.filter((u) => u.owner === 2 && u.type !== 'villager');
    expect(aiMilAt6Min.length).toBeLessThanOrEqual(6);
    expect(state.status).toBe('playing');
  });
});
