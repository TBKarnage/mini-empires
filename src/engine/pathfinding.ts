import { BUILDING_DEFS } from './data';
import type { BuildingType, GameState, PlayerId } from './types';

export function inBounds(state: GameState, gx: number, gy: number): boolean {
  return gx >= 0 && gy >= 0 && gx < state.width && gy < state.height;
}

export function getTile(state: GameState, gx: number, gy: number) {
  if (!inBounds(state, gx, gy)) return null;
  return state.tiles[gy * state.width + gx];
}

export function isTileWalkable(
  state: GameState,
  gx: number,
  gy: number,
  ignoreResourceId?: number | null,
  ignoreBuildingId?: number | null
): boolean {
  const tile = getTile(state, gx, gy);
  if (!tile) return false;
  if (tile.terrain === 'water') return false;

  for (let i = 0; i < state.resources.length; i++) {
    const r = state.resources[i];
    if (r.amount <= 0) continue;
    if (ignoreResourceId && r.id === ignoreResourceId) continue;
    if (r.gx === gx && r.gy === gy) {
      return false;
    }
  }

  for (let i = 0; i < state.buildings.length; i++) {
    const b = state.buildings[i];
    if (b.hp <= 0) continue;
    if (ignoreBuildingId && b.id === ignoreBuildingId) continue;
    const def = BUILDING_DEFS[b.type];
    if (def.walkable) continue; // Farms are walkable
    if (gx >= b.gx && gx < b.gx + b.size && gy >= b.gy && gy < b.gy + b.size) {
      return false;
    }
  }

  return true;
}

export function canPlaceBuilding(
  state: GameState,
  type: BuildingType,
  gx: number,
  gy: number,
  owner: PlayerId
): boolean {
  const def = BUILDING_DEFS[type];
  const size = def.size;
  if (gx < 1 || gy < 1 || gx + size >= state.width - 1 || gy + size >= state.height - 1) {
    return false;
  }

  let baseElev: number | null = null;
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) {
      const tx = gx + dx;
      const ty = gy + dy;
      const tile = getTile(state, tx, ty);
      if (!tile) return false;
      if (tile.terrain === 'water' || tile.terrain === 'shallows') return false;
      if (owner === 1 && tile.fog === 0) return false; // Must explore first
      if (baseElev === null) baseElev = tile.elevation;
      else if (Math.abs(tile.elevation - baseElev) > 0 && size > 1) return false; // Flat ground for >1x1

      // Check resource overlap
      for (let i = 0; i < state.resources.length; i++) {
        const r = state.resources[i];
        if (r.amount > 0 && r.gx === tx && r.gy === ty) return false;
      }

      // Check existing buildings (including farms)
      for (let i = 0; i < state.buildings.length; i++) {
        const b = state.buildings[i];
        if (b.hp <= 0) continue;
        if (tx >= b.gx && tx < b.gx + b.size && ty >= b.gy && ty < b.gy + b.size) {
          return false;
        }
      }

      // Prevent trapping enemy units inside a footprint
      for (let i = 0; i < state.units.length; i++) {
        const u = state.units[i];
        if (u.hp <= 0 || u.owner === owner) continue;
        if (Math.floor(u.x) === tx && Math.floor(u.y) === ty) return false;
      }
    }
  }

  return true;
}

export function findNearestWalkableAround(
  state: GameState,
  targetGx: number,
  targetGy: number,
  footprintSize = 1,
  maxRadius = 4
): { gx: number; gy: number } | null {
  for (let r = 1; r <= maxRadius; r++) {
    for (let dy = -r; dy < footprintSize + r; dy++) {
      for (let dx = -r; dx < footprintSize + r; dx++) {
        const isRing =
          dx === -r ||
          dx === footprintSize + r - 1 ||
          dy === -r ||
          dy === footprintSize + r - 1;
        if (!isRing) continue;
        const tx = targetGx + dx;
        const ty = targetGy + dy;
        if (isTileWalkable(state, tx, ty)) {
          return { gx: tx, gy: ty };
        }
      }
    }
  }
  return null;
}

const DIRS: ReadonlyArray<{ dx: number; dy: number; cost: number }> = [
  { dx: 1, dy: 0, cost: 1.0 },
  { dx: -1, dy: 0, cost: 1.0 },
  { dx: 0, dy: 1, cost: 1.0 },
  { dx: 0, dy: -1, cost: 1.0 },
  { dx: 1, dy: 1, cost: 1.414 },
  { dx: 1, dy: -1, cost: 1.414 },
  { dx: -1, dy: 1, cost: 1.414 },
  { dx: -1, dy: -1, cost: 1.414 },
];

/**
 * Bounded Binary-Heap A* Pathfinding over the Isometric Grid.
 */
