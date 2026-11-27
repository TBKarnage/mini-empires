import { BUILDING_DEFS } from './data';
import {
  type CameraState,
  ELEVATION_PX,
  gridToScreen,
  HALF_TILE_H,
  HALF_TILE_W,
  screenToGrid,
} from './isoMath';
import { canPlaceBuilding } from './pathfinding';
import type {
  BuildingEntity,
  BuildingType,
  GameState,
  ResourceNode,
  UnitEntity,
} from './types';

export interface RenderOptions {
  selectedUnitIds: ReadonlySet<number>;
  selectedBuildingId: number | null;
  placingBuilding: BuildingType | null;
  hoverGrid: { gx: number; gy: number } | null;
  dragBox: { x1: number; y1: number; x2: number; y2: number } | null;
  showGrid: boolean;
  timeSec: number;
}

const GRASS_COLORS = ['#567d34', '#5c8439', '#4f742f', '#628a3e'];
const DIRT_COLORS = ['#8c6f48', '#836741', '#93754d', '#7d613d'];
const SAND_COLORS = ['#c4a870', '#bca068', '#cbb078', '#b59961'];

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
}

export function renderWorldCanvas(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cam: CameraState,
  viewportW: number,
  viewportH: number,
  opts: RenderOptions
): void {
  ctx.fillStyle = '#0c0a08';
  ctx.fillRect(0, 0, viewportW, viewportH);

  const hw = HALF_TILE_W * cam.zoom;
  const hh = HALF_TILE_H * cam.zoom;
  const elevStep = ELEVATION_PX * cam.zoom;

  // Compute visible grid bounds with generous padding for tall sprites/cliffs
  const corners = [
    screenToGrid(-96, -96, cam, viewportW, viewportH),
    screenToGrid(viewportW + 96, -96, cam, viewportW, viewportH),
    screenToGrid(-96, viewportH + 140, cam, viewportW, viewportH),
    screenToGrid(viewportW + 96, viewportH + 140, cam, viewportW, viewportH),
  ];
  const minGx = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.gx))) - 2);
  const maxGx = Math.min(state.width - 1, Math.ceil(Math.max(...corners.map((c) => c.gx))) + 2);
  const minGy = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.gy))) - 2);
  const maxGy = Math.min(state.height - 1, Math.ceil(Math.max(...corners.map((c) => c.gy))) + 2);

  // 1. Render Terrain Tiles & Cliff Bevels back-to-front
  for (let gy = minGy; gy <= maxGy; gy++) {
    const rowIdx = gy * state.width;
    for (let gx = minGx; gx <= maxGx; gx++) {
      const tile = state.tiles[rowIdx + gx];
      const { sx, sy } = gridToScreen(gx + 0.5, gy + 0.5, tile.elevation, cam, viewportW, viewportH);

      if (sx < -hw * 2 || sx > viewportW + hw * 2 || sy < -hh * 3 || sy > viewportH + hh * 4) {
        continue;
      }

      if (tile.fog === 0) {
        drawDiamond(ctx, sx, sy + tile.elevation * elevStep, hw + 0.6, hh + 0.6);
        ctx.fillStyle = '#0c0a08';
        ctx.fill();
        continue;
      }

      // Draw 3D cliff walls if elevated above south-east (gx+1) or south-west (gy+1) neighbors
      if (tile.elevation > 0) {
        const dropH = tile.elevation * elevStep;
        // Left-front (SW) cliff wall
        ctx.beginPath();
        ctx.moveTo(sx - hw, sy);
        ctx.lineTo(sx, sy + hh);
        ctx.lineTo(sx, sy + hh + dropH);
        ctx.lineTo(sx - hw, sy + dropH);
        ctx.closePath();
        ctx.fillStyle = '#6c5638';
        ctx.fill();

        // Right-front (SE) cliff wall
        ctx.beginPath();
        ctx.moveTo(sx, sy + hh);
        ctx.lineTo(sx + hw, sy);
        ctx.lineTo(sx + hw, sy + dropH);
        ctx.lineTo(sx, sy + hh + dropH);
        ctx.closePath();
        ctx.fillStyle = '#534129';
        ctx.fill();
      }

      // Top diamond surface
      drawDiamond(ctx, sx, sy, hw + 0.7, hh + 0.7);
      if (tile.terrain === 'grass') {
        ctx.fillStyle = GRASS_COLORS[tile.variant & 3];
      } else if (tile.terrain === 'dirt') {
        ctx.fillStyle = DIRT_COLORS[tile.variant & 3];
      } else if (tile.terrain === 'sand') {
        ctx.fillStyle = SAND_COLORS[tile.variant & 3];
      } else if (tile.terrain === 'water') {
        ctx.fillStyle = tile.variant % 2 === 0 ? '#235a82' : '#28648f';
      } else {
        // shallows
        ctx.fillStyle = '#4384a1';
      }
      ctx.fill();

      // Subtle AoE2 terrain texture details when zoomed enough
      if (cam.zoom >= 0.65) {
        if (tile.terrain === 'water' || tile.terrain === 'shallows') {
          const wave = Math.sin(opts.timeSec * 2.4 + gx * 0.9 + gy * 0.7) * 3 * cam.zoom;
          ctx.strokeStyle =
            tile.terrain === 'shallows'
              ? 'rgba(224, 242, 254, 0.42)'
              : 'rgba(186, 230, 253, 0.25)';
          ctx.lineWidth = Math.max(1, 1.2 * cam.zoom);
          ctx.beginPath();
          ctx.moveTo(sx - 8 * cam.zoom + wave, sy - 1 * cam.zoom);
          ctx.lineTo(sx + 7 * cam.zoom + wave, sy - 1 * cam.zoom);
          ctx.stroke();
        } else if (tile.terrain === 'grass' && tile.variant === 1) {
          ctx.fillStyle = '#6f9b45';
          ctx.fillRect(sx - 3 * cam.zoom, sy - 2 * cam.zoom, 2 * cam.zoom, 2 * cam.zoom);
        }
      }

      if (opts.showGrid) {
        drawDiamond(ctx, sx, sy, hw, hh);
        ctx.strokeStyle = 'rgba(255, 245, 214, 0.14)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Shroud overlay on explored-but-not-visible tiles
      if (tile.fog === 1) {
        drawDiamond(ctx, sx, sy, hw + 0.7, hh + 0.7);
        ctx.fillStyle = 'rgba(10, 12, 18, 0.5)';
        ctx.fill();
      }
    }
  }

  // 2. Render Walkable Farms first (so villagers stand on top of crops!)
  for (const b of state.buildings) {
    if (b.type !== 'farm' || b.hp <= 0) continue;
    const centerTile = state.tiles[b.gy * state.width + b.gx];
    if (!centerTile || centerTile.fog === 0) continue;
    drawFarm(ctx, b, centerTile.elevation, cam, viewportW, viewportH, opts.selectedBuildingId === b.id, centerTile.fog === 1);
  }

  // 3. Collect & Depth-Sort Drawables (Resources, Non-Farm Buildings, Units) by isometric depth (gx + gy)
  type DrawItem =
    | { kind: 'res'; depth: number; r: ResourceNode; elev: number; fog: number }
    | { kind: 'bld'; depth: number; b: BuildingEntity; elev: number; fog: number }
    | { kind: 'unit'; depth: number; u: UnitEntity; elev: number };

  const drawables: DrawItem[] = [];

  for (const r of state.resources) {
    if (r.amount <= 0) continue;
    if (r.gx < minGx - 1 || r.gx > maxGx + 1 || r.gy < minGy - 1 || r.gy > maxGy + 1) continue;
    const t = state.tiles[r.gy * state.width + r.gx];
    if (!t || t.fog === 0) continue;
    drawables.push({
      kind: 'res',
      depth: r.gx + r.gy + 0.5,
      r,
      elev: t.elevation,
      fog: t.fog,
    });
  }

  for (const b of state.buildings) {
    if (b.type === 'farm' || b.hp <= 0) continue;
    if (
      b.gx + b.size < minGx - 2 ||
      b.gx > maxGx + 2 ||
      b.gy + b.size < minGy - 2 ||
      b.gy > maxGy + 2
    ) {
      continue;
    }
    const t = state.tiles[b.gy * state.width + b.gx];
    if (!t || t.fog === 0) continue;
    drawables.push({
      kind: 'bld',
      depth: b.gx + b.gy + b.size * 0.85,
      b,
      elev: t.elevation,
      fog: t.fog,
    });
  }

  for (const u of state.units) {
    if (u.hp <= 0) continue;
    const tx = Math.max(0, Math.min(state.width - 1, Math.floor(u.x)));
    const ty = Math.max(0, Math.min(state.height - 1, Math.floor(u.y)));
    if (tx < minGx - 2 || tx > maxGx + 2 || ty < minGy - 2 || ty > maxGy + 2) continue;
    const t = state.tiles[ty * state.width + tx];
    // Enemy units are hidden unless tile is actively Visible (fog === 2)!
    if (u.owner !== 1 && (!t || t.fog !== 2)) continue;
    drawables.push({
      kind: 'unit',
      depth: u.x + u.y,
      u,
      elev: t ? t.elevation : 0,
    });
  }

  drawables.sort((a, b) => a.depth - b.depth);

  for (const item of drawables) {
    if (item.kind === 'res') {
      drawResourceNode(ctx, item.r, item.elev, item.fog === 1, cam, viewportW, viewportH);
    } else if (item.kind === 'bld') {
      drawBuilding(
        ctx,
        state,
        item.b,
        item.elev,
        item.fog === 1,
        opts.selectedBuildingId === item.b.id,
        opts.timeSec,
        cam,
        viewportW,
        viewportH
      );
    } else {
      drawUnit(
        ctx,
        state,
        item.u,
        item.elev,
        opts.selectedUnitIds.has(item.u.id),
        cam,
        viewportW,
        viewportH
      );
    }
  }

  // 4. Render Building Placement Ghost (when player is placing a structure)
  if (opts.placingBuilding && opts.hoverGrid) {
    const bDef = BUILDING_DEFS[opts.placingBuilding];
    const valid = canPlaceBuilding(
      state,
      opts.placingBuilding,
      opts.hoverGrid.gx,
      opts.hoverGrid.gy,
      1
    );
    for (let dy = 0; dy < bDef.size; dy++) {
      for (let dx = 0; dx < bDef.size; dx++) {
        const tx = opts.hoverGrid.gx + dx;
        const ty = opts.hoverGrid.gy + dy;
        const tile =
          tx >= 0 && ty >= 0 && tx < state.width && ty < state.height
            ? state.tiles[ty * state.width + tx]
            : null;
        const elev = tile ? tile.elevation : 0;
        const { sx, sy } = gridToScreen(tx + 0.5, ty + 0.5, elev, cam, viewportW, viewportH);
        drawDiamond(ctx, sx, sy, hw, hh);
        ctx.fillStyle = valid ? 'rgba(34, 197, 94, 0.42)' : 'rgba(239, 68, 68, 0.48)';
        ctx.fill();
        ctx.strokeStyle = valid ? '#4ade80' : '#f87171';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  // 5. Render Click Confirmation Ripples (Move / Attack / Gather)
  for (const cm of state.clickMarkers) {
    const tx = Math.max(0, Math.min(state.width - 1, Math.floor(cm.gx)));
    const ty = Math.max(0, Math.min(state.height - 1, Math.floor(cm.gy)));
    const elev = state.tiles[ty * state.width + tx]?.elevation ?? 0;
    const { sx, sy } = gridToScreen(cm.gx, cm.gy, elev, cam, viewportW, viewportH);
    const ratio = 1 - cm.ttl / 0.55;
    ctx.save();
    ctx.strokeStyle =
      cm.kind === 'attack' ? '#ef4444' : cm.kind === 'gather' ? '#facc15' : '#4ade80';
    ctx.globalAlpha = Math.max(0, cm.ttl / 0.55);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, (8 + ratio * 16) * cam.zoom, (4 + ratio * 8) * cam.zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Render Projectiles with Ballistic Arcs
  for (const p of state.projectiles) {
    const tx = Math.max(0, Math.min(state.width - 1, Math.floor(p.x)));
    const ty = Math.max(0, Math.min(state.height - 1, Math.floor(p.y)));
    const tile = state.tiles[ty * state.width + tx];
    if (tile && tile.fog === 0) continue;
    const { sx, sy } = gridToScreen(p.x, p.y, tile ? tile.elevation : 0, cam, viewportW, viewportH);
    const arcOffset = Math.sin(p.progress * Math.PI) * p.arcHeight * cam.zoom;
    const py = sy - 10 * cam.zoom - arcOffset;

    if (p.kind === 'boulder' || p.kind === 'treb_shot') {
      const r = (p.kind === 'treb_shot' ? 5.5 : 4.2) * cam.zoom;
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.arc(sx, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.kind === 'treb_shot' ? '#f97316' : '#d6d3d1';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const endScreen = gridToScreen(
        p.targetX,
        p.targetY,
        tile ? tile.elevation : 0,
        cam,
        viewportW,
        viewportH
      );
      const ang = Math.atan2(endScreen.sy - sy, endScreen.sx - sx);
      const len = 8 * cam.zoom;
      ctx.strokeStyle = p.kind === 'javelin' ? '#d97706' : '#fef08a';
      ctx.lineWidth = Math.max(1.5, 1.8 * cam.zoom);
      ctx.beginPath();
      ctx.moveTo(sx - Math.cos(ang) * len, py - Math.sin(ang) * len);
      ctx.lineTo(sx + Math.cos(ang) * len, py + Math.sin(ang) * len);
      ctx.stroke();
    }
  }

  // 7. Render Floating Resource / Damage Numbers
  for (const fx of state.floatingEffects) {
    const tx = Math.max(0, Math.min(state.width - 1, Math.floor(fx.x)));
    const ty = Math.max(0, Math.min(state.height - 1, Math.floor(fx.y)));
    const elev = state.tiles[ty * state.width + tx]?.elevation ?? 0;
    const { sx, sy } = gridToScreen(fx.x, fx.y, elev, cam, viewportW, viewportH);
    const rise = (1 - fx.ttl / fx.maxTtl) * 22;
    ctx.save();
    ctx.globalAlpha = Math.min(1, fx.ttl / (fx.maxTtl * 0.5));
    ctx.font = `bold ${Math.max(11, Math.round(12 * cam.zoom))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(fx.text, sx + 1, sy - 20 * cam.zoom - rise + 1);
    ctx.fillStyle = fx.color;
    ctx.fillText(fx.text, sx, sy - 20 * cam.zoom - rise);
    ctx.restore();
  }

  // 8. Render Drag-Selection Box
  if (opts.dragBox) {
    const x = Math.min(opts.dragBox.x1, opts.dragBox.x2);
    const y = Math.min(opts.dragBox.y1, opts.dragBox.y2);
    const w = Math.abs(opts.dragBox.x2 - opts.dragBox.x1);
    const h = Math.abs(opts.dragBox.y2 - opts.dragBox.y1);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, w, h);
  }
}

function drawFarm(
  ctx: CanvasRenderingContext2D,
  b: BuildingEntity,
  elev: number,
  cam: CameraState,
  viewportW: number,
  viewportH: number,
  selected: boolean,
  shrouded: boolean
): void {
  const { sx, sy } = gridToScreen(b.gx + 1, b.gy + 1, elev, cam, viewportW, viewportH);
  const z = cam.zoom;
  const hw = HALF_TILE_W * 2 * z * 0.94;
  const hh = HALF_TILE_H * 2 * z * 0.94;

  ctx.save();
  if (shrouded) ctx.globalAlpha = 0.55;
  drawDiamond(ctx, sx, sy, hw, hh);
  ctx.fillStyle = b.completed ? '#5b3f20' : '#574128';
  ctx.fill();
  ctx.strokeStyle = selected ? '#4ade80' : '#3e2914';
  ctx.lineWidth = selected ? 2.2 : 1.2;
  ctx.stroke();

  if (b.completed) {
    // Rich plowed furrows + golden wheat rows scaled by remaining food
    const richness = Math.max(0.2, Math.min(1, b.farmFoodRemaining / 325));
    const rowCount = richness > 0.5 ? 3 : 2;
    ctx.strokeStyle = richness > 0.35 ? '#eab308' : '#b8943a';
    ctx.lineWidth = Math.max(1.4, 2.2 * z);
    for (let i = -rowCount; i <= rowCount; i++) {
      // Offset along SW-NE isometric axis so furrows run neatly parallel along NW-SE
      const offX = i * 5.6 * z;
      const offY = -i * 2.8 * z;
      const span = (1 - Math.abs(i) / (rowCount + 1.4)) * 18 * z;
      ctx.beginPath();
      ctx.moveTo(sx + offX - span, sy + offY - span * 0.5);
      ctx.lineTo(sx + offX + span, sy + offY + span * 0.5);
      ctx.stroke();
    }
    // Corner wooden fence posts
    ctx.fillStyle = '#784e26';
    const corners = [
      [sx, sy - hh * 0.88],
      [sx + hw * 0.88, sy],
      [sx, sy + hh * 0.88],
      [sx - hw * 0.88, sy],
    ];
    for (const [fx, fy] of corners) {
      ctx.fillRect(fx - 1.2 * z, fy - 5 * z, 2.4 * z, 5.5 * z);
    }
  }
  ctx.restore();
}

function drawResourceNode(
  ctx: CanvasRenderingContext2D,
  r: ResourceNode,
  elev: number,
  shrouded: boolean,
  cam: CameraState,
  viewportW: number,
  viewportH: number
): void {
  const { sx: baseSx, sy } = gridToScreen(
    r.gx + 0.5,
    r.gy + 0.5,
    elev,
    cam,
    viewportW,
    viewportH
  );
  const shake = r.shakeTimer > 0 ? Math.sin(r.shakeTimer * 48) * 2.5 * cam.zoom : 0;
  const sx = baseSx + shake;
  const z = cam.zoom;

  ctx.save();
  if (shrouded) ctx.globalAlpha = 0.52;

  if (r.subKind === 'tree_oak' || r.subKind === 'tree_pine') {
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(sx + 3 * z, sy + 2 * z, 13 * z, 6.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(sx - 2.5 * z, sy - 14 * z, 5 * z, 15 * z);

    if (r.subKind === 'tree_pine') {
      const tiers = [
        { y: -10, w: 15, h: 14, c: '#23471c' },
        { y: -20, w: 12, h: 13, c: '#2f5d25' },
        { y: -29, w: 8.5, h: 12, c: '#3d7430' },
      ];
      for (const tr of tiers) {
        ctx.fillStyle = tr.c;
        ctx.beginPath();
        ctx.moveTo(sx, sy + (tr.y - tr.h) * z);
        ctx.lineTo(sx + tr.w * z, sy + tr.y * z);
        ctx.lineTo(sx - tr.w * z, sy + tr.y * z);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Lush Oak canopy
      ctx.fillStyle = '#284d1e';
      ctx.beginPath();
      ctx.arc(sx - 5 * z, sy - 18 * z, 9.5 * z, 0, Math.PI * 2);
      ctx.arc(sx + 5 * z, sy - 17 * z, 9 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b6e2c';
      ctx.beginPath();
      ctx.arc(sx, sy - 23 * z, 11 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4e883b';
      ctx.beginPath();
      ctx.arc(sx - 2 * z, sy - 25 * z, 6.5 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (r.subKind === 'berries') {
    ctx.fillStyle = '#2c5922';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 4 * z, 12 * z, 8 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f7832';
    ctx.beginPath();
    ctx.ellipse(sx - 2 * z, sy - 6 * z, 9 * z, 6 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    // Red berries
    ctx.fillStyle = '#dc2626';
    const pts = [
      [-5, -6],
      [2, -8],
      [6, -4],
      [-2, -2],
      [3, -3],
    ];
    for (const [px, py] of pts) {
      ctx.beginPath();
      ctx.arc(sx + px * z, sy + py * z, 1.8 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (r.subKind === 'deer') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2 * z, 7 * z, 3.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b4743c';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 5 * z, 6.5 * z, 4 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(sx - 4.5 * z, sy - 3 * z, 1.6 * z, 5 * z);
    ctx.fillRect(sx + 3 * z, sy - 3 * z, 1.6 * z, 5 * z);
    ctx.beginPath();
    ctx.arc(sx + 6 * z, sy - 9 * z, 2.6 * z, 0, Math.PI * 2);
    ctx.fill();
  } else if (r.subKind === 'gold_mine' || r.subKind === 'stone_mine') {
    const isGold = r.subKind === 'gold_mine';
    ctx.fillStyle = isGold ? '#785a1a' : '#525b66';
    ctx.beginPath();
    ctx.moveTo(sx - 13 * z, sy + 3 * z);
    ctx.lineTo(sx - 7 * z, sy - 10 * z);
    ctx.lineTo(sx + 4 * z, sy - 12 * z);
    ctx.lineTo(sx + 13 * z, sy + 2 * z);
    ctx.lineTo(sx, sy + 7 * z);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isGold ? '#eab308' : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(sx - 8 * z, sy + 1 * z);
    ctx.lineTo(sx - 3 * z, sy - 9 * z);
    ctx.lineTo(sx + 7 * z, sy - 6 * z);
    ctx.lineTo(sx + 8 * z, sy + 2 * z);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isGold ? '#fef08a' : '#e2e8f0';
    ctx.fillRect(sx - 3 * z, sy - 6 * z, 3.5 * z, 3 * z);
    ctx.fillRect(sx + 2 * z, sy - 3 * z, 3 * z, 2.5 * z);
  }

  ctx.restore();
}

function drawPitchedRoof(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  baseH: number,
  peakH: number,
  leftColor: string,
  rightColor: string
): void {
  const peakY = cy - baseH - peakH;
  // Left slope
  ctx.fillStyle = leftColor;
  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx, cy + hh - baseH);
  ctx.lineTo(cx - hw, cy - baseH);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 14, 8, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Right slope
  ctx.fillStyle = rightColor;
  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx + hw, cy - baseH);
  ctx.lineTo(cx, cy + hh - baseH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back ridge cap so top looks solid
  ctx.fillStyle = leftColor;
  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx - hw, cy - baseH);
  ctx.lineTo(cx, cy - hh - baseH);
  ctx.lineTo(cx + hw, cy - baseH);
  ctx.closePath();
  ctx.fill();
}

function drawSmokePuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  timeSec: number,
  seed: number
): void {
  for (let i = 0; i < 3; i++) {
    const phase = (timeSec * 0.75 + seed + i * 0.33) % 1;
    const px = x + Math.sin(phase * 4 + i) * 3.5 * z + phase * 4 * z;
    const py = y - phase * 18 * z;
    const r = (2.2 + phase * 3.2) * z;
    ctx.fillStyle = `rgba(214, 211, 209, ${(1 - phase) * 0.55})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  b: BuildingEntity,
  elev: number,
  shrouded: boolean,
  selected: boolean,
  timeSec: number,
  cam: CameraState,
  viewportW: number,
  viewportH: number
): void {
  const cx = b.gx + b.size * 0.5;
  const cy = b.gy + b.size * 0.5;
  const { sx, sy } = gridToScreen(cx, cy, elev, cam, viewportW, viewportH);
  const z = cam.zoom;
  const hw = HALF_TILE_W * b.size * z * 0.92;
  const hh = HALF_TILE_H * b.size * z * 0.92;

  const isPlayer1 = b.owner === 1;
  const teamMain = isPlayer1 ? '#1d4ed8' : '#b91c1c';
  const teamLight = isPlayer1 ? '#3b82f6' : '#ef4444';
  const teamDark = isPlayer1 ? '#1e3a8a' : '#7f1d1d';
  const ownerAge = state.players[b.owner].age;
  const isStoneEra = ownerAge === 'castle' || ownerAge === 'imperial';

  const wallL = isStoneEra ? '#cbd5e1' : '#bfa582';
  const wallR = isStoneEra ? '#8b95a5' : '#8a7052';
  const stoneL = '#b8c0cc';
  const stoneR = '#7b8594';
  const timberL = '#8c5a30';
  const timberR = '#633e1f';

  ctx.save();
  if (shrouded) ctx.globalAlpha = 0.56;

  // Selection diamond highlight
  if (selected) {
    drawDiamond(ctx, sx, sy, hw * 1.07, hh * 1.07);
    ctx.strokeStyle = isPlayer1 ? '#86efac' : '#fca5a5';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  // Base foundation pad (cobble / earth courtyard)
  drawDiamond(ctx, sx, sy, hw, hh);
  ctx.fillStyle =
    b.type === 'market' || b.type === 'town_center' || b.type === 'castle' || b.type === 'university'
      ? '#6e6254'
      : '#5a4834';
  ctx.fill();
  ctx.strokeStyle = 'rgba(24, 18, 12, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (!b.completed) {
    // Timber scaffolding + rising construction mass
    const h = (10 + b.buildProgress * 22) * z;
    drawIsoBox(ctx, sx, sy, hw * 0.82, hh * 0.82, h, '#8c7355', '#6e583f', '#a68b6a', false);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = Math.max(1, 1.4 * z);
    ctx.beginPath();
    ctx.moveTo(sx - hw * 0.6, sy);
    ctx.lineTo(sx - hw * 0.6, sy - h - 5 * z);
    ctx.moveTo(sx + hw * 0.6, sy);
    ctx.lineTo(sx + hw * 0.6, sy - h - 5 * z);
    ctx.moveTo(sx - hw * 0.6, sy - h * 0.5);
    ctx.lineTo(sx + hw * 0.6, sy - h * 0.5);
    ctx.stroke();
  } else if (b.type === 'palisade_wall') {
    // Row of sharpened timber log stakes + binding rail
    const stakes = [-0.52, -0.18, 0.18, 0.52];
    for (const s of stakes) {
      const px = sx + hw * s;
      const py = sy + (Math.abs(s) - 0.25) * hh * 0.35;
      ctx.fillStyle = '#7c4d25';
      ctx.fillRect(px - 2.6 * z, py - 15 * z, 5.2 * z, 17 * z);
      ctx.fillStyle = '#c89b62';
      ctx.beginPath();
      ctx.moveTo(px - 2.6 * z, py - 15 * z);
      ctx.lineTo(px, py - 21 * z);
      ctx.lineTo(px + 2.6 * z, py - 15 * z);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#4f2f15';
    ctx.lineWidth = Math.max(1.5, 2.3 * z);
    ctx.beginPath();
    ctx.moveTo(sx - hw * 0.65, sy - 6 * z);
    ctx.lineTo(sx + hw * 0.65, sy - 6 * z);
    ctx.moveTo(sx - hw * 0.65, sy - 11 * z);
    ctx.lineTo(sx + hw * 0.65, sy - 11 * z);
    ctx.stroke();
  } else if (b.type === 'stone_wall') {
    const wallH = 22 * z;
    drawIsoBox(ctx, sx, sy, hw * 0.86, hh * 0.86, wallH, '#94a3b8', '#64748b', '#cbd5e1', false);
    // Crenellation merlons along top edges
    const merlons = [
      [-hw * 0.48, -hh * 0.2],
      [0, -hh * 0.65],
      [hw * 0.48, -hh * 0.2],
      [0, hh * 0.38],
    ];
    for (const [mx, my] of merlons) {
      drawIsoBox(ctx, sx + mx, sy + my - wallH, hw * 0.18, hh * 0.18, 5 * z, '#cbd5e1', '#64748b', '#e2e8f0', false);
    }
  } else if (b.type === 'watch_tower') {
    // Stepped stone base + slender shaft + wider crenellated parapet + arrow slit
    drawIsoBox(ctx, sx, sy, hw * 0.8, hh * 0.8, 10 * z, stoneL, stoneR, '#cbd5e1', false);
    drawIsoBox(ctx, sx, sy - 10 * z, hw * 0.56, hh * 0.56, 26 * z, stoneL, stoneR, '#cbd5e1', false);
    // Arrow slit on front face
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx + 3.5 * z, sy - 27 * z, 2 * z, 7.5 * z);
    // Overhanging wooden/stone battlement top
    drawIsoBox(ctx, sx, sy - 35 * z, hw * 0.72, hh * 0.72, 9 * z, '#cbd5e1', '#64748b', teamMain, false);
    drawPitchedRoof(ctx, sx, sy - 35 * z, hw * 0.74, hh * 0.74, 9 * z, 11 * z, teamLight, teamDark);
    drawBanner(ctx, sx, sy - 54 * z, z, teamLight);
  } else if (b.type === 'castle') {
    // Grand 3x3 Fortress Keep + 4 Corner Turrets + Portcullis + Central Keep
    drawIsoBox(ctx, sx, sy, hw * 0.86, hh * 0.86, 34 * z, '#9ca3af', '#6b7280', '#cbd5e1', false);
    // Dark iron portcullis archway on front-right wall
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.moveTo(sx + hw * 0.22, sy + hh * 0.72);
    ctx.lineTo(sx + hw * 0.22, sy + hh * 0.72 - 17 * z);
    ctx.lineTo(sx + hw * 0.52, sy + hh * 0.54 - 17 * z);
    ctx.lineTo(sx + hw * 0.52, sy + hh * 0.54);
    ctx.closePath();
    ctx.fill();
    // 4 Corner Turrets with conical team spires
    const offsets = [
      [0, -hh * 0.62],
      [-hw * 0.62, 0],
      [hw * 0.62, 0],
      [0, hh * 0.62],
    ];
    for (const [ox, oy] of offsets) {
      drawIsoBox(ctx, sx + ox, sy + oy, hw * 0.22, hh * 0.22, 48 * z, '#cbd5e1', '#64748b', teamMain, false);
      drawPitchedRoof(ctx, sx + ox, sy + oy, hw * 0.25, hh * 0.25, 48 * z, 13 * z, teamLight, teamDark);
    }
    // Tall Central Keep
    drawIsoBox(ctx, sx, sy - 8 * z, hw * 0.42, hh * 0.42, 54 * z, '#e2e8f0', '#94a3b8', teamMain, false);
    drawPitchedRoof(ctx, sx, sy - 8 * z, hw * 0.44, hh * 0.44, 54 * z, 15 * z, teamLight, teamDark);
    drawBanner(ctx, sx, sy - 76 * z, z * 1.3, teamLight);
  } else if (b.type === 'town_center') {
    // Grand Courtyard Hall + Side Portico + Bell Cupola + Warm Windows
    // Back-left Main Hall
    drawIsoBox(ctx, sx - hw * 0.16, sy - hh * 0.16, hw * 0.56, hh * 0.56, 30 * z, wallL, wallR, teamMain, true);
    drawPitchedRoof(
      ctx,
      sx - hw * 0.16,
      sy - hh * 0.16,
      hw * 0.6,
      hh * 0.6,
      30 * z,
      16 * z,
      teamLight,
      teamDark
    );
    // Warm lit windows on main hall
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(sx - hw * 0.42, sy - 16 * z, 4 * z, 5 * z);
    ctx.fillRect(sx - hw * 0.28, sy - 11 * z, 4 * z, 5 * z);
    // Bell cupola on roof peak
    drawIsoBox(
      ctx,
      sx - hw * 0.16,
      sy - hh * 0.16 - 42 * z,
      hw * 0.14,
      hh * 0.14,
      10 * z,
      '#e5d6bc',
      '#a89070',
      '#eab308',
      false
    );
    // Courtyard right wing + pillared portico
    drawIsoBox(ctx, sx + hw * 0.3, sy + hh * 0.22, hw * 0.34, hh * 0.34, 17 * z, timberL, timberR, teamMain, true);
    drawPitchedRoof(
      ctx,
      sx + hw * 0.3,
      sy + hh * 0.22,
      hw * 0.36,
      hh * 0.36,
      17 * z,
      9 * z,
      teamLight,
      teamDark
    );
    drawBanner(ctx, sx - hw * 0.16, sy - 58 * z, z * 1.2, teamLight);
  } else if (b.type === 'house') {
    // Cozy Medieval Thatched Cottage (smaller footprint, warm thatch roof, chimney & smoke, warm window)
    const h = 15 * z;
    drawIsoBox(ctx, sx, sy + 2 * z, hw * 0.6, hh * 0.6, h, '#d6c2a1', '#9c8360', '#c89b52', true);
    // Warm straw/terracotta pitched roof (distinct from team-blue military roofs!)
    drawPitchedRoof(
      ctx,
      sx,
      sy + 2 * z,
      hw * 0.68,
      hh * 0.68,
      h,
      13 * z,
      isStoneEra ? '#c2593f' : '#c89a4b',
      isStoneEra ? '#8c3b28' : '#966d2e'
    );
    // Small team-colored front awning trim so ownership is still clear
    ctx.fillStyle = teamLight;
    ctx.fillRect(sx - 5 * z, sy - h - 1 * z, 10 * z, 2.6 * z);
    // Warm glowing cottage window
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sx - hw * 0.34, sy - 6 * z, 4.2 * z, 4.2 * z);
    // Little stone chimney with gentle smoke
    drawIsoBox(ctx, sx - hw * 0.22, sy - h - 7 * z, 3.2 * z, 2.2 * z, 8 * z, '#94a3b8', '#64748b', '#475569', false);
    drawSmokePuff(ctx, sx - hw * 0.22, sy - h - 16 * z, z * 0.75, timeSec, b.id * 0.3);
  } else if (b.type === 'mill') {
    // Tall Tapered Windmill Tower + Conical Cap + Rotating Canvas Sails + Grain Sacks
    // Base cylinder/octagonal feel tower
    drawIsoBox(ctx, sx - 2 * z, sy, hw * 0.52, hh * 0.52, 16 * z, '#d4bc96', '#9a825f', '#bfa582', true);
    drawIsoBox(ctx, sx - 2 * z, sy - 16 * z, hw * 0.4, hh * 0.4, 16 * z, '#dec8a4', '#a68d68', teamMain, false);
    // Conical cap
    drawPitchedRoof(ctx, sx - 2 * z, sy - 16 * z, hw * 0.46, hh * 0.46, 16 * z, 11 * z, teamLight, teamDark);
    // Golden grain sacks stacked beside base
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.ellipse(sx + hw * 0.45, sy + hh * 0.2, 5.5 * z, 3.8 * z, 0, 0, Math.PI * 2);
    ctx.ellipse(sx + hw * 0.32, sy + hh * 0.35, 5 * z, 3.4 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    // Large rotating wooden-framed canvas windmill sails!
    const hubX = sx + 7 * z;
    const hubY = sy - 27 * z;
    for (let k = 0; k < 4; k++) {
      const ang = timeSec * 1.45 + (k * Math.PI) / 2;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const perpX = -dy;
      const perpY = dx;
      const len = 18 * z;
      // Sail canvas blade
      ctx.fillStyle = 'rgba(254, 249, 231, 0.9)';
      ctx.strokeStyle = '#784e26';
      ctx.lineWidth = Math.max(1, 1.3 * z);
      ctx.beginPath();
      ctx.moveTo(hubX + dx * 4 * z, hubY + dy * 4 * z);
      ctx.lineTo(hubX + dx * len, hubY + dy * len);
      ctx.lineTo(hubX + dx * len + perpX * 4.2 * z, hubY + dy * len + perpY * 4.2 * z);
      ctx.lineTo(hubX + dx * 4 * z + perpX * 3.8 * z, hubY + dy * 4 * z + perpY * 3.8 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Main wooden spar
      ctx.strokeStyle = '#5c3a21';
      ctx.lineWidth = Math.max(1.4, 2 * z);
      ctx.beginPath();
      ctx.moveTo(hubX, hubY);
      ctx.lineTo(hubX + dx * len, hubY + dy * len);
      ctx.stroke();
    }
    ctx.fillStyle = '#5c3a21';
    ctx.beginPath();
    ctx.arc(hubX, hubY, 2.8 * z, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.type === 'lumber_camp') {
    // Open-Sided Timber Sawing Shed (4 posts + sloped canopy) + Stacked Cut Logs + Chopping Block
    // Stacked timber log pile in the yard
    const logColors = ['#7c4a21', '#945a2b', '#6d3f1b'];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3 - row; col++) {
        const lx = sx - 14 * z + col * 6.5 * z + row * 3 * z;
        const ly = sy + 4 * z - row * 4.2 * z;
        ctx.fillStyle = logColors[(row + col) % 3];
        ctx.beginPath();
        ctx.roundRect(lx, ly - 3 * z, 15 * z, 4.8 * z, 2 * z);
        ctx.fill();
        // Pale cut log end-grain
        ctx.fillStyle = '#e6c596';
        ctx.beginPath();
        ctx.arc(lx + 14.2 * z, ly - 0.6 * z, 2.2 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 4 Open Timber Posts
    ctx.strokeStyle = '#5c3618';
    ctx.lineWidth = Math.max(2, 3 * z);
    const posts = [
      [sx - hw * 0.56, sy - hh * 0.05],
      [sx, sy - hh * 0.62],
      [sx + hw * 0.56, sy - hh * 0.05],
      [sx, sy + hh * 0.48],
    ];
    for (const [px, py] of posts) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - 19 * z);
      ctx.stroke();
    }
    // Sloped Open Timber Roof Canopy with team stripe
    drawPitchedRoof(ctx, sx, sy - 2 * z, hw * 0.72, hh * 0.72, 18 * z, 10 * z, '#9a6234', '#6e4220');
    ctx.strokeStyle = teamLight;
    ctx.lineWidth = Math.max(1.8, 2.6 * z);
    ctx.beginPath();
    ctx.moveTo(sx - hw * 0.68, sy - 19 * z);
    ctx.lineTo(sx, sy + hh * 0.72 - 19 * z);
    ctx.lineTo(sx + hw * 0.68, sy - 19 * z);
    ctx.stroke();
    // Chopping stump with gleaming axe blade
    ctx.fillStyle = '#784821';
    ctx.fillRect(sx + hw * 0.34, sy + hh * 0.14, 6 * z, 5.5 * z);
    ctx.fillStyle = '#e6c596';
    ctx.beginPath();
    ctx.ellipse(sx + hw * 0.34 + 3 * z, sy + hh * 0.14, 3.2 * z, 1.8 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1.2, 1.8 * z);
    ctx.beginPath();
    ctx.moveTo(sx + hw * 0.34 + 3 * z, sy + hh * 0.14);
    ctx.lineTo(sx + hw * 0.34 + 7 * z, sy + hh * 0.14 - 7 * z);
    ctx.stroke();
  } else if (b.type === 'mining_camp') {
    // Rugged Timber Minehead Gantry + Dark Mine Tunnel + Ore-Filled Mine Cart + Ore Piles
    // Back timber hoist shed
    drawIsoBox(ctx, sx - hw * 0.14, sy - hh * 0.14, hw * 0.52, hh * 0.52, 18 * z, '#7a5c3d', '#574029', '#8c6b48', false);
    // Dark mine shaft arch
    ctx.fillStyle = '#14110e';
    ctx.beginPath();
    ctx.arc(sx + hw * 0.08, sy + hh * 0.08, 7.5 * z, Math.PI, 0);
    ctx.lineTo(sx + hw * 0.08 + 7.5 * z, sy + hh * 0.18);
    ctx.lineTo(sx + hw * 0.08 - 7.5 * z, sy + hh * 0.18);
    ctx.closePath();
    ctx.fill();
    // Tall timber A-frame pulley gantry rising above shaft
    ctx.strokeStyle = '#9c6838';
    ctx.lineWidth = Math.max(1.8, 2.5 * z);
    ctx.beginPath();
    ctx.moveTo(sx - hw * 0.32, sy - 16 * z);
    ctx.lineTo(sx - hw * 0.08, sy - 37 * z);
    ctx.lineTo(sx + hw * 0.16, sy - 16 * z);
    ctx.moveTo(sx - hw * 0.22, sy - 27 * z);
    ctx.lineTo(sx + hw * 0.06, sy - 27 * z);
    ctx.stroke();
    // Pulley wheel
    ctx.fillStyle = teamLight;
    ctx.beginPath();
    ctx.arc(sx - hw * 0.08, sy - 33 * z, 3.2 * z, 0, Math.PI * 2);
    ctx.fill();
    // Wooden rails + Mine Cart loaded with gold & stone ore
    ctx.strokeStyle = '#525b66';
    ctx.lineWidth = Math.max(1.2, 1.5 * z);
    ctx.beginPath();
    ctx.moveTo(sx + 2 * z, sy + 4 * z);
    ctx.lineTo(sx + hw * 0.62, sy + hh * 0.32);
    ctx.stroke();
    // Cart body
    ctx.fillStyle = '#475569';
    ctx.fillRect(sx + hw * 0.18, sy + hh * 0.12, 13 * z, 7.5 * z);
    // Gold + Stone ore heaped in cart
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(sx + hw * 0.18 + 4 * z, sy + hh * 0.12, 3.6 * z, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(sx + hw * 0.18 + 9 * z, sy + hh * 0.12, 3.4 * z, Math.PI, 0);
    ctx.fill();
  } else if (b.type === 'barracks') {
    // Fortified Infantry Hall + Crenellated Front Wall + Weapon/Shield Rack + War Banner
    drawIsoBox(ctx, sx - hw * 0.08, sy - hh * 0.08, hw * 0.66, hh * 0.66, 22 * z, stoneL, stoneR, teamMain, true);
    drawPitchedRoof(ctx, sx - hw * 0.08, sy - hh * 0.08, hw * 0.68, hh * 0.68, 22 * z, 12 * z, teamLight, teamDark);
    // Front low fortified training parapet
    drawIsoBox(ctx, sx + hw * 0.32, sy + hh * 0.3, hw * 0.32, hh * 0.32, 9 * z, '#94a3b8', '#64748b', '#cbd5e1', false);
    // Shield & crossed spears emblem on front wall
    ctx.fillStyle = teamLight;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1, 1.3 * z);
    ctx.beginPath();
    ctx.arc(sx - hw * 0.25, sy - 6 * z, 4.8 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawBanner(ctx, sx - hw * 0.08, sy - 35 * z, z * 1.15, teamLight);
  } else if (b.type === 'archery_range') {
    // Back Timber Shooting Pavilion + Open Sandy Practice Yard + 2 Bright Bullseye Targets!
    // Back pavilion
    drawIsoBox(ctx, sx - hw * 0.24, sy - hh * 0.24, hw * 0.52, hh * 0.38, 19 * z, timberL, timberR, teamMain, false);
    drawPitchedRoof(
      ctx,
      sx - hw * 0.24,
      sy - hh * 0.24,
      hw * 0.56,
      hh * 0.42,
      19 * z,
      9 * z,
      teamLight,
      teamDark
    );
    // Two unmistakable red-white-gold bullseye targets on wooden stands in the front yard!
    const targets = [
      [sx + hw * 0.22, sy + hh * 0.22],
      [sx + hw * 0.48, sy + hh * 0.02],
    ];
    for (const [tx, ty] of targets) {
      // Tripod stand
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = Math.max(1.2, 1.6 * z);
      ctx.beginPath();
      ctx.moveTo(tx - 3 * z, ty + 4 * z);
      ctx.lineTo(tx, ty - 7 * z);
      ctx.lineTo(tx + 3 * z, ty + 4 * z);
      ctx.stroke();
      // Target rings
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(tx, ty - 6 * z, 5.2 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(tx, ty - 6 * z, 3.4 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(tx, ty - 6 * z, 1.5 * z, 0, Math.PI * 2);
      ctx.fill();
    }
    drawBanner(ctx, sx - hw * 0.24, sy - 30 * z, z, teamLight);
  } else if (b.type === 'stable') {
    // Rustic Timber Horse Barn on back half + Fenced Wooden Paddock & Horse in front!
    drawIsoBox(ctx, sx - hw * 0.22, sy - hh * 0.22, hw * 0.5, hh * 0.42, 20 * z, '#9e6839', '#734a26', '#b87b46', true);
    drawPitchedRoof(
      ctx,
      sx - hw * 0.22,
      sy - hh * 0.22,
      hw * 0.55,
      hh * 0.46,
      20 * z,
      11 * z,
      teamMain,
      teamDark
    );
    // Hay bale outside barn
    ctx.fillStyle = '#eab308';
    ctx.fillRect(sx - hw * 0.46, sy + 2 * z, 8 * z, 5 * z);
    // Front wooden fenced paddock
    ctx.strokeStyle = '#8c5828';
    ctx.lineWidth = Math.max(1.4, 2 * z);
    ctx.beginPath();
    ctx.moveTo(sx - hw * 0.05, sy + hh * 0.65);
    ctx.lineTo(sx + hw * 0.68, sy + hh * 0.12);
    ctx.lineTo(sx + hw * 0.38, sy - hh * 0.12);
    ctx.stroke();
    // Paddock fence posts
    for (const [fx, fy] of [
      [sx - hw * 0.05, sy + hh * 0.65],
      [sx + hw * 0.32, sy + hh * 0.38],
      [sx + hw * 0.68, sy + hh * 0.12],
    ]) {
      ctx.fillStyle = '#6b3f1c';
      ctx.fillRect(fx - 1.4 * z, fy - 6 * z, 2.8 * z, 7 * z);
    }
    // Horse standing inside paddock
    const hx = sx + hw * 0.24;
    const hy = sy + hh * 0.22;
    ctx.fillStyle = '#7c431d';
    ctx.beginPath();
    ctx.ellipse(hx, hy - 4 * z, 6.2 * z, 3.6 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(hx - 4 * z, hy - 2 * z, 1.5 * z, 4.5 * z);
    ctx.fillRect(hx + 2.5 * z, hy - 2 * z, 1.5 * z, 4.5 * z);
    ctx.beginPath();
    ctx.arc(hx + 5.5 * z, hy - 7.5 * z, 2.4 * z, 0, Math.PI * 2);
    ctx.fill();
    drawBanner(ctx, sx - hw * 0.22, sy - 33 * z, z, teamLight);
  } else if (b.type === 'blacksmith') {
    // Dark Stone Smithy Forge + Tall Smoking Stone Chimney + Bright Glowing Hearth + Iron Anvil
    drawIsoBox(ctx, sx - hw * 0.06, sy - hh * 0.06, hw * 0.64, hh * 0.64, 20 * z, '#6b7280', '#4b5563', '#374151', false);
    drawPitchedRoof(ctx, sx - hw * 0.06, sy - hh * 0.06, hw * 0.68, hh * 0.68, 20 * z, 9 * z, '#52525b', '#27272a');
    // Tall prominent stone smokestack chimney
    drawIsoBox(ctx, sx - hw * 0.28, sy - 20 * z, hw * 0.18, hh * 0.18, 22 * z, '#9ca3af', '#52525b', '#1f2937', false);
    drawSmokePuff(ctx, sx - hw * 0.28, sy - 43 * z, z * 1.1, timeSec, b.id);
    // Open Glowing Orange-Yellow Forge Hearth
    const flicker = 0.88 + Math.sin(timeSec * 12 + b.id) * 0.12;
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(sx + hw * 0.22, sy + hh * 0.16, 6.5 * z, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(sx + hw * 0.22, sy + hh * 0.16, 4.8 * z * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(sx + hw * 0.22, sy + hh * 0.16, 2.5 * z * flicker, 0, Math.PI * 2);
    ctx.fill();
    // Dark Iron Anvil outside
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx - hw * 0.26, sy + hh * 0.34, 8 * z, 3.2 * z);
    ctx.fillRect(sx - hw * 0.22, sy + hh * 0.34 + 3 * z, 4.5 * z, 3 * z);
  } else if (b.type === 'market') {
    // Open Cobblestone Plaza + 3 Colorful Striped Merchant Stalls + Crates & Barrels
    const stalls = [
      { ox: -hw * 0.26, oy: -hh * 0.24, c1: teamLight, c2: '#fef3c7' },
      { ox: hw * 0.26, oy: -hh * 0.14, c1: '#eab308', c2: '#fef3c7' },
      { ox: -hw * 0.08, oy: hh * 0.24, c1: '#dc2626', c2: '#fef3c7' },
    ];
    for (const st of stalls) {
      const mx = sx + st.ox;
      const my = sy + st.oy;
      // Wooden counter
      drawIsoBox(ctx, mx, my, hw * 0.28, hh * 0.28, 7 * z, '#9a6838', '#6e4722', '#c89b62', false);
      // Support posts
      ctx.strokeStyle = '#5c3618';
      ctx.lineWidth = Math.max(1.2, 1.5 * z);
      ctx.beginPath();
      ctx.moveTo(mx - hw * 0.22, my - 6 * z);
      ctx.lineTo(mx - hw * 0.22, my - 15 * z);
      ctx.moveTo(mx + hw * 0.22, my - 6 * z);
      ctx.lineTo(mx + hw * 0.22, my - 15 * z);
      ctx.stroke();
      // Striped Merchant Awning Canopy
      drawPitchedRoof(ctx, mx, my, hw * 0.32, hh * 0.32, 14 * z, 6 * z, st.c1, st.c2);
    }
    // Trade crates & barrels
    ctx.fillStyle = '#b46a34';
    ctx.fillRect(sx + hw * 0.26, sy + hh * 0.2, 6.5 * z, 5.5 * z);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + hw * 0.26, sy + hh * 0.2, 6.5 * z, 5.5 * z);
  } else if (b.type === 'siege_workshop') {
    // Broad Timber Engineering Workshop + Projecting Wooden Crane Arm + Giant Spoked Wheel + Boulders
    drawIsoBox(ctx, sx - hw * 0.1, sy - hh * 0.1, hw * 0.68, hh * 0.6, 22 * z, '#855830', '#5c3b1e', '#a16d3e', true);
    drawPitchedRoof(ctx, sx - hw * 0.1, sy - hh * 0.1, hw * 0.72, hh * 0.64, 22 * z, 10 * z, teamMain, '#6b4220');
    // Projecting wooden crane boom arm
    ctx.strokeStyle = '#d6a36c';
    ctx.lineWidth = Math.max(2, 2.8 * z);
    ctx.beginPath();
    ctx.moveTo(sx + hw * 0.12, sy - 22 * z);
    ctx.lineTo(sx + hw * 0.68, sy - 34 * z);
    ctx.stroke();
    // Hanging rope & boulder
    ctx.strokeStyle = '#e5d6bc';
    ctx.lineWidth = Math.max(1, 1.3 * z);
    ctx.beginPath();
    ctx.moveTo(sx + hw * 0.64, sy - 33 * z);
    ctx.lineTo(sx + hw * 0.64, sy - 16 * z);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(sx + hw * 0.64, sy - 14 * z, 3.6 * z, 0, Math.PI * 2);
    ctx.fill();
    // Giant spoked siege wheel leaning against left wall
    const wx = sx - hw * 0.34;
    const wy = sy + hh * 0.28;
    ctx.strokeStyle = '#5c3317';
    ctx.lineWidth = Math.max(1.5, 2.2 * z);
    ctx.beginPath();
    ctx.arc(wx, wy - 5 * z, 6.5 * z, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 6 * z, wy - 5 * z);
    ctx.lineTo(wx + 6 * z, wy - 5 * z);
    ctx.moveTo(wx, wy - 11 * z);
    ctx.lineTo(wx, wy + 1 * z);
    ctx.stroke();
  } else if (b.type === 'monastery') {
    // Tall Pale Limestone Cathedral / Abbey + Glowing Stained-Glass Windows + Golden Cross Steeple
    drawIsoBox(ctx, sx, sy, hw * 0.68, hh * 0.68, 28 * z, '#e2e8f0', '#94a3b8', '#cbd5e1', true);
    drawPitchedRoof(ctx, sx, sy, hw * 0.72, hh * 0.72, 28 * z, 16 * z, teamMain, teamDark);
    // Luminous stained-glass arched windows
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(sx - hw * 0.34, sy - 10 * z, 3.5 * z, Math.PI, 0);
    ctx.lineTo(sx - hw * 0.34 + 3.5 * z, sy - 4 * z);
    ctx.lineTo(sx - hw * 0.34 - 3.5 * z, sy - 4 * z);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(sx + hw * 0.32, sy - 12 * z, 3.2 * z, Math.PI, 0);
    ctx.lineTo(sx + hw * 0.32 + 3.2 * z, sy - 6 * z);
    ctx.lineTo(sx + hw * 0.32 - 3.2 * z, sy - 6 * z);
    ctx.closePath();
    ctx.fill();
    // Tall Golden Steeple Cross
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(2, 2.6 * z);
    ctx.beginPath();
    ctx.moveTo(sx, sy - 44 * z);
    ctx.lineTo(sx, sy - 59 * z);
    ctx.moveTo(sx - 5.2 * z, sy - 53 * z);
    ctx.lineTo(sx + 5.2 * z, sy - 53 * z);
    ctx.stroke();
  } else if (b.type === 'university') {
    // Grand Classical Academy with Pillared Colonnade + Ribbed Observatory Dome & Gold Finial
    drawIsoBox(ctx, sx, sy, hw * 0.76, hh * 0.76, 24 * z, '#e5dcc8', '#a89b82', '#cbd5e1', true);
    // Classical white colonnade pillars along front left wall
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 3; i++) {
      const px = sx - hw * 0.56 + i * hw * 0.2;
      const py = sy - 2 * z + i * hh * 0.22;
      ctx.fillRect(px - 1.5 * z, py - 15 * z, 3 * z, 15 * z);
    }
    // Grand Observatory Dome on roof!
    ctx.fillStyle = teamMain;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 26 * z, hw * 0.44, 17 * z, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1.2, 1.8 * z);
    ctx.stroke();
    // Gold dome finial spire
    ctx.beginPath();
    ctx.moveTo(sx, sy - 43 * z);
    ctx.lineTo(sx, sy - 51 * z);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(sx, sy - 51 * z, 2.4 * z, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fire flicker if heavily damaged (< 50% HP)
  if (b.completed && b.hp < b.maxHp * 0.5) {
    const f = Math.sin(timeSec * 14 + b.id) * 2.5 * z;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(sx + f, sy - 18 * z, 5 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(sx + f * 0.5, sy - 17 * z, 2.8 * z, 0, Math.PI * 2);
    ctx.fill();
  }

  // HP Bar & Production Progress Bar when selected or damaged/constructing
  if (!shrouded && (selected || !b.completed || b.hp < b.maxHp || b.queue.length > 0)) {
    const barW = Math.max(28, b.size * 22 * z);
    const barY =
      sy -
      (b.type === 'castle'
        ? 82
        : b.type === 'town_center' || b.type === 'monastery' || b.type === 'university'
          ? 62
          : b.type === 'watch_tower'
            ? 60
            : 46) *
        z;

    if (selected || !b.completed || b.hp < b.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(sx - barW / 2 - 1, barY - 1, barW + 2, 5);
      const ratio = Math.max(0, Math.min(1, b.hp / b.maxHp));
      ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
      ctx.fillRect(sx - barW / 2, barY, barW * ratio, 3.5);
    }

    if (b.owner === 1 && b.queue.length > 0) {
      const q = b.queue[0];
      const prog = Math.max(0, Math.min(1, 1 - q.remainingTime / q.totalTime));
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(sx - barW / 2 - 1, barY + 5, barW + 2, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx - barW / 2, barY + 5.5, barW * prog, 3);
    }
  }

  // Rally Point Line & Flag if player's production building is selected
  if (selected && b.owner === 1 && BUILDING_DEFS[b.type].trains.length > 0) {
    const rTile =
      state.tiles[
        Math.max(0, Math.min(state.height - 1, Math.floor(b.rallyY))) * state.width +
          Math.max(0, Math.min(state.width - 1, Math.floor(b.rallyX)))
      ];
    const rallyPos = gridToScreen(
      b.rallyX,
      b.rallyY,
      rTile ? rTile.elevation : 0,
      cam,
      viewportW,
      viewportH
    );
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(rallyPos.sx, rallyPos.sy);
    ctx.stroke();
    ctx.restore();
    drawBanner(ctx, rallyPos.sx, rallyPos.sy, z, '#3b82f6');
  }

  ctx.restore();
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  height: number,
  leftColor: string,
  rightColor: string,
  topColor: string,
  withDoor = true
): void {
  ctx.strokeStyle = 'rgba(28, 20, 12, 0.55)';
  ctx.lineWidth = 1;

  // Left wall
  ctx.fillStyle = leftColor;
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx, cy + hh - height);
  ctx.lineTo(cx - hw, cy - height);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right wall
  ctx.fillStyle = rightColor;
  ctx.beginPath();
  ctx.moveTo(cx, cy + hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx + hw, cy - height);
  ctx.lineTo(cx, cy + hh - height);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Arched wooden doorway on primary structures
  if (withDoor && hw > 14 && height > 13) {
    const doorW = hw * 0.24;
    const doorH = Math.min(height * 0.52, 11);
    const dx = cx + hw * 0.35;
    const dy = cy + hh * 0.65;
    ctx.fillStyle = '#26180d';
    ctx.beginPath();
    ctx.moveTo(dx - doorW * 0.5, dy);
    ctx.lineTo(dx - doorW * 0.5, dy - doorH);
    ctx.lineTo(dx + doorW * 0.5, dy - doorH - doorW * 0.25);
    ctx.lineTo(dx + doorW * 0.5, dy - doorW * 0.25);
    ctx.closePath();
    ctx.fill();
  }

  // Top face
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh - height);
  ctx.lineTo(cx + hw, cy - height);
  ctx.lineTo(cx, cy + hh - height);
  ctx.lineTo(cx - hw, cy - height);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  color: string
): void {
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = Math.max(1, 1.4 * z);
  ctx.beginPath();
  ctx.moveTo(x, y + 4 * z);
  ctx.lineTo(x, y - 11 * z);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 11 * z);
  ctx.lineTo(x + 9 * z, y - 8 * z);
  ctx.lineTo(x, y - 5 * z);
  ctx.closePath();
  ctx.fill();
}

function drawUnit(
  ctx: CanvasRenderingContext2D,
  _state: GameState,
  u: UnitEntity,
  elev: number,
  selected: boolean,
  cam: CameraState,
  viewportW: number,
  viewportH: number
): void {
  const { sx, sy } = gridToScreen(u.x, u.y, elev, cam, viewportW, viewportH);
  const z = cam.zoom;
  const isP1 = u.owner === 1;
  const teamMain = isP1 ? '#2563eb' : '#dc2626';
  const teamLight = isP1 ? '#60a5fa' : '#f87171';

  const isMoving = u.order === 'move' || u.order === 'attack_move' || u.path.length > 0;
  const bob = isMoving ? Math.abs(Math.sin(u.animTime * 9)) * 2.2 * z : 0;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2 * z, 7.5 * z, 4 * z, 0, 0, Math.PI * 2);
  ctx.fill();

  // Selection ellipse
  if (selected) {
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1.5 * z, 10.5 * z, 5.5 * z, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (u.type === 'mangonel' || u.type === 'trebuchet') {
    // Siege Engine rendering
    const isTreb = u.type === 'trebuchet';
    ctx.fillStyle = '#78502b';
    ctx.fillRect(sx - 10 * z, sy - (isTreb ? 22 : 12) * z, 20 * z, (isTreb ? 20 : 11) * z);
    ctx.fillStyle = teamMain;
    ctx.fillRect(sx - 8 * z, sy - (isTreb ? 16 : 9) * z, 16 * z, 4 * z);
    // Wheels
    ctx.fillStyle = '#3f2a17';
    ctx.beginPath();
    ctx.arc(sx - 7 * z, sy + 1 * z, 3.8 * z, 0, Math.PI * 2);
    ctx.arc(sx + 7 * z, sy + 1 * z, 3.8 * z, 0, Math.PI * 2);
    ctx.fill();
  } else if (u.type === 'scout' || u.type === 'knight') {
    // Cavalry rendering (Horse + Rider)
    const isKnight = u.type === 'knight';
    ctx.fillStyle = isKnight ? '#d6d3d1' : '#854d27';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 6 * z - bob, 8.5 * z, 5 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isKnight) {
      // Team horse barding
      ctx.fillStyle = teamMain;
      ctx.fillRect(sx - 6 * z, sy - 8 * z - bob, 12 * z, 4.5 * z);
    }
    // Horse head
    const dirSign = Math.cos(u.facing) >= 0 ? 1 : -1;
    ctx.fillStyle = isKnight ? '#cbd5e1' : '#713f1e';
    ctx.beginPath();
    ctx.arc(sx + dirSign * 8 * z, sy - 11 * z - bob, 3.5 * z, 0, Math.PI * 2);
    ctx.fill();
    // Rider torso & helm
    ctx.fillStyle = teamLight;
    ctx.fillRect(sx - 3 * z, sy - 16 * z - bob, 6 * z, 7 * z);
    ctx.fillStyle = isKnight ? '#e2e8f0' : '#f5d0a9';
    ctx.beginPath();
    ctx.arc(sx, sy - 19 * z - bob, 3 * z, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Foot unit (Villager, Militia, Spearman, Archer, Skirmisher, Monk)
    // Legs
    ctx.fillStyle = '#3f2e21';
    ctx.fillRect(sx - 3 * z, sy - 5 * z, 2.2 * z, 6 * z);
    ctx.fillRect(sx + 0.8 * z, sy - 5 * z, 2.2 * z, 6 * z);

    // Tunic / Armor
    ctx.fillStyle = u.type === 'monk' ? '#f8fafc' : teamMain;
    ctx.beginPath();
    ctx.roundRect(sx - 4.5 * z, sy - 14 * z - bob, 9 * z, 9.5 * z, 2 * z);
    ctx.fill();

    if (u.type === 'monk') {
      ctx.fillStyle = teamLight;
      ctx.fillRect(sx - 4.5 * z, sy - 11 * z - bob, 9 * z, 2.4 * z);
    }

    // Head / Helmet
    const armoredHead = u.type === 'militia' || u.type === 'spearman';
    ctx.fillStyle = armoredHead ? '#cbd5e1' : '#f3cfa4';
    ctx.beginPath();
    ctx.arc(sx, sy - 17 * z - bob, 3.3 * z, 0, Math.PI * 2);
    ctx.fill();

    // Weapon / Carried Bundle cue
    const dirSign = Math.cos(u.facing) >= 0 ? 1 : -1;
    if (u.type === 'spearman') {
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = Math.max(1.2, 1.8 * z);
      ctx.beginPath();
      ctx.moveTo(sx - dirSign * 3 * z, sy - 7 * z - bob);
      ctx.lineTo(sx + dirSign * 11 * z, sy - 22 * z - bob);
      ctx.stroke();
    } else if (u.type === 'militia') {
      // Sword + Shield
      ctx.fillStyle = teamLight;
      ctx.beginPath();
      ctx.arc(sx - dirSign * 4.5 * z, sy - 10 * z - bob, 3.6 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = Math.max(1.2, 1.8 * z);
      ctx.beginPath();
      ctx.moveTo(sx + dirSign * 4 * z, sy - 10 * z - bob);
      ctx.lineTo(sx + dirSign * 9 * z, sy - 18 * z - bob);
      ctx.stroke();
    } else if (u.type === 'archer' || u.type === 'skirmisher') {
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = Math.max(1.2, 1.6 * z);
      ctx.beginPath();
      ctx.arc(sx + dirSign * 4 * z, sy - 11 * z - bob, 5 * z, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    } else if (u.type === 'monk') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = Math.max(1.2, 1.8 * z);
      ctx.beginPath();
      ctx.moveTo(sx + dirSign * 5 * z, sy - 3 * z - bob);
      ctx.lineTo(sx + dirSign * 5 * z, sy - 21 * z - bob);
      ctx.stroke();
    } else if (u.type === 'villager' && u.carryAmount > 0 && u.carryType) {
      const bundleColors = {
        food: '#ef4444',
        wood: '#92400e',
        gold: '#facc15',
        stone: '#cbd5e1',
      };
      ctx.fillStyle = bundleColors[u.carryType];
      ctx.beginPath();
      ctx.arc(sx + dirSign * 5 * z, sy - 11 * z - bob, 3.2 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Unit HP bar when selected or injured
  if (selected || u.hp < u.maxHp) {
    const bw = 18 * z;
    const by = sy - 25 * z;
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, 4.2);
    const ratio = Math.max(0, Math.min(1, u.hp / u.maxHp));
    ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
    ctx.fillRect(sx - bw / 2, by, bw * ratio, 2.8);
  }
}

/**
 * Renders Classic AoE2 45-degree Diamond Isometric Minimap!
 */
export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cam: CameraState,
  mainViewW: number,
  mainViewH: number,
  miniW: number,
  miniH: number
): void {
  ctx.clearRect(0, 0, miniW, miniH);
  ctx.fillStyle = '#120e0a';
  ctx.fillRect(0, 0, miniW, miniH);

  const cx = miniW * 0.5;
  const pad = 4;
  const halfW = miniW * 0.5 - pad;
  const halfH = miniH * 0.5 - pad;

  // Clip to diamond border
  drawDiamond(ctx, cx, miniH * 0.5, halfW, halfH);
  ctx.save();
  ctx.clip();

  ctx.fillStyle = '#090807';
  ctx.fillRect(0, 0, miniW, miniH);

  const invN = 1 / state.width;
  const stepPx = Math.max(2, Math.ceil(miniW / state.width));

  for (let gy = 0; gy < state.height; gy++) {
    const row = gy * state.width;
    for (let gx = 0; gx < state.width; gx++) {
      const t = state.tiles[row + gx];
      if (t.fog === 0) continue;
      const nx = (gx - gy) * invN; // -1 .. 1
      const ny = (gx + gy) * invN - 1; // -1 .. 1
      const px = cx + nx * halfW;
      const py = miniH * 0.5 + ny * halfH;

      if (t.terrain === 'water') ctx.fillStyle = '#1d4ed8';
      else if (t.terrain === 'shallows') ctx.fillStyle = '#38bdf8';
      else if (t.terrain === 'sand') ctx.fillStyle = '#ca8a04';
      else if (t.terrain === 'dirt') ctx.fillStyle = '#785a3a';
      else ctx.fillStyle = t.fog === 2 ? '#4d7c2f' : '#2f4b1d';

      ctx.fillRect(px - stepPx * 0.5, py - stepPx * 0.5, stepPx + 0.6, stepPx + 0.6);
    }
  }

  // Resources on explored tiles
  for (const r of state.resources) {
    if (r.amount <= 0) continue;
    const t = state.tiles[r.gy * state.width + r.gx];
    if (!t || t.fog === 0) continue;
    const px = cx + (r.gx - r.gy) * invN * halfW;
    const py = miniH * 0.5 + ((r.gx + r.gy) * invN - 1) * halfH;
    ctx.fillStyle =
      r.type === 'gold'
        ? '#facc15'
        : r.type === 'stone'
          ? '#cbd5e1'
          : r.type === 'wood'
            ? '#166534'
            : '#dc2626';
    ctx.fillRect(px - 1, py - 1, 2.2, 2.2);
  }

  // Buildings
  for (const b of state.buildings) {
    if (b.hp <= 0) continue;
    const t = state.tiles[b.gy * state.width + b.gx];
    if (!t || t.fog === 0) continue;
    const px = cx + (b.gx - b.gy) * invN * halfW;
    const py = miniH * 0.5 + ((b.gx + b.gy) * invN - 1) * halfH;
    ctx.fillStyle = b.owner === 1 ? '#60a5fa' : '#f87171';
    ctx.fillRect(px - 2, py - 2, 4, 4);
  }

  // Units
  for (const u of state.units) {
    if (u.hp <= 0) continue;
    const tx = Math.max(0, Math.min(state.width - 1, Math.floor(u.x)));
    const ty = Math.max(0, Math.min(state.height - 1, Math.floor(u.y)));
    if (u.owner !== 1 && state.tiles[ty * state.width + tx]?.fog !== 2) continue;
    const px = cx + (u.x - u.y) * invN * halfW;
    const py = miniH * 0.5 + ((u.x + u.y) * invN - 1) * halfH;
    ctx.fillStyle = u.owner === 1 ? '#93c5fd' : '#fca5a5';
    ctx.fillRect(px - 1.3, py - 1.3, 2.6, 2.6);
  }

  // Camera viewport box
  const topLeft = screenToGrid(0, 0, cam, mainViewW, mainViewH);
  const botRight = screenToGrid(mainViewW, mainViewH, cam, mainViewW, mainViewH);
  const camCenter = screenToGrid(mainViewW * 0.5, mainViewH * 0.5, cam, mainViewW, mainViewH);
  const cpx = cx + (camCenter.gx - camCenter.gy) * invN * halfW;
  const cpy = miniH * 0.5 + ((camCenter.gx + camCenter.gy) * invN - 1) * halfH;
  const boxW = Math.max(12, Math.abs((botRight.gx - botRight.gy - (topLeft.gx - topLeft.gy)) * invN * halfW));
  const boxH = Math.max(8, Math.abs((botRight.gx + botRight.gy - (topLeft.gx + topLeft.gy)) * invN * halfH));

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(cpx - boxW * 0.5, cpy - boxH * 0.5, boxW, boxH);

  ctx.restore();

  // Gold diamond frame
  drawDiamond(ctx, cx, miniH * 0.5, halfW, halfH);
  ctx.strokeStyle = '#c89b3c';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function minimapPointToGrid(
  mx: number,
  my: number,
  miniW: number,
  miniH: number,
  mapSize: number
): { gx: number; gy: number } | null {
  const pad = 4;
  const halfW = miniW * 0.5 - pad;
  const halfH = miniH * 0.5 - pad;
  const nx = (mx - miniW * 0.5) / halfW;
  const ny = (my - miniH * 0.5) / halfH;
  if (Math.abs(nx) + Math.abs(ny) > 1.08) return null;

  // Solve (gx - gy)/N = nx and (gx + gy)/N - 1 = ny
  const sum = (ny + 1) * mapSize;
  const diff = nx * mapSize;
  const gx = Math.max(1, Math.min(mapSize - 2, (sum + diff) * 0.5));
  const gy = Math.max(1, Math.min(mapSize - 2, (sum - diff) * 0.5));
  return { gx, gy };
}
