import { BUILDING_DEFS, UNIT_DEFS } from './data';
import { updateFogOfWar } from './fogOfWar';
import { createSeededRng } from './isoMath';
import type {
  BuildingEntity,
  BuildingType,
  DifficultyId,
  GameState,
  MapThemeId,
  PlayerId,
  PlayerState,
  ResourceNode,
  ResourceType,
  TileData,
  UnitEntity,
  UnitType,
} from './types';

const MAP_SIZE = 56;

function createEmptyPlayer(
  id: PlayerId,
  name: string,
  color: string,
  fastStart: boolean,
  difficulty: DifficultyId
): PlayerState {
  const isEasyAi = id === 2 && difficulty === 'easy';
  const resources = isEasyAi
    ? fastStart
      ? { food: 480, wood: 480, gold: 240, stone: 200 }
      : { food: 180, wood: 180, gold: 80, stone: 100 }
    : fastStart
      ? { food: 650, wood: 650, gold: 350, stone: 300 }
      : { food: 250, wood: 250, gold: 120, stone: 200 };
  return {
    id,
    name,
    color,
    age: 'dark',
    resources,
    researched: [],
    popUsed: 0,
    popCap: 0,
    stats: {
      foodGathered: 0,
      woodGathered: 0,
      goldGathered: 0,
      stoneGathered: 0,
      unitsTrained: 0,
      unitsLost: 0,
      enemiesDefeated: 0,
      buildingsBuilt: 0,
      buildingsRazed: 0,
      feudalTimeSec: null,
      castleTimeSec: null,
      imperialTimeSec: null,
    },
  };
}

export function recalcPlayerPop(state: GameState, playerId: PlayerId): void {
  let popUsed = 0;
  let popCap = 0;
  for (const u of state.units) {
    if (u.owner === playerId && u.hp > 0) {
      popUsed += UNIT_DEFS[u.type].popCost;
    }
  }
  for (const b of state.buildings) {
    if (b.owner === playerId && b.hp > 0 && b.completed) {
      popCap += BUILDING_DEFS[b.type].popProvided;
    }
  }
  state.players[playerId].popUsed = popUsed;
  state.players[playerId].popCap = Math.min(100, popCap);
}

export interface CreateGameOptions {
  seed?: number;
  difficulty: DifficultyId;
  mapTheme?: MapThemeId;
  fastStart?: boolean;
  revealFog?: boolean;
}

