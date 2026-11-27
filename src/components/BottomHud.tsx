import { useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  getEffectiveUnitStats,
  getUnitDisplayName,
} from '../engine/combat';
import { canAfford, checkTechAvailability } from '../engine/commands';
import {
  ageAtLeast,
  BUILDING_DEFS,
  TECH_DEFS,
  UNIT_DEFS,
  VILLAGER_BUILD_LIST,
} from '../engine/data';
import type {
  BuildingEntity,
  BuildingType,
  GameState,
  ResourceBag,
  ResourceType,
  TechId,
  UnitEntity,
  UnitStance,
  UnitType,
} from '../engine/types';

interface BottomHudProps {
  state: GameState;
  selectedUnits: UnitEntity[];
  selectedBuilding: BuildingEntity | null;
  placingBuilding: BuildingType | null;
  attackMoveArmed: boolean;
  minimapRef: RefObject<HTMLCanvasElement | null>;
  onSelectBuildType: (type: BuildingType | null) => void;
  onTrainUnit: (buildingId: number, unitType: UnitType) => void;
  onResearchTech: (buildingId: number, techId: TechId) => void;
  onCancelQueue: (buildingId: number, idx: number) => void;
  onMarketTrade: (mode: 'buy' | 'sell', res: Exclude<ResourceType, 'gold'>) => void;
  onToggleAttackMove: () => void;
  onSetStance: (stance: UnitStance) => void;
  onStopUnits: () => void;
  onFilterUnitType: (type: UnitType) => void;
  onCenterTownCenter: () => void;
  onMinimapJump: (mx: number, my: number) => void;
}

function formatCost(cost: Partial<ResourceBag>): string {
  const parts: string[] = [];
  if (cost.food) parts.push(`${cost.food}🌾`);
  if (cost.wood) parts.push(`${cost.wood}🪵`);
  if (cost.gold) parts.push(`${cost.gold}🪙`);
  if (cost.stone) parts.push(`${cost.stone}🪨`);
  return parts.join(' ');
}