export function findPath(
  state: GameState,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  maxNodes = 700
): Array<{ gx: number; gy: number }> {
  const sx = Math.max(0, Math.min(state.width - 1, Math.floor(startX)));
  const sy = Math.max(0, Math.min(state.height - 1, Math.floor(startY)));
  let gx = Math.max(0, Math.min(state.width - 1, Math.floor(goalX)));
  let gy = Math.max(0, Math.min(state.height - 1, Math.floor(goalY)));

  if (!isTileWalkable(state, gx, gy)) {
    const alt = findNearestWalkableAround(state, gx, gy, 1, 5);
    if (!alt) return [];
    gx = alt.gx;
    gy = alt.gy;
  }

  if (sx === gx && sy === gy) {
    return [{ gx, gy }];
  }

  const total = state.width * state.height;
  const gScore = new Float32Array(total);
  gScore.fill(1e9);
  const parent = new Int32Array(total);
  parent.fill(-1);
  const closed = new Uint8Array(total);

  // Min-heap storing node indices sorted by fScore
  const heapNodes: number[] = [];
  const heapF: number[] = [];

  const pushHeap = (idx: number, f: number) => {
    heapNodes.push(idx);
    heapF.push(f);
    let i = heapNodes.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= heapF[i]) break;
      const tn = heapNodes[p];
      const tf = heapF[p];
      heapNodes[p] = heapNodes[i];
      heapF[p] = heapF[i];
      heapNodes[i] = tn;
      heapF[i] = tf;
      i = p;
    }
  };

  const popHeap = (): number => {
    const top = heapNodes[0];
    const lastN = heapNodes.pop()!;
    const lastF = heapF.pop()!;
    if (heapNodes.length > 0) {
      heapNodes[0] = lastN;
      heapF[0] = lastF;
      let i = 0;
      const len = heapNodes.length;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < len && heapF[l] < heapF[smallest]) smallest = l;
        if (r < len && heapF[r] < heapF[smallest]) smallest = r;
        if (smallest === i) break;
        const tn = heapNodes[i];
        const tf = heapF[i];
        heapNodes[i] = heapNodes[smallest];
        heapF[i] = heapF[smallest];
        heapNodes[smallest] = tn;
        heapF[smallest] = tf;
        i = smallest;
      }
    }
    return top;
  };

  const startIdx = sy * state.width + sx;
  const goalIdx = gy * state.width + gx;
  gScore[startIdx] = 0;
  pushHeap(startIdx, Math.hypot(gx - sx, gy - sy));

  let bestIdx = startIdx;
  let bestDist = Math.hypot(gx - sx, gy - sy);
  let expanded = 0;

  while (heapNodes.length > 0 && expanded < maxNodes) {
    const curr = popHeap();
    if (closed[curr]) continue;
    closed[curr] = 1;
    expanded++;

    if (curr === goalIdx) {
      bestIdx = curr;
      break;
    }

    const cx = curr % state.width;
    const cy = (curr / state.width) | 0;
    const currElev = state.tiles[curr].elevation;
    const distToGoal = Math.hypot(gx - cx, gy - cy);
    if (distToGoal < bestDist) {
      bestDist = distToGoal;
      bestIdx = curr;
    }

    for (let d = 0; d < DIRS.length; d++) {
      const dir = DIRS[d];
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (!inBounds(state, nx, ny)) continue;
      const nIdx = ny * state.width + nx;
      if (closed[nIdx]) continue;
      if (!isTileWalkable(state, nx, ny)) continue;

      // Prevent diagonal corner cutting around solid obstacles
      if (dir.dx !== 0 && dir.dy !== 0) {
        if (!isTileWalkable(state, cx + dir.dx, cy) || !isTileWalkable(state, cx, cy + dir.dy)) {
          continue;
        }
      }

      const nextTile = state.tiles[nIdx];
      // Steep cliffs (> 1 elevation jump in a single step) are impassable
      if (Math.abs(nextTile.elevation - currElev) > 1) continue;

      const shallowsPenalty = nextTile.terrain === 'shallows' ? 0.35 : 0;
      const tentativeG = gScore[curr] + dir.cost + shallowsPenalty;
      if (tentativeG < gScore[nIdx]) {
        gScore[nIdx] = tentativeG;
        parent[nIdx] = curr;
        const h = Math.hypot(gx - nx, gy - ny);
        pushHeap(nIdx, tentativeG + h * 1.1);
      }
    }
  }

  if (bestIdx === startIdx) return [];

  const path: Array<{ gx: number; gy: number }> = [];
  let trace = bestIdx;
  while (trace !== -1 && trace !== startIdx) {
    const tx = trace % state.width;
    const ty = (trace / state.width) | 0;
    path.push({ gx: tx, gy: ty });
    trace = parent[trace];
  }
  path.reverse();
  return path;
}