export function createNewGameState(opts: CreateGameOptions): GameState {
  const seed = opts.seed ?? ((Date.now() & 0x7fffffff) || 1337);
  const rng = createSeededRng(seed);
  const mapTheme = opts.mapTheme ?? 'green_valley';
  const fastStart = Boolean(opts.fastStart);
  const width = MAP_SIZE;
  const height = MAP_SIZE;

  const tiles: TileData[] = new Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      tiles[y * width + x] = {
        terrain: 'grass',
        elevation: 0,
        fog: 0,
        variant: Math.floor(rng() * 4),
      };
    }
  }

  // Player 1 base at (11, 43) [South-West], Player 2 AI base at (43, 11) [North-East]
  const p1Center = { gx: 11, gy: 43 };
  const p2Center = { gx: 43, gy: 11 };

  const distToBases = (x: number, y: number) =>
    Math.min(Math.hypot(x - p1Center.gx, y - p1Center.gy), Math.hypot(x - p2Center.gx, y - p2Center.gy));

  // Theme terrain sculpting: River / Highlands / Gold Rush Center
  if (mapTheme === 'green_valley' || mapTheme === 'highland_river') {
    const riverWidth = mapTheme === 'highland_river' ? 2.4 : 1.9;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (distToBases(x, y) < 12) continue;
        // Diagonal river running from (6,6) to (50,50) with gentle sine bend
        const diag = (x - y) + Math.sin((x + y) * 0.14) * 3.2;
        const along = x + y;
        if (Math.abs(diag) <= riverWidth) {
          // Two wide walkable shallows crossings at 1/3 and 2/3 along the map, plus middle island in highland
          const isFord1 = Math.abs(along - 38) <= 3.5;
          const isFord2 = Math.abs(along - 74) <= 3.5;
          const isCenterFord = Math.abs(along - 56) <= 2.8;
          const t = tiles[y * width + x];
          if (isFord1 || isFord2 || isCenterFord) {
            t.terrain = 'shallows';
          } else {
            t.terrain = 'water';
          }
        } else if (Math.abs(diag) <= riverWidth + 1.3) {
          tiles[y * width + x].terrain = 'sand';
        }
      }
    }
  } else if (mapTheme === 'gold_rush') {
    // Central golden plateau surrounded by sandy ring & small oasis ponds
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dCenter = Math.hypot(x - 28, y - 28);
        const t = tiles[y * width + x];
        if (dCenter < 7.5) {
          t.terrain = 'dirt';
          t.elevation = dCenter < 4.5 ? 2 : 1;
        } else if (dCenter < 10) {
          t.terrain = 'sand';
        }
      }
    }
  }

  // Sculpt strategic gently-sloped hills (stepped 1 -> 2 so units can walk up!)
  const hills =
    mapTheme === 'highland_river'
      ? [
          { cx: 20, cy: 16, r: 6 },
          { cx: 36, cy: 40, r: 6 },
          { cx: 14, cy: 26, r: 5 },
          { cx: 42, cy: 30, r: 5 },
        ]
      : [
          { cx: 21, cy: 19, r: 5 },
          { cx: 35, cy: 37, r: 5 },
        ];

  for (const h of hills) {
    for (let y = h.cy - h.r; y <= h.cy + h.r; y++) {
      for (let x = h.cx - h.r; x <= h.cx + h.r; x++) {
        if (x < 2 || y < 2 || x >= width - 2 || y >= height - 2) continue;
        if (distToBases(x, y) < 10) continue;
        const t = tiles[y * width + x];
        if (t.terrain === 'water' || t.terrain === 'shallows') continue;
        const d = Math.hypot(x - h.cx, y - h.cy);
        if (d <= h.r * 0.48) {
          t.elevation = Math.max(t.elevation, 2);
        } else if (d <= h.r) {
          t.elevation = Math.max(t.elevation, 1);
        }
      }
    }
  }

  // Add subtle dirt patches around both Town Centers for authentic AoE2 settlement look
  for (const center of [p1Center, p2Center]) {
    for (let dy = -4; dy <= 5; dy++) {
      for (let dx = -4; dx <= 5; dx++) {
        const tx = center.gx + dx;
        const ty = center.gy + dy;
        if (tx >= 0 && ty >= 0 && tx < width && ty < height) {
          if (Math.hypot(dx - 0.5, dy - 0.5) < 4.3) {
            tiles[ty * width + tx].terrain = 'dirt';
            tiles[ty * width + tx].elevation = 0;
          }
        }
      }
    }
  }

  let nextEntityId = 1;
  const resources: ResourceNode[] = [];
  const buildings: BuildingEntity[] = [];
  const units: UnitEntity[] = [];

  const occupied = new Set<string>();
  const keyOf = (gx: number, gy: number) => `${gx},${gy}`;

  const markFootprint = (gx: number, gy: number, size: number) => {
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        occupied.add(keyOf(gx + dx, gy + dy));
      }
    }
  };

  const spawnBuilding = (owner: PlayerId, type: BuildingType, gx: number, gy: number) => {
    const def = BUILDING_DEFS[type];
    const b: BuildingEntity = {
      id: nextEntityId++,
      owner,
      type,
      gx,
      gy,
      size: def.size,
      hp: def.hp,
      maxHp: def.hp,
      buildProgress: 1,
      completed: true,
      queue: [],
      rallyX: gx + def.size * 0.5 + (owner === 1 ? 2.5 : -2.5),
      rallyY: gy + def.size * 0.5 + (owner === 1 ? -2.5 : 2.5),
      attackCooldown: 0,
      farmFoodRemaining: type === 'farm' ? 325 : 0,
    };
    buildings.push(b);
    markFootprint(gx, gy, def.size);
    return b;
  };

  const spawnUnit = (owner: PlayerId, type: UnitType, x: number, y: number) => {
    const def = UNIT_DEFS[type];
    const u: UnitEntity = {
      id: nextEntityId++,
      owner,
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      facing: owner === 1 ? -Math.PI / 4 : (3 * Math.PI) / 4,
      hp: def.hp,
      maxHp: def.hp,
      stance: type === 'villager' ? 'defensive' : 'aggressive',
      order: 'idle',
      targetX: x,
      targetY: y,
      targetEntityId: null,
      path: [],
      pathCooldown: 0,
      attackCooldown: 0,
      gatherTimer: 0,
      carryType: null,
      carryAmount: 0,
      lastResourceType: null,
      lastGatherPos: null,
      animTime: rng() * 5,
    };
    units.push(u);
    return u;
  };

  const addResourceCluster = (
    cx: number,
    cy: number,
    type: ResourceType,
    subKind: ResourceNode['subKind'],
    count: number,
    amountPerNode: number,
    spread = 2.4
  ) => {
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < count * 12) {
      attempts++;
      const angle = rng() * Math.PI * 2;
      const dist = rng() * spread;
      const gx = Math.round(cx + Math.cos(angle) * dist);
      const gy = Math.round(cy + Math.sin(angle) * dist);
      if (gx < 1 || gy < 1 || gx >= width - 1 || gy >= height - 1) continue;
      if (occupied.has(keyOf(gx, gy))) continue;
      const tile = tiles[gy * width + gx];
      if (tile.terrain === 'water' || tile.terrain === 'shallows') continue;
      occupied.add(keyOf(gx, gy));
      resources.push({
        id: nextEntityId++,
        type,
        subKind,
        gx,
        gy,
        amount: amountPerNode,
        maxAmount: amountPerNode,
        shakeTimer: 0,
      });
      placed++;
    }
  };

  // Spawn symmetrical starting settlements + local resources for Player 1 & Player 2
  const setupBase = (owner: PlayerId, c: { gx: number; gy: number }, dir: number) => {
    // Town Center (3x3)
    spawnBuilding(owner, 'town_center', c.gx - 1, c.gy - 1);
    // Starting House (2x2)
    spawnBuilding(owner, 'house', c.gx - 4 * dir, c.gy + 2 * dir);
    if (fastStart) {
      spawnBuilding(owner, 'house', c.gx - 4 * dir, c.gy - 1 * dir);
      spawnBuilding(owner, 'barracks', c.gx + 3 * dir, c.gy - 3 * dir);
    }

    // Reserve clean apron around Town Center
    markFootprint(c.gx - 2, c.gy - 2, 5);

    // Starting Villagers + Scout Cavalry
    const baseVilCount = fastStart ? 6 : 4;
    const vilCount = owner === 2 && opts.difficulty === 'easy' ? baseVilCount - 1 : baseVilCount;
    for (let i = 0; i < vilCount; i++) {
      const angle = (i / vilCount) * Math.PI * 2;
      spawnUnit(owner, 'villager', c.gx + 0.5 + Math.cos(angle) * 2.7, c.gy + 0.5 + Math.sin(angle) * 2.7);
    }
    spawnUnit(owner, 'scout', c.gx + 3.2 * dir, c.gy - 1.2 * dir);

    // Nearby Foraging Bushes (6 bushes x 125 food)
    addResourceCluster(c.gx - 5 * dir, c.gy - 3 * dir, 'food', 'berries', 6, 130, 1.8);
    // Nearby Deer Herd (4 deer x 140 food)
    addResourceCluster(c.gx + 5 * dir, c.gy + 4 * dir, 'food', 'deer', 4, 140, 1.7);
    // Two Nearby Woodlines (Oak & Pine)
    addResourceCluster(c.gx - 7 * dir, c.gy + 3 * dir, 'wood', 'tree_oak', 18, 110, 3.0);
    addResourceCluster(c.gx + 2 * dir, c.gy + 7 * dir, 'wood', 'tree_pine', 18, 110, 3.0);
    // Starting Gold Mine (7 tiles x 250 gold)
    addResourceCluster(c.gx + 7 * dir, c.gy - 2 * dir, 'gold', 'gold_mine', 7, 260, 1.8);
    // Starting Stone Quarry (5 tiles x 220 stone)
    addResourceCluster(c.gx - 2 * dir, c.gy - 7 * dir, 'stone', 'stone_mine', 5, 220, 1.6);
  };

  setupBase(1, p1Center, 1);
  setupBase(2, p2Center, -1);

  // Neutral expansion Gold, Stone, Berries & Forests across the map
  if (mapTheme === 'gold_rush') {
    addResourceCluster(28, 28, 'gold', 'gold_mine', 18, 320, 3.4);
    addResourceCluster(24, 32, 'stone', 'stone_mine', 7, 250, 1.8);
    addResourceCluster(32, 24, 'stone', 'stone_mine', 7, 250, 1.8);
  } else {
    addResourceCluster(20, 20, 'gold', 'gold_mine', 8, 280, 2.0);
    addResourceCluster(36, 36, 'gold', 'gold_mine', 8, 280, 2.0);
    addResourceCluster(16, 14, 'stone', 'stone_mine', 6, 240, 1.8);
    addResourceCluster(40, 42, 'stone', 'stone_mine', 6, 240, 1.8);
  }

  // Scattered neutral forests around map edges & flanks
  const forestSpots = [
    { x: 8, y: 24, kind: 'tree_pine' as const },
    { x: 24, y: 8, kind: 'tree_oak' as const },
    { x: 47, y: 31, kind: 'tree_pine' as const },
    { x: 31, y: 47, kind: 'tree_oak' as const },
    { x: 10, y: 10, kind: 'tree_pine' as const },
    { x: 46, y: 46, kind: 'tree_oak' as const },
  ];
  for (const fs of forestSpots) {
    addResourceCluster(fs.x, fs.y, 'wood', fs.kind, 20, 115, 3.4);
  }

  const state: GameState = {
    version: 1,
    seed,
    mapTheme,
    difficulty: opts.difficulty,
    fastStart,
    width,
    height,
    tick: 0,
    elapsedSeconds: 0,
    nextEntityId,
    status: 'playing',
    sandboxContinue: false,
    tiles,
    resources,
    units,
    buildings,
    projectiles: [],
    floatingEffects: [],
    clickMarkers: [],
    players: {
      1: createEmptyPlayer(1, 'Royal Kingdom (You)', '#2563eb', fastStart, opts.difficulty),
      2: createEmptyPlayer(2, 'Crimson Empire (AI)', '#dc2626', fastStart, opts.difficulty),
    },
    ai: {
      decisionTimer: opts.difficulty === 'hard' ? 2.0 : opts.difficulty === 'normal' ? 4.0 : 8.0,
      attackTimer: opts.difficulty === 'hard' ? 95 : opts.difficulty === 'normal' ? 160 : 275,
      waveCount: 0,
    },
    alertMessage: null,
    alertTimer: 0,
  };

  recalcPlayerPop(state, 1);
  recalcPlayerPop(state, 2);
  updateFogOfWar(state, Boolean(opts.revealFog));

  return state;
}