export function BottomHud({
  state,
  selectedUnits,
  selectedBuilding,
  placingBuilding,
  attackMoveArmed,
  minimapRef,
  onSelectBuildType,
  onTrainUnit,
  onResearchTech,
  onCancelQueue,
  onMarketTrade,
  onToggleAttackMove,
  onSetStance,
  onStopUnits,
  onFilterUnitType,
  onCenterTownCenter,
  onMinimapJump,
}: BottomHudProps) {
  const [buildCategory, setBuildCategory] = useState<'economy' | 'military'>('economy');
  const p1 = state.players[1];

  const hasVillagerSelected = selectedUnits.some((u) => u.type === 'villager' && u.owner === 1);
  const hasMilitarySelected = selectedUnits.some((u) => u.type !== 'villager' && u.owner === 1);

  const handleMinimapPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.buttons === 0 && e.type === 'pointermove') return;
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
    onMinimapJump(mx, my);
  };

  // Group selected units by type for multi-select badges
  const unitCounts = new Map<UnitType, number>();
  for (const u of selectedUnits) {
    unitCounts.set(u.type, (unitCounts.get(u.type) ?? 0) + 1);
  }

  const primaryUnit = selectedUnits[0] ?? null;
  const primaryStats = primaryUnit
    ? getEffectiveUnitStats(primaryUnit.type, state.players[primaryUnit.owner])
    : null;

  return (
    <section className="bottom-hud" aria-label="Command Panel">
      {/* Left: Contextual Command Grid */}
      <div className="hud-panel">
        {hasVillagerSelected && (
          <>
            <div style={{ display: 'flex', gap: 5, marginBottom: 5, flexWrap: 'wrap' }}>
              <button
                id="btn-build-tab-econ"
                type="button"
                className={`aoe-btn ${buildCategory === 'economy' ? 'aoe-btn-gold' : ''}`}
                style={{ padding: '3px 8px', fontSize: 11.5 }}
                onClick={() => {
                  soundEngine.playUiClick();
                  setBuildCategory('economy');
                }}
              >
                🏠 Economy Build
              </button>
              <button
                id="btn-build-tab-mil"
                type="button"
                className={`aoe-btn ${buildCategory === 'military' ? 'aoe-btn-gold' : ''}`}
                style={{ padding: '3px 8px', fontSize: 11.5 }}
                onClick={() => {
                  soundEngine.playUiClick();
                  setBuildCategory('military');
                }}
              >
                🏰 Military Build
              </button>
              <button
                type="button"
                className="aoe-btn"
                style={{ padding: '3px 8px', fontSize: 11.5 }}
                onClick={() => {
                  soundEngine.playUiClick();
                  onStopUnits();
                }}
              >
                ✋ Stop
              </button>
            </div>

            <div className="cmd-grid">
              {VILLAGER_BUILD_LIST.filter((bt) => BUILDING_DEFS[bt].category === buildCategory).map(
                (bt) => {
                  const def = BUILDING_DEFS[bt];
                  const unlocked = ageAtLeast(p1.age, def.age);
                  const affordable = canAfford(p1.resources, def.cost);
                  const active = placingBuilding === bt;
                  return (
                    <button
                      key={bt}
                      id={`btn-build-${bt}`}
                      type="button"
                      disabled={!unlocked || !affordable}
                      className={`cmd-card-btn ${active ? 'aoe-btn-active' : ''}`}
                      title={`${def.name}: ${def.description}`}
                      onClick={() => {
                        soundEngine.playUiClick();
                        onSelectBuildType(active ? null : bt);
                      }}
                    >
                      <span className="cmd-card-top">
                        <span>{def.icon}</span>
                        <span>{def.name}</span>
                      </span>
                      <span className="cmd-card-cost">
                        {unlocked ? formatCost(def.cost) : `🔒 ${def.age.toUpperCase()}`}
                      </span>
                    </button>
                  );
                }
              )}
            </div>
          </>
        )}

        {!hasVillagerSelected && hasMilitarySelected && (
          <div className="cmd-grid">
            <button
              id="btn-cmd-attack-move"
              type="button"
              className={`cmd-card-btn ${attackMoveArmed ? 'aoe-btn-active' : ''}`}
              onClick={() => {
                soundEngine.playUiClick();
                onToggleAttackMove();
              }}
            >
              <span className="cmd-card-top">⚔️ Attack-Move</span>
              <span className="cmd-card-cost">Tap ground (A)</span>
            </button>
            <button
              id="btn-stance-aggressive"
              type="button"
              className={`cmd-card-btn ${primaryUnit?.stance === 'aggressive' ? 'aoe-btn-active' : ''}`}
              onClick={() => onSetStance('aggressive')}
            >
              <span className="cmd-card-top">🔥 Aggressive</span>
              <span className="cmd-card-cost">Pursue enemies</span>
            </button>
            <button
              id="btn-stance-defensive"
              type="button"
              className={`cmd-card-btn ${primaryUnit?.stance === 'defensive' ? 'aoe-btn-active' : ''}`}
              onClick={() => onSetStance('defensive')}
            >
              <span className="cmd-card-top">🛡️ Defensive</span>
              <span className="cmd-card-cost">Guard nearby</span>
            </button>
            <button
              id="btn-stance-stand"
              type="button"
              className={`cmd-card-btn ${primaryUnit?.stance === 'stand_ground' ? 'aoe-btn-active' : ''}`}
              onClick={() => onSetStance('stand_ground')}
            >
              <span className="cmd-card-top">⚓ Stand Ground</span>
              <span className="cmd-card-cost">Hold position</span>
            </button>
            <button
              id="btn-cmd-stop"
              type="button"
              className="cmd-card-btn"
              onClick={onStopUnits}
            >
              <span className="cmd-card-top">✋ Stop</span>
              <span className="cmd-card-cost">Halt orders (S)</span>
            </button>
          </div>
        )}

        {!hasVillagerSelected && !hasMilitarySelected && selectedBuilding && selectedBuilding.owner === 1 && (
          <div className="cmd-grid">
            {!selectedBuilding.completed ? (
              <div style={{ fontSize: 12.5, color: 'var(--parchment-200)', padding: 4 }}>
                🏗️ Under construction ({Math.round(selectedBuilding.buildProgress * 100)}%) — select a Villager and tap to speed up!
              </div>
            ) : (
              <>
                {/* Trainable Units */}
                {BUILDING_DEFS[selectedBuilding.type].trains.map((ut) => {
                  const uDef = UNIT_DEFS[ut];
                  const unlocked = ageAtLeast(p1.age, uDef.age);
                  const affordable = canAfford(p1.resources, uDef.cost);
                  const dispName = getUnitDisplayName(ut, p1.researched);
                  return (
                    <button
                      key={ut}
                      id={`btn-train-${ut}`}
                      type="button"
                      disabled={!unlocked || !affordable}
                      className="cmd-card-btn"
                      title={uDef.description}
                      onClick={() => {
                        soundEngine.playUiClick();
                        onTrainUnit(selectedBuilding.id, ut);
                      }}
                    >
                      <span className="cmd-card-top">
                        <span>{uDef.icon}</span>
                        <span>{dispName}</span>
                      </span>
                      <span className="cmd-card-cost">
                        {unlocked ? formatCost(uDef.cost) : `🔒 ${uDef.age.toUpperCase()}`}
                      </span>
                    </button>
                  );
                })}

                {/* Researchable Technologies & Age Advancements */}
                {BUILDING_DEFS[selectedBuilding.type].researches
                  .filter((tid) => !p1.researched.includes(tid))
                  .map((tid) => {
                    const tDef = TECH_DEFS[tid];
                    // Hide wrong-age advancement buttons so only the next Age shows up cleanly
                    if (tDef.advancesToAge && tDef.age !== p1.age) return null;
                    const check = checkTechAvailability(state, 1, tid);
                    return (
                      <button
                        key={tid}
                        id={`btn-tech-${tid}`}
                        type="button"
                        disabled={!check.available}
                        className={`cmd-card-btn ${tDef.advancesToAge ? 'aoe-btn-gold' : ''}`}
                        title={check.reason ? `${tDef.description} (${check.reason})` : tDef.description}
                        onClick={() => {
                          soundEngine.playUiClick();
                          onResearchTech(selectedBuilding.id, tid);
                        }}
                      >
                        <span className="cmd-card-top">
                          <span>{tDef.icon}</span>
                          <span>{tDef.name}</span>
                        </span>
                        <span className="cmd-card-cost">
                          {check.reason && check.reason !== 'Insufficient resources'
                            ? check.reason
                            : formatCost(tDef.cost)}
                        </span>
                      </button>
                    );
                  })}

                {/* Market Commodity Trading */}
                {selectedBuilding.type === 'market' && (
                  <>
                    {(['food', 'wood', 'stone'] as const).map((res) => (
                      <button
                        key={`buy-${res}`}
                        type="button"
                        className="cmd-card-btn"
                        disabled={p1.resources.gold < (res === 'stone' ? 145 : 125)}
                        onClick={() => {
                          soundEngine.playUiClick();
                          onMarketTrade('buy', res);
                        }}
                      >
                        <span className="cmd-card-top">Buy +100 {res}</span>
                        <span className="cmd-card-cost">
                          -{res === 'stone' ? 145 : 125}🪙
                        </span>
                      </button>
                    ))}
                    {(['food', 'wood', 'stone'] as const).map((res) => (
                      <button
                        key={`sell-${res}`}
                        type="button"
                        className="cmd-card-btn"
                        disabled={p1.resources[res] < 100}
                        onClick={() => {
                          soundEngine.playUiClick();
                          onMarketTrade('sell', res);
                        }}
                      >
                        <span className="cmd-card-top">Sell -100 {res}</span>
                        <span className="cmd-card-cost">
                          +{res === 'stone' ? 95 : 75}🪙
                        </span>
                      </button>
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        )}

        {!hasVillagerSelected && !hasMilitarySelected && !selectedBuilding && (
          <div style={{ fontSize: 12.5, color: 'var(--parchment-200)', lineHeight: 1.45 }}>
            <strong style={{ color: 'var(--gold-300)' }}>Royal Advisor:</strong> Tap a{' '}
            <strong>Villager</strong> to gather trees/berries/gold or construct buildings, or tap your{' '}
            <strong>Town Center</strong> to train Villagers &amp; advance to the Feudal Age!
          </div>
        )}
      </div>

      {/* Center: Unit / Building Inspector (Desktop & iPad) */}
      <div className="hud-panel hud-inspector-desktop">
        {primaryUnit && primaryStats && (
          <>
            <div className="inspector-header">
              <span className="inspector-title">
                {UNIT_DEFS[primaryUnit.type].icon}{' '}
                {getUnitDisplayName(
                  primaryUnit.type,
                  state.players[primaryUnit.owner].researched
                )}
                {selectedUnits.length > 1 ? ` (${selectedUnits.length} selected)` : ''}
              </span>
              <span style={{ fontSize: 12, color: 'var(--parchment-200)' }}>
                HP {Math.ceil(primaryUnit.hp)}/{primaryUnit.maxHp}
              </span>
            </div>
            <div className="hp-bar-track">
              <div
                className="hp-bar-fill"
                style={{ width: `${Math.min(100, (primaryUnit.hp / primaryUnit.maxHp) * 100)}%` }}
              />
            </div>

            {selectedUnits.length > 1 ? (
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {Array.from(unitCounts.entries()).map(([ut, count]) => (
                  <button
                    key={ut}
                    type="button"
                    className="aoe-btn"
                    style={{ padding: '3px 8px', fontSize: 12 }}
                    onClick={() => onFilterUnitType(ut)}
                  >
                    {UNIT_DEFS[ut].icon} ×{count}
                  </button>
                ))}
              </div>
            ) : (
              <div className="stat-tags">
                <span className="stat-chip">{UNIT_DEFS[primaryUnit.type].roleTag}</span>
                <span className="stat-chip">
                  ⚔️ Atk:{' '}
                  {primaryStats.attacks.melee ?? primaryStats.attacks.pierce ?? 0}
                </span>
                <span className="stat-chip">
                  🛡️ Arm: {primaryStats.armors.melee ?? 0}/{primaryStats.armors.pierce ?? 0}
                </span>
                {primaryStats.range > 0 && (
                  <span className="stat-chip">🎯 Range: {primaryStats.range}</span>
                )}
                {primaryUnit.carryType && primaryUnit.carryAmount > 0 && (
                  <span className="stat-chip">
                    🎒 {primaryUnit.carryAmount}/{primaryStats.carryCap} {primaryUnit.carryType}
                  </span>
                )}
              </div>
            )}
          </>
        )}

        {!primaryUnit && selectedBuilding && (
          <>
            <div className="inspector-header">
              <span className="inspector-title">
                {BUILDING_DEFS[selectedBuilding.type].icon}{' '}
                {BUILDING_DEFS[selectedBuilding.type].name}
              </span>
              <span style={{ fontSize: 12 }}>
                HP {Math.ceil(selectedBuilding.hp)}/{selectedBuilding.maxHp}
              </span>
            </div>
            <div className="hp-bar-track">
              <div
                className="hp-bar-fill"
                style={{
                  width: `${Math.min(100, (selectedBuilding.hp / selectedBuilding.maxHp) * 100)}%`,
                }}
              />
            </div>

            {selectedBuilding.queue.length > 0 ? (
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                {selectedBuilding.queue.map((q, idx) => {
                  const label =
                    q.kind === 'unit' && q.unitType
                      ? `${UNIT_DEFS[q.unitType].icon} ${Math.ceil(q.remainingTime)}s`
                      : q.techId
                        ? `${TECH_DEFS[q.techId].icon} ${Math.ceil(q.remainingTime)}s`
                        : '';
                  return (
                    <button
                      key={`${idx}-${label}`}
                      type="button"
                      className="aoe-btn"
                      style={{ padding: '2px 7px', fontSize: 11.5 }}
                      title="Click to cancel & refund"
                      onClick={() => onCancelQueue(selectedBuilding.id, idx)}
                    >
                      {label} ✕
                    </button>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: 11.5, color: 'var(--parchment-400)' }}>
                {BUILDING_DEFS[selectedBuilding.type].description}
              </div>
            )}
          </>
        )}

        {!primaryUnit && !selectedBuilding && (
          <div style={{ fontSize: 12, color: 'var(--parchment-400)' }}>
            <div>• Left-drag or toggle 🔲 Box to group-select units</div>
            <div>• Right-click (or tap target) to Move, Gather, Build, or Attack</div>
            <div>• Tap Minimap to jump camera across the valley</div>
          </div>
        )}
      </div>

      {/* Right: Diamond Isometric Minimap + Quick Jump */}
      <div className="minimap-box">
        <canvas
          ref={minimapRef}
          id="minimap-canvas"
          className="minimap-canvas"
          width={142}
          height={92}
          onPointerDown={handleMinimapPointer}
          onPointerMove={handleMinimapPointer}
        />
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            id="btn-center-tc"
            type="button"
            className="aoe-btn"
            style={{ padding: '2px 8px', fontSize: 11.5 }}
            title="Center on Town Center (H)"
            onClick={onCenterTownCenter}
          >
            🏛️ Home
          </button>
        </div>
      </div>
    </section>
  );
}
