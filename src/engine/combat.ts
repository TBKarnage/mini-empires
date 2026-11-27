import { BUILDING_DEFS, UNIT_DEFS } from './data';
import type {
  ArmorClass,
  BuildingType,
  PlayerState,
  TechId,
  UnitType,
} from './types';

function hasTech(researched: readonly TechId[], id: TechId): boolean {
  return researched.includes(id);
}

export function getUnitDisplayName(type: UnitType, researched: readonly TechId[]): string {
  const def = UNIT_DEFS[type];
  if (type === 'militia') {
    if (hasTech(researched, 'champion')) return 'Champion';
    if (hasTech(researched, 'man_at_arms')) return 'Man-at-Arms';
  }
  if (type === 'spearman' && hasTech(researched, 'pikeman')) return 'Pikeman';
  if (type === 'archer') {
    if (hasTech(researched, 'arbalest')) return 'Arbalest';
    if (hasTech(researched, 'crossbowman')) return 'Crossbowman';
  }
  if (type === 'knight' && hasTech(researched, 'paladin')) return 'Paladin';
  return def.name;
}

export interface EffectiveUnitStats {
  maxHp: number;
  speed: number;
  range: number;
  carryCap: number;
  attacks: Partial<Record<ArmorClass, number>>;
  armors: Partial<Record<ArmorClass, number>>;
}

export function getEffectiveUnitStats(
  type: UnitType,
  player: Pick<PlayerState, 'researched'>
): EffectiveUnitStats {
  const def = UNIT_DEFS[type];
  const r = player.researched;

  let maxHp = def.hp;
  let speed = def.speed;
  let range = def.range;
  let carryCap = 10;
  const attacks: Partial<Record<ArmorClass, number>> = { ...def.attacks };
  const armors: Partial<Record<ArmorClass, number>> = { ...def.armors };

  if (type === 'villager') {
    if (hasTech(r, 'loom')) {
      maxHp += 15;
      armors.melee = (armors.melee ?? 0) + 1;
      armors.pierce = (armors.pierce ?? 0) + 2;
    }
    if (hasTech(r, 'wheelbarrow')) {
      speed *= 1.15;
      carryCap = 15;
    }
    return { maxHp, speed, range, carryCap, attacks, armors };
  }

  // Unit line upgrades
  if (type === 'militia') {
    if (hasTech(r, 'man_at_arms')) {
      maxHp += 10;
      attacks.melee = (attacks.melee ?? 0) + 2;
    }
    if (hasTech(r, 'champion')) {
      maxHp += 25;
      attacks.melee = (attacks.melee ?? 0) + 5;
      attacks.building = (attacks.building ?? 0) + 2;
      armors.melee = (armors.melee ?? 0) + 1;
    }
  } else if (type === 'spearman' && hasTech(r, 'pikeman')) {
    maxHp += 15;
    attacks.melee = (attacks.melee ?? 0) + 1;
    attacks.cavalry = (attacks.cavalry ?? 0) + 7;
  } else if (type === 'archer') {
    if (hasTech(r, 'crossbowman')) {
      maxHp += 5;
      attacks.pierce = (attacks.pierce ?? 0) + 1;
      range += 0.5;
    }
    if (hasTech(r, 'arbalest')) {
      maxHp += 8;
      attacks.pierce = (attacks.pierce ?? 0) + 2;
    }
  } else if (type === 'knight' && hasTech(r, 'paladin')) {
    maxHp += 50;
    attacks.melee = (attacks.melee ?? 0) + 4;
    armors.pierce = (armors.pierce ?? 0) + 1;
  }

  // Blacksmith melee / armor upgrades for Infantry & Cavalry
  const isMeleeSoldier =
    type === 'militia' || type === 'spearman' || type === 'scout' || type === 'knight';
  if (isMeleeSoldier) {
    if (hasTech(r, 'forging')) attacks.melee = (attacks.melee ?? 0) + 1;
    if (hasTech(r, 'iron_casting')) attacks.melee = (attacks.melee ?? 0) + 1;
    if (hasTech(r, 'scale_mail')) {
      armors.melee = (armors.melee ?? 0) + 1;
      armors.pierce = (armors.pierce ?? 0) + 1;
    }
    if (hasTech(r, 'chain_mail')) {
      armors.melee = (armors.melee ?? 0) + 1;
      armors.pierce = (armors.pierce ?? 0) + 1;
    }
  }

  // Blacksmith archer & ranged upgrades
  const isFootRanged = type === 'archer' || type === 'skirmisher';
  if (isFootRanged) {
    if (hasTech(r, 'fletching')) {
      attacks.pierce = (attacks.pierce ?? 0) + 1;
      range += 1.0;
    }
    if (hasTech(r, 'bodkin_arrow')) {
      attacks.pierce = (attacks.pierce ?? 0) + 1;
      range += 1.0;
    }
    if (hasTech(r, 'padded_archer_armor')) {
      armors.melee = (armors.melee ?? 0) + 1;
      armors.pierce = (armors.pierce ?? 0) + 1;
    }
  }

  if (hasTech(r, 'chemistry')) {
    if (isFootRanged || type === 'trebuchet') {
      attacks.pierce = (attacks.pierce ?? 0) + 2;
    } else if (type === 'mangonel') {
      attacks.melee = (attacks.melee ?? 0) + 4;
    }
  }

  return { maxHp, speed, range, carryCap, attacks, armors };
}

