export type AgeId = 'dark' | 'feudal' | 'castle' | 'imperial';

export type DifficultyId = 'easy' | 'normal' | 'hard';

export type MapThemeId = 'green_valley' | 'highland_river' | 'gold_rush';

export type ResourceType = 'food' | 'wood' | 'gold' | 'stone';

export type TerrainType = 'grass' | 'dirt' | 'sand' | 'water' | 'shallows';

/** 0 = Unexplored (Black), 1 = Explored (Shrouded), 2 = Visible (Clear LoS) */
export type VisibilityState = 0 | 1 | 2;

export type ArmorClass =
  | 'melee'
  | 'pierce'
  | 'cavalry'
  | 'archer'
  | 'infantry'
  | 'building'
  | 'siege';

export type UnitType =
  | 'villager'
  | 'militia'
  | 'spearman'
  | 'archer'
  | 'skirmisher'
  | 'scout'
  | 'knight'
  | 'mangonel'
  | 'monk'
  | 'trebuchet';

export type BuildingType =
  | 'town_center'
  | 'house'
  | 'mill'
  | 'lumber_camp'
  | 'mining_camp'
  | 'farm'
  | 'barracks'
  | 'palisade_wall'
  | 'archery_range'
  | 'stable'
  | 'blacksmith'
  | 'market'
  | 'watch_tower'
  | 'stone_wall'
  | 'castle'
  | 'siege_workshop'
  | 'monastery'
  | 'university';

export type TechId =
  | 'age_feudal'
  | 'age_castle'
  | 'age_imperial'
  | 'loom'
  | 'wheelbarrow'
  | 'forging'
  | 'iron_casting'
  | 'scale_mail'
  | 'chain_mail'
  | 'fletching'
  | 'bodkin_arrow'
  | 'padded_archer_armor'
  | 'man_at_arms'
  | 'champion'
  | 'pikeman'
  | 'crossbowman'
  | 'arbalest'
  | 'paladin'
  | 'masonry'
  | 'chemistry';

export type UnitStance = 'aggressive' | 'defensive' | 'stand_ground';

export type UnitOrderType =
  | 'idle'
  | 'move'
  | 'attack_move'
  | 'attack_unit'
  | 'attack_building'
  | 'gather'
  | 'return_dropoff'
  | 'build'
  | 'heal';

export type PlayerId = 1 | 2;

export interface ResourceBag {
  food: number;
  wood: number;
  gold: number;
  stone: number;
}

export interface TileData {
  terrain: TerrainType;
  elevation: number; // 0..4
  fog: VisibilityState; // Player 1 visibility
  variant: number; // 0..3 decorative variation
}

export interface ResourceNode {
  id: number;
  type: ResourceType;
  subKind: 'tree_oak' | 'tree_pine' | 'berries' | 'deer' | 'gold_mine' | 'stone_mine';
  gx: number;
  gy: number;
  amount: number;
  maxAmount: number;
  shakeTimer: number;
}

export interface UnitEntity {
  id: number;
  owner: PlayerId;
  type: UnitType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number; // radians
  hp: number;
  maxHp: number;
  stance: UnitStance;
  order: UnitOrderType;
  targetX: number;
  targetY: number;
  targetEntityId: number | null;
  path: Array<{ gx: number; gy: number }>;
  pathCooldown: number;
  attackCooldown: number;
  gatherTimer: number;
  carryType: ResourceType | null;
  carryAmount: number;
  lastResourceType: ResourceType | null;
  lastGatherPos: { gx: number; gy: number } | null;
  animTime: number;
}

export interface ProductionItem {
  kind: 'unit' | 'tech';
  unitType?: UnitType;
  techId?: TechId;
  remainingTime: number;
  totalTime: number;
}

export interface BuildingEntity {
  id: number;
  owner: PlayerId;
  type: BuildingType;
  gx: number;
  gy: number;
  size: number; // footprint size x size tiles (1, 2, 3)
  hp: number;
  maxHp: number;
  buildProgress: number; // 0..1 (1 = complete)
  completed: boolean;
  queue: ProductionItem[];
  rallyX: number;
  rallyY: number;
  attackCooldown: number;
  farmFoodRemaining: number;
}

export interface Projectile {
  id: number;
  owner: PlayerId;
  kind: 'arrow' | 'javelin' | 'boulder' | 'treb_shot';
  startX: number;
  startY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  targetUnitId: number | null;
  targetBuildingId: number | null;
  progress: number; // 0..1
  speed: number; // progress per sec
  arcHeight: number;
  attacks: Partial<Record<ArmorClass, number>>;
  splashRadius: number;
  sourceElevation: number;
}

export interface FloatingEffect {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
  maxTtl: number;
}

export interface ClickMarker {
  id: number;
  gx: number;
  gy: number;
  kind: 'move' | 'attack' | 'gather';
  ttl: number;
}

export interface PlayerStats {
  foodGathered: number;
  woodGathered: number;
  goldGathered: number;
  stoneGathered: number;
  unitsTrained: number;
  unitsLost: number;
  enemiesDefeated: number;
  buildingsBuilt: number;
  buildingsRazed: number;
  feudalTimeSec: number | null;
  castleTimeSec: number | null;
  imperialTimeSec: number | null;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  color: string;
  age: AgeId;
  resources: ResourceBag;
  researched: TechId[];
  popUsed: number;
  popCap: number;
  stats: PlayerStats;
}

export interface AIInternalState {
  decisionTimer: number;
  attackTimer: number;
  waveCount: number;
}

export interface GameState {
  version: number;
  seed: number;
  mapTheme: MapThemeId;
  difficulty: DifficultyId;
  fastStart: boolean;
  width: number;
  height: number;
  tick: number;
  elapsedSeconds: number;
  nextEntityId: number;
  status: 'playing' | 'victory' | 'defeat';
  sandboxContinue: boolean;
  tiles: TileData[];
  resources: ResourceNode[];
  units: UnitEntity[];
  buildings: BuildingEntity[];
  projectiles: Projectile[];
  floatingEffects: FloatingEffect[];
  clickMarkers: ClickMarker[];
  players: Record<PlayerId, PlayerState>;
  ai: AIInternalState;
  alertMessage: string | null;
  alertTimer: number;
}

export type SimSoundEvent =
  | 'chop'
  | 'mine'
  | 'build_complete'
  | 'unit_ready'
  | 'age_advance'
  | 'sword'
  | 'arrow'
  | 'siege'
  | 'heal'
  | 'under_attack'
  | 'victory'
  | 'defeat';

export interface MatchRecord {
  id: string;
  dateIso: string;
  difficulty: DifficultyId;
  mapTheme: MapThemeId;
  outcome: 'victory' | 'defeat';
  stars: 0 | 1 | 2 | 3;
  score: number;
  durationSec: number;
  finalAge: AgeId;
  enemiesDefeated: number;
  buildingsRazed: number;
}

export interface FeedbackReport {
  id: string;
  kind: 'bug' | 'idea';
  createdAt: string;
  whatHappened?: string;
  whatDoing?: string;
  note: string;
  appVersion: string;
}
