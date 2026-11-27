export const TILE_WIDTH = 64;
export const TILE_HEIGHT = 32;
export const HALF_TILE_W = TILE_WIDTH / 2; // 32
export const HALF_TILE_H = TILE_HEIGHT / 2; // 16
export const ELEVATION_PX = 10;

export interface CameraState {
  /** World-space pixel center X */
  x: number;
  /** World-space pixel center Y */
  y: number;
  /** Zoom scale (0.55 .. 1.8) */
  zoom: number;
}

/**
 * 2:1 Dimetric Isometric projection (Blueprint Section 2.1):
 * screen_x = (grid_x - grid_y) * (TILE_WIDTH / 2)
 * screen_y = (grid_x + grid_y) * (TILE_HEIGHT / 2) - elevation * ELEVATION_PX
 */
export function gridToWorld(
  gx: number,
  gy: number,
  elevation = 0
): { wx: number; wy: number } {
  return {
    wx: (gx - gy) * HALF_TILE_W,
    wy: (gx + gy) * HALF_TILE_H - elevation * ELEVATION_PX,
  };
}

export function worldToScreen(
  wx: number,
  wy: number,
  cam: CameraState,
  viewportW: number,
  viewportH: number
): { sx: number; sy: number } {
  return {
    sx: (wx - cam.x) * cam.zoom + viewportW * 0.5,
    sy: (wy - cam.y) * cam.zoom + viewportH * 0.5,
  };
}

export function gridToScreen(
  gx: number,
  gy: number,
  elevation: number,
  cam: CameraState,
  viewportW: number,
  viewportH: number
): { sx: number; sy: number } {
  const { wx, wy } = gridToWorld(gx, gy, elevation);
  return worldToScreen(wx, wy, cam, viewportW, viewportH);
}

/**
 * Screen-to-Grid inverse picking (Blueprint Section 2.1):
 * grid_x = (wx / HALF_TILE_W + wy / HALF_TILE_H) / 2
 * grid_y = (wy / HALF_TILE_H - wx / HALF_TILE_W) / 2
 */
export function worldToGrid(wx: number, wy: number): { gx: number; gy: number } {
  const a = wx / HALF_TILE_W;
  const b = wy / HALF_TILE_H;
  return {
    gx: (a + b) * 0.5,
    gy: (b - a) * 0.5,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  cam: CameraState,
  viewportW: number,
  viewportH: number
): { wx: number; wy: number } {
  return {
    wx: (sx - viewportW * 0.5) / cam.zoom + cam.x,
    wy: (sy - viewportH * 0.5) / cam.zoom + cam.y,
  };
}

export function screenToGrid(
  sx: number,
  sy: number,
  cam: CameraState,
  viewportW: number,
  viewportH: number,
  getElevation?: (tx: number, ty: number) => number
): { gx: number; gy: number } {
  const { wx, wy } = screenToWorld(sx, sy, cam, viewportW, viewportH);
  let guess = worldToGrid(wx, wy);
  if (getElevation) {
    // 2-step iterative refinement to account for hill elevation offset
    for (let i = 0; i < 2; i++) {
      const elev = getElevation(Math.floor(guess.gx), Math.floor(guess.gy));
      guess = worldToGrid(wx, wy + elev * ELEVATION_PX);
    }
  }
  return guess;
}

/** Deterministic seeded PRNG (Mulberry32) */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
