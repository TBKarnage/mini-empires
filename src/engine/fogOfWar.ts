import { BUILDING_DEFS, UNIT_DEFS } from './data';
import type { GameState } from './types';

/**
 * Updates 3-State Fog of War for Player 1 (Blueprint Section 2.2):
 * 0 = Unexplored (Black)
 * 1 = Explored (Shrouded)
 * 2 = Visible (Clear Line of Sight)
 */
export function updateFogOfWar(state: GameState, revealAll = false): void {
  const { width, height, tiles } = state;

  if (revealAll) {
    for (let i = 0; i < tiles.length; i++) {
      tiles[i].fog = 2;
    }
    return;
  }

  // Demote currently visible tiles back to explored (1)
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i].fog === 2) {
      tiles[i].fog = 1;
    }
  }

  const revealCircle = (cx: number, cy: number, radius: number) => {
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius));
    const rSq = radius * radius;
    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const rowOffset = y * width;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= rSq) {
          tiles[rowOffset + x].fog = 2;
        }
      }
    }
  };

  for (let i = 0; i < state.units.length; i++) {
    const u = state.units[i];
    if (u.owner !== 1 || u.hp <= 0) continue;
    const tx = Math.max(0, Math.min(width - 1, Math.floor(u.x)));
    const ty = Math.max(0, Math.min(height - 1, Math.floor(u.y)));
    const elevBonus = tiles[ty * width + tx].elevation * 0.6;
    const los = UNIT_DEFS[u.type].lineOfSight + elevBonus;
    revealCircle(u.x, u.y, los);
  }

  for (let i = 0; i < state.buildings.length; i++) {
    const b = state.buildings[i];
    if (b.owner !== 1 || b.hp <= 0) continue;
    const def = BUILDING_DEFS[b.type];
    const cx = b.gx + b.size * 0.5;
    const cy = b.gy + b.size * 0.5;
    const los = b.completed ? def.lineOfSight + b.size * 0.5 : 3.5;
    revealCircle(cx, cy, los);
  }
}