export function getEffectiveBuildingStats(
  type: BuildingType,
  player: Pick<PlayerState, 'researched'>
): {
  maxHp: number;
  armors: Partial<Record<ArmorClass, number>>;
  arrowDamage: number;
  arrowRange: number;
} {
  const def = BUILDING_DEFS[type];
  const r = player.researched;
  const masonryMult = hasTech(r, 'masonry') ? 1.2 : 1.0;
  const maxHp = Math.round(def.hp * masonryMult);
  const bonusArmor = hasTech(r, 'masonry') ? 1 : 0;

  const armors: Partial<Record<ArmorClass, number>> = {
    melee: (type === 'stone_wall' || type === 'castle' ? 5 : 2) + bonusArmor,
    pierce: (type === 'stone_wall' || type === 'castle' ? 8 : 5) + bonusArmor,
    building: 0,
  };

  let arrowDamage = def.firesArrows?.pierceDamage ?? 0;
  let arrowRange = def.firesArrows?.range ?? 0;
  if (def.firesArrows) {
    if (hasTech(r, 'fletching')) {
      arrowDamage += 1;
      arrowRange += 1;
    }
    if (hasTech(r, 'bodkin_arrow')) {
      arrowDamage += 1;
      arrowRange += 1;
    }
    if (hasTech(r, 'chemistry')) {
      arrowDamage += 2;
    }
  }

  return { maxHp, armors, arrowDamage, arrowRange };
}

/**
 * Exact AoE2 Armor-Class + Elevation Damage Formula (Blueprint Section 3.3 & 2.2):
 * Total Damage = max(1, sum_i max(0, Attack_i - Armor_i)) * ElevationMultiplier
 * ElevationMultiplier: 1.25 if attackerElevation > targetElevation, 0.75 if <, else 1.0
 */
export function computeArmorClassDamage(
  attacks: Partial<Record<ArmorClass, number>>,
  targetArmors: Partial<Record<ArmorClass, number>>,
  attackerElevation = 0,
  targetElevation = 0
): { damage: number; elevationBonus: 'high' | 'low' | 'even' } {
  let sum = 0;
  const classes = Object.keys(attacks) as ArmorClass[];
  for (const cls of classes) {
    const atk = attacks[cls];
    if (atk === undefined || atk <= 0) continue;
    // Only apply bonus class damage (e.g. cavalry, archer, building) if target actually possesses that armor class
    if (cls !== 'melee' && cls !== 'pierce' && targetArmors[cls] === undefined) {
      continue;
    }
    const arm = targetArmors[cls] ?? 0;
    sum += Math.max(0, atk - arm);
  }

  const baseDamage = Math.max(1, sum);
  let mult = 1.0;
  let elevationBonus: 'high' | 'low' | 'even' = 'even';
  if (attackerElevation > targetElevation) {
    mult = 1.25;
    elevationBonus = 'high';
  } else if (attackerElevation < targetElevation) {
    mult = 0.75;
    elevationBonus = 'low';
  }

  return {
    damage: Math.max(1, Math.round(baseDamage * mult)),
    elevationBonus,
  };
}
