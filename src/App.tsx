import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { soundEngine } from './audio/soundEngine';
import { BottomHud } from './components/BottomHud';
import { GameIcon } from './components/GameIcon';
import { HowToPlayModal } from './components/HowToPlayModal';
import { SettingsModal } from './components/SettingsModal';
import { TechTreeModal } from './components/TechTreeModal';
import { TitleScreen } from './components/TitleScreen';
import { TopResourceBar } from './components/TopResourceBar';
import { VictoryModal } from './components/VictoryModal';
import type { AppSettings } from './config/appDefaults';
import {
  addClickMarker,
  cancelProductionItem,
  commandUnitsAttackBuilding,
  commandUnitsAttackUnit,
  commandUnitsBuildOrFarm,
  commandUnitsGatherNode,
  commandUnitsMove,
  findIdleVillagers,
  marketTrade,
  placeBuildingFoundation,
  queueResearchTech,
  queueTrainUnit,
  setUnitsStance,
  stopUnits,
} from './engine/commands';
import { BUILDING_DEFS } from './engine/data';
import {
  type CameraState,
  gridToScreen,
  gridToWorld,
  screenToGrid,
} from './engine/isoMath';
import { createNewGameState } from './engine/mapGen';
import {
  minimapPointToGrid,
  renderMinimap,
  renderWorldCanvas,
} from './engine/renderer';
import { calculateMatchScoreAndStars, stepSimulation } from './engine/simulation';
import type {
  BuildingType,
  DifficultyId,
  GameState,
  MapThemeId,
  MatchRecord,
  ResourceType,
  SimSoundEvent,
  TechId,
  UnitStance,
  UnitType,
} from './engine/types';
import {
  clearSkirmishState,
  loadBestStars,
  loadMatchHistory,
  loadSettings,
  loadSkirmishState,
  recordMatchResult,
  saveSettings,
  saveSkirmishState,
} from './utils/storage';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [screen, setScreen] = useState<'title' | 'game'>('title');
  const [savedGameMeta, setSavedGameMeta] = useState<GameState | null>(() => loadSkirmishState());
  const [bestStars, setBestStars] = useState<Record<DifficultyId, number>>(() => loadBestStars());
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>(() => loadMatchHistory());

  const [showSettings, setShowSettings] = useState(false);
  const [showTechTree, setShowTechTree] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [paused, setPaused] = useState(false);
  const [saveFlash, setSaveFlash] = useState(false);

  // Selection & Command Mode states
  const [selectedUnitIds, setSelectedUnitIds] = useState<number[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(null);
  const [placingBuilding, setPlacingBuilding] = useState<BuildingType | null>(null);
  const [attackMoveArmed, setAttackMoveArmed] = useState(false);
  const [touchDragMode, setTouchDragMode] = useState<'pan' | 'box'>('pan');
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 740 : false
  );
  const [mobileMinimapOpen, setMobileMinimapOpen] = useState(true);

  useEffect(() => {
    const onResize = () => {
      setIsCompactViewport(window.innerWidth <= 740);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Snapshot of GameState synced at ~10Hz and on immediate HUD actions while canvas runs at 60fps
  const [hudState, setHudState] = useState<GameState | null>(null);

  const gameRef = useRef<GameState | null>(null);
  const matchRecordedRef = useRef(false);
  const idleCycleIdxRef = useRef(0);

  const syncHud = useCallback(() => {
    if (gameRef.current) {
      setHudState({
        ...gameRef.current,
        players: {
          1: { ...gameRef.current.players[1], resources: { ...gameRef.current.players[1].resources } },
          2: { ...gameRef.current.players[2], resources: { ...gameRef.current.players[2].resources } },
        },
        units: [...gameRef.current.units],
        buildings: [...gameRef.current.buildings],
      });
    }
  }, []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const camRef = useRef<CameraState>({ x: 0, y: 0, zoom: 0.95 });
  const keysDownRef = useRef<Set<string>>(new Set());
  const hoverGridRef = useRef<{ gx: number; gy: number } | null>(null);
  const dragBoxRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  // Multi-pointer gesture tracking (pan, drag-box, pinch-zoom)
  const pointersRef = useRef<
    Map<number, { x: number; y: number; startX: number; startY: number; button: number; pointerType: string }>
  >(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const lastClickUnitRef = useRef<{ unitId: number; type: UnitType; time: number } | null>(null);

  // Sync audio preferences
  useEffect(() => {
    soundEngine.setPreferences(settings.soundEnabled, settings.musicEnabled);
  }, [settings.soundEnabled, settings.musicEnabled]);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
    soundEngine.setPreferences(next.soundEnabled, next.musicEnabled);
  }, []);

  const centerCameraOnGrid = useCallback((gx: number, gy: number) => {
    const g = gameRef.current;
    const elev =
      g && gx >= 0 && gy >= 0 && gx < g.width && gy < g.height
        ? g.tiles[Math.floor(gy) * g.width + Math.floor(gx)]?.elevation ?? 0
        : 0;
    const { wx, wy } = gridToWorld(gx, gy, elev);
    camRef.current.x = wx;
    camRef.current.y = wy;
  }, []);

  const centerOnTownCenter = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    const tc = g.buildings.find((b) => b.owner === 1 && b.type === 'town_center' && b.hp > 0);
    if (tc) {
      centerCameraOnGrid(tc.gx + 1.5, tc.gy + 1.5);
      setSelectedUnitIds([]);
      setSelectedBuildingId(tc.id);
      setPlacingBuilding(null);
      soundEngine.playUiClick();
    } else {
      const firstUnit = g.units.find((u) => u.owner === 1 && u.hp > 0);
      if (firstUnit) centerCameraOnGrid(firstUnit.x, firstUnit.y);
    }
  }, [centerCameraOnGrid]);

  const getInitialZoom = () =>
    window.innerWidth < 540 ? 0.72 : window.innerWidth < 820 ? 0.86 : 0.98;

  const startNewGame = useCallback(
    (opts: { difficulty: DifficultyId; mapTheme: MapThemeId; fastStart: boolean }) => {
      soundEngine.unlock();
      const st = createNewGameState({
        difficulty: opts.difficulty,
        mapTheme: opts.mapTheme,
        fastStart: opts.fastStart,
        revealFog: settings.sandboxRevealFog,
      });
      gameRef.current = st;
      setHudState(st);
      matchRecordedRef.current = false;
      setSelectedUnitIds([]);
      setSelectedBuildingId(null);
      setPlacingBuilding(null);
      setAttackMoveArmed(false);
      setPaused(false);
      setScreen('game');
      // Center on Player 1 Town Center
      const tc = st.buildings.find((b) => b.owner === 1 && b.type === 'town_center');
      if (tc) {
        const { wx, wy } = gridToWorld(tc.gx + 1.5, tc.gy + 1.5, 0);
        camRef.current = { x: wx, y: wy, zoom: getInitialZoom() };
      }
    },
    [settings.sandboxRevealFog]
  );

  const resumeSavedGame = useCallback(() => {
    soundEngine.unlock();
    const loaded = loadSkirmishState();
    if (!loaded) return;
    gameRef.current = loaded;
    setHudState(loaded);
    matchRecordedRef.current = loaded.status !== 'playing';
    setSelectedUnitIds([]);
    setSelectedBuildingId(null);
    setPlacingBuilding(null);
    setAttackMoveArmed(false);
    setPaused(false);
    setScreen('game');
    const tc = loaded.buildings.find((b) => b.owner === 1 && b.type === 'town_center');
    if (tc) {
      const { wx, wy } = gridToWorld(tc.gx + 1.5, tc.gy + 1.5, 0);
      camRef.current = { x: wx, y: wy, zoom: getInitialZoom() };
    }
  }, []);

  const handleQuickSave = useCallback(() => {
    if (!gameRef.current) return;
    soundEngine.playUiClick();
    saveSkirmishState(gameRef.current);
    setSavedGameMeta(gameRef.current);
    setSaveFlash(true);
    window.setTimeout(() => setSaveFlash(false), 1200);
  }, []);

  const refreshSavedData = useCallback(() => {
    setSettings(loadSettings());
    setSavedGameMeta(loadSkirmishState());
    setBestStars(loadBestStars());
    setMatchHistory(loadMatchHistory());
  }, []);

  // Keyboard shortcuts & WASD / Arrow camera panning
  useEffect(() => {
    if (screen !== 'game') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      keysDownRef.current.add(key);

      if (key === 'escape') {
        if (placingBuilding) setPlacingBuilding(null);
        else if (attackMoveArmed) setAttackMoveArmed(false);
        else if (showHowTo) setShowHowTo(false);
        else if (showTechTree) setShowTechTree(false);
        else if (showSettings) setShowSettings(false);
      } else if (key === 'h') {
        centerOnTownCenter();
      } else if (key === 'a' && selectedUnitIds.length > 0) {
        setAttackMoveArmed((v) => !v);
      } else if (key === 's' && selectedUnitIds.length > 0 && gameRef.current) {
        stopUnits(gameRef.current, selectedUnitIds);
        syncHud();
      } else if (key === '.' || key === ' ') {
        e.preventDefault();
        if (!gameRef.current) return;
        const idles = findIdleVillagers(gameRef.current, 1);
        if (idles.length > 0) {
          const pick = idles[idleCycleIdxRef.current % idles.length];
          idleCycleIdxRef.current++;
          setSelectedUnitIds([pick.id]);
          setSelectedBuildingId(null);
          centerCameraOnGrid(pick.x, pick.y);
          soundEngine.playSelectUnit(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    screen,
    placingBuilding,
    attackMoveArmed,
    showHowTo,
    showTechTree,
    showSettings,
    selectedUnitIds,
    centerOnTownCenter,
    centerCameraOnGrid,
    syncHud,
  ]);

  // Main 60FPS Simulation & Isometric Canvas Loop
  useEffect(() => {
    if (screen !== 'game') return;
    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let autoSaveTimer = 0;

    const frame = (now: number) => {
      const rawDt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const state = gameRef.current;
      const canvas = canvasRef.current;
      if (state && canvas) {
        // Resize canvas backing store cleanly to match DPR & container
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.max(1, Math.floor(rect.width * dpr));
        const targetH = Math.max(1, Math.floor(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        // Keyboard camera pan
        const keys = keysDownRef.current;
        const panSpeed = (420 / camRef.current.zoom) * rawDt;
        if (keys.has('arrowleft') || (keys.has('a') && selectedUnitIds.length === 0)) {
          camRef.current.x -= panSpeed;
        }
        if (keys.has('arrowright') || keys.has('d')) camRef.current.x += panSpeed;
        if (keys.has('arrowup') || keys.has('w')) camRef.current.y -= panSpeed;
        if (keys.has('arrowdown') || (keys.has('s') && selectedUnitIds.length === 0)) {
          camRef.current.y += panSpeed;
        }

        // Step simulation when not paused
        const isModalBlocking = showSettings || showTechTree || showHowTo;
        if (!paused && !isModalBlocking) {
          const events: SimSoundEvent[] = [];
          stepSimulation(state, rawDt, settings.sandboxRevealFog, events);
          for (const ev of events) {
            soundEngine.playSimEvent(ev);
          }

          // Record match victory/defeat once
          if (state.status !== 'playing' && !matchRecordedRef.current) {
            matchRecordedRef.current = true;
            const { score, stars } = calculateMatchScoreAndStars(state);
            recordMatchResult({
              id: `${Date.now()}`,
              dateIso: new Date().toISOString(),
              difficulty: state.difficulty,
              mapTheme: state.mapTheme,
              outcome: state.status,
              stars,
              score,
              durationSec: Math.round(state.elapsedSeconds),
              finalAge: state.players[1].age,
              enemiesDefeated: state.players[1].stats.enemiesDefeated,
              buildingsRazed: state.players[1].stats.buildingsRazed,
            });
            clearSkirmishState();
            refreshSavedData();
          }

          autoSaveTimer += rawDt;
          if (autoSaveTimer >= 25 && state.status === 'playing') {
            autoSaveTimer = 0;
            saveSkirmishState(state);
          }
        }

        // Render Isometric World
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderWorldCanvas(ctx, state, camRef.current, rect.width, rect.height, {
            selectedUnitIds: new Set(selectedUnitIds),
            selectedBuildingId,
            placingBuilding,
            hoverGrid: hoverGridRef.current,
            dragBox: dragBoxRef.current,
            showGrid: settings.showGrid,
            timeSec: now / 1000,
          });
          ctx.restore();
        }

        // Render Diamond Minimap (~10Hz) & sync HUD state
        hudTimer += rawDt;
        if (hudTimer >= 0.1) {
          hudTimer = 0;
          const miniCanvas = minimapRef.current;
          if (miniCanvas) {
            const mctx = miniCanvas.getContext('2d');
            if (mctx) {
              renderMinimap(
                mctx,
                state,
                camRef.current,
                rect.width,
                rect.height,
                miniCanvas.width,
                miniCanvas.height
              );
            }
          }
          syncHud();
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    screen,
    paused,
    showHowTo,
    showSettings,
    showTechTree,
    selectedUnitIds,
    selectedBuildingId,
    placingBuilding,
    settings.showGrid,
    settings.sandboxRevealFog,
    refreshSavedData,
    syncHud,
  ]);

  // Entity Hit-Testing at Screen Coordinates
  const hitTestScreen = (sx: number, sy: number, viewW: number, viewH: number) => {
    const state = gameRef.current;
    if (!state) return { unit: null, building: null, resource: null, grid: { gx: 0, gy: 0 } };

    const grid = screenToGrid(sx, sy, camRef.current, viewW, viewH, (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) return 0;
      return state.tiles[ty * state.width + tx].elevation;
    });

    // 1. Check Units (closest to cursor within hit radius)
    let bestUnit = null;
    let bestUnitDist = 22 * Math.max(0.8, camRef.current.zoom);
    for (const u of state.units) {
      if (u.hp <= 0) continue;
      const tx = Math.max(0, Math.min(state.width - 1, Math.floor(u.x)));
      const ty = Math.max(0, Math.min(state.height - 1, Math.floor(u.y)));
      if (u.owner !== 1 && state.tiles[ty * state.width + tx]?.fog !== 2) continue;
      const elev = state.tiles[ty * state.width + tx]?.elevation ?? 0;
      const pos = gridToScreen(u.x, u.y, elev, camRef.current, viewW, viewH);
      const d = Math.hypot(sx - pos.sx, sy - (pos.sy - 9 * camRef.current.zoom));
      if (d < bestUnitDist) {
        bestUnitDist = d;
        bestUnit = u;
      }
    }

    // 2. Check Buildings
    let hitBuilding = null;
    for (const b of state.buildings) {
      if (b.hp <= 0) continue;
      const tile = state.tiles[b.gy * state.width + b.gx];
      if (!tile || tile.fog === 0) continue;
      if (
        grid.gx >= b.gx - 0.25 &&
        grid.gx <= b.gx + b.size + 0.25 &&
        grid.gy >= b.gy - 0.25 &&
        grid.gy <= b.gy + b.size + 0.25
      ) {
        // Prefer non-farm over farm if overlapping edge
        if (!hitBuilding || hitBuilding.type === 'farm') {
          hitBuilding = b;
        }
      }
    }

    // 3. Check Resource Nodes
    let hitResource = null;
    let bestResDist = 1.0;
    for (const r of state.resources) {
      if (r.amount <= 0) continue;
      const tile = state.tiles[r.gy * state.width + r.gx];
      if (!tile || tile.fog === 0) continue;
      const d = Math.hypot(grid.gx - (r.gx + 0.5), grid.gy - (r.gy + 0.5));
      if (d < bestResDist) {
        bestResDist = d;
        hitResource = r;
      }
    }

    return { unit: bestUnit, building: hitBuilding, resource: hitResource, grid };
  };

  // Issue Contextual Right-Click / Touch Target Command
  const issueContextActionAt = (sx: number, sy: number, viewW: number, viewH: number): boolean => {
    const state = gameRef.current;
    if (!state) return false;
    const hit = hitTestScreen(sx, sy, viewW, viewH);

    // If a friendly production building is selected and no units selected, set Rally Point!
    if (selectedUnitIds.length === 0 && selectedBuildingId !== null) {
      const b = state.buildings.find((bld) => bld.id === selectedBuildingId && bld.owner === 1);
      if (b && BUILDING_DEFS[b.type].trains.length > 0) {
        b.rallyX = Math.max(1, Math.min(state.width - 2, hit.grid.gx));
        b.rallyY = Math.max(1, Math.min(state.height - 2, hit.grid.gy));
        addClickMarker(state, b.rallyX, b.rallyY, 'move');
        soundEngine.playCommandAck(false);
        return true;
      }
      return false;
    }

    const activeUnits = state.units.filter(
      (u) => selectedUnitIds.includes(u.id) && u.owner === 1 && u.hp > 0
    );
    if (activeUnits.length === 0) return false;

    const hasVillagers = activeUnits.some((u) => u.type === 'villager');

    if (attackMoveArmed) {
      commandUnitsMove(state, selectedUnitIds, hit.grid.gx, hit.grid.gy, true);
      addClickMarker(state, hit.grid.gx, hit.grid.gy, 'attack');
      setAttackMoveArmed(false);
      soundEngine.playCommandAck(true);
      return true;
    }

    if (hit.unit && hit.unit.owner !== 1) {
      commandUnitsAttackUnit(state, selectedUnitIds, hit.unit.id);
      addClickMarker(state, hit.unit.x, hit.unit.y, 'attack');
      soundEngine.playCommandAck(true);
      return true;
    }

    if (hit.building && hit.building.owner !== 1) {
      commandUnitsAttackBuilding(state, selectedUnitIds, hit.building.id);
      addClickMarker(
        state,
        hit.building.gx + hit.building.size * 0.5,
        hit.building.gy + hit.building.size * 0.5,
        'attack'
      );
      soundEngine.playCommandAck(true);
      return true;
    }

    if (hasVillagers && hit.resource) {
      commandUnitsGatherNode(state, selectedUnitIds, hit.resource.id);
      addClickMarker(state, hit.resource.gx + 0.5, hit.resource.gy + 0.5, 'gather');
      soundEngine.playCommandAck(false);
      return true;
    }

    if (
      hasVillagers &&
      hit.building &&
      hit.building.owner === 1 &&
      (!hit.building.completed ||
        hit.building.hp < hit.building.maxHp ||
        (hit.building.type === 'farm' && hit.building.farmFoodRemaining > 0))
    ) {
      commandUnitsBuildOrFarm(state, selectedUnitIds, hit.building.id);
      addClickMarker(
        state,
        hit.building.gx + hit.building.size * 0.5,
        hit.building.gy + hit.building.size * 0.5,
        'gather'
      );
      soundEngine.playCommandAck(false);
      return true;
    }

    commandUnitsMove(state, selectedUnitIds, hit.grid.gx, hit.grid.gy, false);
    addClickMarker(state, hit.grid.gx, hit.grid.gy, 'move');
    soundEngine.playCommandAck(false);
    return true;
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    soundEngine.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    pointersRef.current.set(e.pointerId, {
      x,
      y,
      startX: x,
      startY: y,
      button: e.button,
      pointerType: e.pointerType,
    });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      dragBoxRef.current = null;
      return;
    }

    if (gameRef.current) {
      const g = screenToGrid(x, y, camRef.current, rect.width, rect.height);
      hoverGridRef.current = { gx: Math.floor(g.gx), gy: Math.floor(g.gy) };
    }
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (gameRef.current) {
      const g = screenToGrid(x, y, camRef.current, rect.width, rect.height);
      hoverGridRef.current = { gx: Math.floor(g.gx), gy: Math.floor(g.gy) };
    }

    const ptr = pointersRef.current.get(e.pointerId);
    if (!ptr) return;

    const prevX = ptr.x;
    const prevY = ptr.y;
    ptr.x = x;
    ptr.y = y;

    // Two-finger pinch zoom & pan on iPad/phone
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchDistRef.current && pinchDistRef.current > 10) {
        const scale = dist / pinchDistRef.current;
        camRef.current.zoom = Math.max(0.55, Math.min(1.75, camRef.current.zoom * scale));
      }
      pinchDistRef.current = dist;
      camRef.current.x -= (x - prevX) * 0.5 / camRef.current.zoom;
      camRef.current.y -= (y - prevY) * 0.5 / camRef.current.zoom;
      return;
    }

    const totalMoved = Math.hypot(x - ptr.startX, y - ptr.startY);
    if (totalMoved < 6) return;

    const isMouseLeft = ptr.pointerType === 'mouse' && ptr.button === 0;
    const isMousePan = ptr.pointerType === 'mouse' && (ptr.button === 1 || ptr.button === 2);
    const isTouchBox = ptr.pointerType !== 'mouse' && touchDragMode === 'box';

    if ((isMouseLeft || isTouchBox) && !placingBuilding) {
      dragBoxRef.current = {
        x1: ptr.startX,
        y1: ptr.startY,
        x2: x,
        y2: y,
      };
    } else if (isMousePan || (ptr.pointerType !== 'mouse' && touchDragMode === 'pan')) {
      camRef.current.x -= (x - prevX) / camRef.current.zoom;
      camRef.current.y -= (y - prevY) / camRef.current.zoom;
    }
  };

  const handleCanvasPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ptr = pointersRef.current.get(e.pointerId);
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchDistRef.current = null;
    }
    if (!ptr || !gameRef.current) return;

    const state = gameRef.current;

    // Finish Drag-Box Selection
    if (dragBoxRef.current) {
      const b = dragBoxRef.current;
      dragBoxRef.current = null;
      const minX = Math.min(b.x1, b.x2);
      const maxX = Math.max(b.x1, b.x2);
      const minY = Math.min(b.y1, b.y2);
      const maxY = Math.max(b.y1, b.y2);

      const inside: number[] = [];
      for (const u of state.units) {
        if (u.owner !== 1 || u.hp <= 0) continue;
        const elev =
          state.tiles[Math.floor(u.y) * state.width + Math.floor(u.x)]?.elevation ?? 0;
        const pos = gridToScreen(u.x, u.y, elev, camRef.current, rect.width, rect.height);
        if (pos.sx >= minX && pos.sx <= maxX && pos.sy >= minY && pos.sy <= maxY) {
          inside.push(u.id);
        }
      }
      // Prefer military units if mixed box unless all are villagers (classic AoE2 smart box)
      const milInside = inside.filter((id) => {
        const u = state.units.find((unit) => unit.id === id);
        return u && u.type !== 'villager';
      });
      const finalSel = milInside.length > 0 ? milInside : inside;
      setSelectedUnitIds(finalSel);
      setSelectedBuildingId(null);
      if (finalSel.length > 0) {
        soundEngine.playSelectUnit(milInside.length === 0);
      }
      return;
    }

    const totalMoved = Math.hypot(x - ptr.startX, y - ptr.startY);
    if (totalMoved >= 10) return; // Was a camera pan drag

    // Mouse Right-Click => Context Command
    if (ptr.pointerType === 'mouse' && ptr.button === 2) {
      if (placingBuilding) {
        setPlacingBuilding(null);
        return;
      }
      issueContextActionAt(x, y, rect.width, rect.height);
      return;
    }

    // Building Placement Tap/Click
    if (placingBuilding) {
      const g = screenToGrid(x, y, camRef.current, rect.width, rect.height);
      const gx = Math.floor(g.gx);
      const gy = Math.floor(g.gy);
      const builders = state.units
        .filter((u) => selectedUnitIds.includes(u.id) && u.owner === 1 && u.type === 'villager')
        .map((u) => u.id);
      const placed = placeBuildingFoundation(state, 1, placingBuilding, gx, gy, builders);
      if (placed) {
        soundEngine.playCommandAck(false);
        // Keep placing walls if shift held, otherwise exit placement cleanly
        if (!e.shiftKey) {
          setPlacingBuilding(null);
        }
        syncHud();
      }
      return;
    }

    // Attack-Move armed tap/click
    if (attackMoveArmed && selectedUnitIds.length > 0) {
      issueContextActionAt(x, y, rect.width, rect.height);
      return;
    }

    const hit = hitTestScreen(x, y, rect.width, rect.height);

    // Friendly Unit Selection (with double-click/tap same-type selection!)
    if (hit.unit && hit.unit.owner === 1) {
      const now = performance.now();
      const prev = lastClickUnitRef.current;
      if (prev && prev.type === hit.unit.type && now - prev.time < 360) {
        // Select all visible friendly units of same type!
        const sameTypeIds = state.units
          .filter((u) => u.owner === 1 && u.hp > 0 && u.type === hit.unit!.type)
          .map((u) => u.id);
        setSelectedUnitIds(sameTypeIds);
      } else {
        setSelectedUnitIds([hit.unit.id]);
      }
      lastClickUnitRef.current = { unitId: hit.unit.id, type: hit.unit.type, time: now };
      setSelectedBuildingId(null);
      soundEngine.playSelectUnit(hit.unit.type === 'villager');
      return;
    }

    // Touch-first smart command: if Villagers are selected and user taps an unfinished building or Farm, work it!
    const hasVillagerSel = state.units.some(
      (u) => selectedUnitIds.includes(u.id) && u.owner === 1 && u.type === 'villager'
    );
    if (
      ptr.pointerType !== 'mouse' &&
      hasVillagerSel &&
      hit.building &&
      hit.building.owner === 1 &&
      (!hit.building.completed ||
        (hit.building.type === 'farm' && hit.building.farmFoodRemaining > 0))
    ) {
      issueContextActionAt(x, y, rect.width, rect.height);
      return;
    }

    // Friendly Building Selection
    if (hit.building && hit.building.owner === 1) {
      setSelectedUnitIds([]);
      setSelectedBuildingId(hit.building.id);
      soundEngine.playUiClick();
      return;
    }

    // On Touch (iPad/Phone), tapping resources, enemies, or ground while units are selected issues the contextual command!
    if (ptr.pointerType !== 'mouse' && selectedUnitIds.length > 0) {
      issueContextActionAt(x, y, rect.width, rect.height);
      return;
    }

    // Desktop Left-Click on empty ground deselects
    setSelectedUnitIds([]);
    setSelectedBuildingId(null);
  };

  const handleCanvasWheel = (e: ReactWheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    camRef.current.zoom = Math.max(0.55, Math.min(1.75, camRef.current.zoom * factor));
  };

  const handleContextMenu = (e: ReactMouseEvent) => {
    e.preventDefault();
  };

  if (screen === 'title' || !hudState) {
    return (
      <>
        <TitleScreen
          savedGame={savedGameMeta}
          bestStars={bestStars}
          matchHistory={matchHistory}
          onStartNewGame={startNewGame}
          onResumeSavedGame={resumeSavedGame}
          onOpenHowTo={() => setShowHowTo(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
        {showHowTo && <HowToPlayModal onClose={() => setShowHowTo(false)} />}
        {showSettings && (
          <SettingsModal
            settings={settings}
            inMatch={false}
            onUpdateSettings={handleUpdateSettings}
            onProgressReset={refreshSavedData}
            onClose={() => setShowSettings(false)}
          />
        )}
      </>
    );
  }

  const p1 = hudState.players[1];
  const idleVillagers = findIdleVillagers(hudState, 1);
  const selectedUnits = hudState.units.filter((u) => selectedUnitIds.includes(u.id) && u.hp > 0);
  const selectedBuilding =
    selectedBuildingId !== null
      ? hudState.buildings.find((b) => b.id === selectedBuildingId && b.hp > 0) ?? null
      : null;

  return (
    <div className="app-shell" onContextMenu={handleContextMenu}>
      {/* Visually-hidden semantic H1 during gameplay */}
      <h1
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
        }}
      >
        Mini Empires — Royal Skirmish
      </h1>

      <TopResourceBar
        player={p1}
        idleVillagerCount={idleVillagers.length}
        paused={paused}
        saveFlash={saveFlash}
        onCycleIdleVillager={() => {
          if (!gameRef.current) return;
          const liveIdles = findIdleVillagers(gameRef.current, 1);
          if (liveIdles.length === 0) return;
          const pick = liveIdles[idleCycleIdxRef.current % liveIdles.length];
          idleCycleIdxRef.current++;
          setSelectedUnitIds([pick.id]);
          setSelectedBuildingId(null);
          centerCameraOnGrid(pick.x, pick.y);
          soundEngine.playSelectUnit(true);
        }}
        onOpenTechTree={() => setShowTechTree(true)}
        onQuickSave={handleQuickSave}
        onTogglePause={() => setPaused((p) => !p)}
        onOpenHowTo={() => setShowHowTo(true)}
        onOpenSettings={() => setShowSettings(true)}
      />

      <main className="viewport-wrap">
        <canvas
          ref={canvasRef}
          id="world-canvas"
          className="world-canvas"
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          onWheel={handleCanvasWheel}
        />

        {hudState.alertMessage && <div className="alert-toast">{hudState.alertMessage}</div>}

        {placingBuilding && (
          <div className="placement-banner">
            <GameIcon name={placingBuilding} size={16} />
            <span>
              Tap green tile to place <strong>{BUILDING_DEFS[placingBuilding].name}</strong>
            </span>
            <button
              id="btn-cancel-placement"
              type="button"
              className="aoe-btn aoe-btn-danger"
              style={{ padding: '4px 9px', fontSize: 12 }}
              onClick={() => setPlacingBuilding(null)}
            >
              Cancel
            </button>
          </div>
        )}

        {/* Mobile Portrait Floating Collapsible Minimap (keeps Bottom HUD 100% full width!) */}
        {isCompactViewport && (
          <div className="mobile-minimap-dock">
            {mobileMinimapOpen ? (
              <div className="mobile-minimap-card">
                <canvas
                  ref={minimapRef}
                  id="minimap-canvas"
                  className="minimap-canvas mobile-minimap-canvas"
                  width={126}
                  height={80}
                  onPointerDown={(e) => {
                    const canvas = e.currentTarget;
                    const rect = canvas.getBoundingClientRect();
                    if (rect.width <= 0 || rect.height <= 0 || !gameRef.current) return;
                    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
                    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
                    const pt = minimapPointToGrid(
                      mx,
                      my,
                      canvas.width,
                      canvas.height,
                      gameRef.current.width
                    );
                    if (pt) centerCameraOnGrid(pt.gx, pt.gy);
                  }}
                  onPointerMove={(e) => {
                    if (e.buttons === 0) return;
                    const canvas = e.currentTarget;
                    const rect = canvas.getBoundingClientRect();
                    if (rect.width <= 0 || rect.height <= 0 || !gameRef.current) return;
                    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
                    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
                    const pt = minimapPointToGrid(
                      mx,
                      my,
                      canvas.width,
                      canvas.height,
                      gameRef.current.width
                    );
                    if (pt) centerCameraOnGrid(pt.gx, pt.gy);
                  }}
                />
                <button
                  id="btn-toggle-mobile-minimap"
                  type="button"
                  className="aoe-btn mobile-minimap-hide"
                  aria-label="Hide Minimap"
                  title="Hide Minimap"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setMobileMinimapOpen(false);
                  }}
                >
                  <GameIcon name="close" size={11} />
                </button>
              </div>
            ) : (
              <button
                id="btn-toggle-mobile-minimap"
                type="button"
                className="aoe-btn"
                style={{ padding: '5px 9px', fontSize: 12 }}
                onClick={() => {
                  soundEngine.playUiClick();
                  setMobileMinimapOpen(true);
                }}
              >
                <GameIcon name="map" size={14} />
                <span>Map</span>
              </button>
            )}
          </div>
        )}

        {/* Touch & Camera Helper Toolbar */}
        <div className="touch-toolbar">
          <button
            id="btn-touch-mode-toggle"
            type="button"
            className={`aoe-btn touch-tool-btn ${touchDragMode === 'box' ? 'aoe-btn-gold' : ''}`}
            onClick={() => {
              soundEngine.playUiClick();
              setTouchDragMode((m) => (m === 'pan' ? 'box' : 'pan'));
            }}
          >
            <GameIcon name={touchDragMode === 'pan' ? 'pan' : 'box_select'} size={14} />
            <span>{touchDragMode === 'pan' ? (isCompactViewport ? 'Pan' : 'Drag: Pan') : isCompactViewport ? 'Box' : 'Drag: Box Select'}</span>
          </button>
          <button
            id="btn-zoom-in"
            type="button"
            className="aoe-btn touch-tool-btn"
            aria-label="Zoom In"
            onClick={() => {
              camRef.current.zoom = Math.min(1.75, camRef.current.zoom * 1.18);
            }}
          >
            <GameIcon name="zoom_in" size={14} />
          </button>
          <button
            id="btn-zoom-out"
            type="button"
            className="aoe-btn touch-tool-btn"
            aria-label="Zoom Out"
            onClick={() => {
              camRef.current.zoom = Math.max(0.55, camRef.current.zoom / 1.18);
            }}
          >
            <GameIcon name="zoom_out" size={14} />
          </button>
          {isCompactViewport && (
            <button
              id="btn-center-tc-float"
              type="button"
              className="aoe-btn touch-tool-btn"
              title="Center on Town Center"
              onClick={centerOnTownCenter}
            >
              <GameIcon name="home" size={14} />
              <span>Home</span>
            </button>
          )}
          {!isCompactViewport && selectedUnitIds.length > 0 && (
            <button
              id="btn-deselect-units"
              type="button"
              className="aoe-btn touch-tool-btn"
              onClick={() => setSelectedUnitIds([])}
            >
              <GameIcon name="close" size={12} />
              <span>Deselect ({selectedUnitIds.length})</span>
            </button>
          )}
        </div>
      </main>

      <BottomHud
        state={hudState}
        selectedUnits={selectedUnits}
        selectedBuilding={selectedBuilding}
        placingBuilding={placingBuilding}
        attackMoveArmed={attackMoveArmed}
        isCompactViewport={isCompactViewport}
        minimapRef={minimapRef}
        onSelectBuildType={(bt) => setPlacingBuilding(bt)}
        onTrainUnit={(bId, ut) => {
          if (!gameRef.current) return;
          queueTrainUnit(gameRef.current, bId, ut);
          syncHud();
        }}
        onResearchTech={(bId, tid: TechId) => {
          if (!gameRef.current) return;
          queueResearchTech(gameRef.current, bId, tid);
          syncHud();
        }}
        onCancelQueue={(bId, idx) => {
          if (!gameRef.current) return;
          cancelProductionItem(gameRef.current, bId, idx);
          syncHud();
        }}
        onMarketTrade={(mode, res: Exclude<ResourceType, 'gold'>) => {
          if (!gameRef.current) return;
          marketTrade(gameRef.current, 1, mode, res);
          syncHud();
        }}
        onToggleAttackMove={() => setAttackMoveArmed((v) => !v)}
        onSetStance={(stance: UnitStance) => {
          if (!gameRef.current) return;
          setUnitsStance(gameRef.current, selectedUnitIds, stance);
          syncHud();
        }}
        onStopUnits={() => {
          if (!gameRef.current) return;
          stopUnits(gameRef.current, selectedUnitIds);
          syncHud();
        }}
        onFilterUnitType={(ut: UnitType) => {
          setSelectedUnitIds(
            selectedUnits.filter((u) => u.type === ut).map((u) => u.id)
          );
        }}
        onClearSelection={() => {
          setSelectedUnitIds([]);
          setSelectedBuildingId(null);
          setPlacingBuilding(null);
        }}
        onCenterTownCenter={centerOnTownCenter}
        onMinimapJump={(mx, my) => {
          const mini = minimapRef.current;
          if (!mini || !gameRef.current) return;
          const pt = minimapPointToGrid(mx, my, mini.width, mini.height, gameRef.current.width);
          if (pt) {
            centerCameraOnGrid(pt.gx, pt.gy);
          }
        }}
      />

      {showHowTo && <HowToPlayModal onClose={() => setShowHowTo(false)} />}

      {showTechTree && (
        <TechTreeModal player={p1} onClose={() => setShowTechTree(false)} />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          inMatch={true}
          onUpdateSettings={handleUpdateSettings}
          onSaveMatch={handleQuickSave}
          onExitToMenu={() => {
            if (gameRef.current) saveSkirmishState(gameRef.current);
            refreshSavedData();
            setShowSettings(false);
            setScreen('title');
          }}
          onProgressReset={() => {
            refreshSavedData();
            setShowSettings(false);
            setScreen('title');
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {hudState.status !== 'playing' && !hudState.sandboxContinue && (
        <VictoryModal
          state={hudState}
          onContinueSandbox={() => {
            if (gameRef.current) gameRef.current.sandboxContinue = true;
            syncHud();
          }}
          onPlayAgain={() =>
            startNewGame({
              difficulty: hudState.difficulty,
              mapTheme: hudState.mapTheme,
              fastStart: hudState.fastStart,
            })
          }
          onMainMenu={() => {
            refreshSavedData();
            setScreen('title');
          }}
        />
      )}
    </div>
  );
}
