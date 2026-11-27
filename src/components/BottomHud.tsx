import { useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { getEffectiveUnitStats, getUnitDisplayName } from '../engine/combat';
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
import { GameIcon } from './GameIcon';

interface BottomHudProps {
  state: GameState;
  selectedUnits: UnitEntity[];
  selectedBuilding: BuildingEntity | null;
  placingBuilding: BuildingType | null;
  attackMoveArmed: boolean;
  isCompactViewport: boolean;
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
  onClearSelection: () => void;
  onCenterTownCenter: () => void;
  onMinimapJump: (mx: number, my: number) => void;
}

function CostRow({ cost }: { cost: Partial<ResourceBag> }) {
  const entries: Array<{ key: ResourceType; amount: number }> = [];
  if (cost.food) entries.push({ key: 'food', amount: cost.food });
  if (cost.wood) entries.push({ key: 'wood', amount: cost.wood });
  if (cost.gold) entries.push({ key: 'gold', amount: cost.gold });
  if (cost.stone) entries.push({ key: 'stone', amount: cost.stone });
  return (
    <span className="cmd-card-cost-row">
      {entries.map((item) => (
        <span key={item.key} className="cmd-cost-chip">
          <GameIcon name={item.key} size={12} />
          <span>{item.amount}</span>
        </span>
      ))}
    </span>
  );
}

export function BottomHud({
  state,
  selectedUnits,
  selectedBuilding,
  placingBuilding,
  attackMoveArmed,
  isCompactViewport,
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
  onClearSelection,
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
    <section
      className={`bottom-hud ${isCompactViewport ? 'bottom-hud-compact' : ''}`}
      aria-label="Command Panel"
    >
      {/* Mobile Compact Inspector Strip — ensures portrait phones see HP, stats, filters, & queues */}
      {isCompactViewport && (
        <div className="hud-inspector-mobile">
          {primaryUnit && primaryStats ? (
            <div className="mobile-insp-row">
              <div className="mobile-insp-main">
                <span className="mobile-insp-title">
                  <GameIcon name={primaryUnit.type} size={15} />
                  <span>
                    {getUnitDisplayName(
                      primaryUnit.type,
                      state.players[primaryUnit.owner].researched
                    )}
                    {selectedUnits.length > 1 ? ` (${selectedUnits.length})` : ''}
                  </span>
                </span>
                {selectedUnits.length > 1 ? (
                  <div className="mobile-insp-chips">
                    {Array.from(unitCounts.entries()).map(([ut, count]) => (
                      <button
                        key={ut}
                        type="button"
                        className="aoe-btn mobile-mini-chip"
                        onClick={() => onFilterUnitType(ut)}
                      >
                        <GameIcon name={ut} size={12} />
                        <span>×{count}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="mobile-insp-meta">
                    HP {Math.ceil(primaryUnit.hp)}/{primaryUnit.maxHp} · Atk{' '}
                    {primaryStats.attacks.melee ?? primaryStats.attacks.pierce ?? 0}
                    {primaryUnit.carryType && primaryUnit.carryAmount > 0
                      ? ` · ${primaryUnit.carryAmount}/${primaryStats.carryCap}`
                      : ''}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="aoe-btn mobile-mini-chip"
                aria-label="Deselect"
                onClick={onClearSelection}
              >
                <GameIcon name="close" size={12} />
              </button>
            </div>
          ) : selectedBuilding ? (
            <div className="mobile-insp-row">
              <div className="mobile-insp-main">
                <span className="mobile-insp-title">
                  <GameIcon name={selectedBuilding.type} size={15} />
                  <span>{BUILDING_DEFS[selectedBuilding.type].name}</span>
                  <span className="mobile-insp-meta">
                    {Math.ceil(selectedBuilding.hp)}/{selectedBuilding.maxHp}
                  </span>
                </span>
                {selectedBuilding.queue.length > 0 && (
                  <div className="mobile-insp-chips">
                    {selectedBuilding.queue.map((q, idx) => {
                      const iconName =
                        q.kind === 'unit' && q.unitType
                          ? q.unitType
                          : q.techId
                            ? q.techId
                            : 'star';
                      return (
                        <button
                          key={`${idx}-${q.kind}-${q.unitType ?? q.techId ?? 'item'}`}
                          type="button"
                          className="aoe-btn mobile-mini-chip"
                          title="Tap to cancel & refund"
                          onClick={() => onCancelQueue(selectedBuilding.id, idx)}
                        >
                          <GameIcon name={iconName} size={12} />
                          <span>{Math.ceil(q.remainingTime)}s</span>
                          <GameIcon name="close" size={10} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="aoe-btn mobile-mini-chip"
                aria-label="Deselect"
                onClick={onClearSelection}
              >
                <GameIcon name="close" size={12} />
              </button>
            </div>
          ) : (
            <div className="mobile-insp-row">
              <span className="mobile-insp-hint">
                Tap a <strong>Villager</strong> to gather/build, or <strong>Town Center</strong> to train.
              </span>
              <button
                id="btn-center-tc"
                type="button"
                className="aoe-btn aoe-btn-gold mobile-mini-chip"
                onClick={onCenterTownCenter}
              >
                <GameIcon name="home" size={13} />
                <span>TC</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Left (or Full-Width on Phone): Contextual Command Grid */}
      <div className="hud-panel hud-cmd-panel">
        {hasVillagerSelected && (
          <>
            <div className="hud-tab-row">
              <button
                id="btn-build-tab-econ"
                type="button"
                className={`aoe-btn hud-tab-btn ${buildCategory === 'economy' ? 'aoe-btn-gold' : ''}`}
                onClick={() => {
                  soundEngine.playUiClick();
                  setBuildCategory('economy');
                }}
              >
                <GameIcon name="economy" size={14} />
                <span>Economy</span>
              </button>
              <button
                id="btn-build-tab-mil"
                type="button"
                className={`aoe-btn hud-tab-btn ${buildCategory === 'military' ? 'aoe-btn-gold' : ''}`}
                onClick={() => {
                  soundEngine.playUiClick();
                  setBuildCategory('military');
                }}
              >
                <GameIcon name="military" size={14} />
                <span>Military</span>
              </button>
              <button
                type="button"
                className="aoe-btn hud-tab-btn"
                onClick={() => {
                  soundEngine.playUiClick();
                  onStopUnits();
                }}
              >
                <GameIcon name="stop" size={14} />
                <span>Stop</span>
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
                        <GameIcon name={bt} size={16} />
                        <span className="cmd-card-name">{def.name}</span>
                      </span>
                      <span className="cmd-card-cost">
                        {unlocked ? (
                          <CostRow cost={def.cost} />
                        ) : (
                          <span className="cmd-cost-chip">
                            <GameIcon name="lock" size={11} />
                            <span>{def.age.toUpperCase()}</span>
                          </span>
                        )}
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
              <span className="cmd-card-top">
                <GameIcon name="sword" size={16} />
                <span className="cmd-card-name">Attack-Move</span>
              </span>
              <span className="cmd-card-cost">Tap ground (A)</span>
            </button>
            <button
              id="btn-stance-aggressive"
              type="button"
              className={`cmd-card-btn ${primaryUnit?.stance === 'aggressive' ? 'aoe-btn-active' : ''}`}
              onClick={() => onSetStance('aggressive')}
            >
              <span className="cmd-card-top">
                <GameIcon name="flame" size={16} />
                <span className="cmd-card-name">Aggressive</span>
              </span>
              <span className="cmd-card-cost">Pursue foes</span>
            </button>
            <button
              id="btn-stance-defensive"
              type="button"
              className={`cmd-card-btn ${primaryUnit?.stance === 'defensive' ? 'aoe-btn-active' : ''}`}
              onClick={() => onSetStance('defensive')}
            >
              <span className="cmd-card-top">
                <GameIcon name="shield" size={16} />
                <span className="cmd-card-name">Defensive</span>
              </span>
              <span className="cmd-card-cost">Guard area</span>
            </button>
            <button
              id="btn-stance-stand"
              type="button"
              className={`cmd-card-btn ${primaryUnit?.stance === 'stand_ground' ? 'aoe-btn-active' : ''}`}
              onClick={() => onSetStance('stand_ground')}
            >
              <span className="cmd-card-top">
                <GameIcon name="anchor" size={16} />
                <span className="cmd-card-name">Stand Ground</span>
              </span>
              <span className="cmd-card-cost">Hold spot</span>
            </button>
            <button
              id="btn-cmd-stop"
              type="button"
              className="cmd-card-btn"
              onClick={onStopUnits}
            >
              <span className="cmd-card-top">
                <GameIcon name="stop" size={16} />
                <span className="cmd-card-name">Stop</span>
              </span>
              <span className="cmd-card-cost">Halt orders (S)</span>
            </button>
          </div>
        )}

        {!hasVillagerSelected && !hasMilitarySelected && selectedBuilding && selectedBuilding.owner === 1 && (
          <div className="cmd-grid">
            {!selectedBuilding.completed ? (
              <div className="cmd-empty-note">
                Under construction ({Math.round(selectedBuilding.buildProgress * 100)}%) — select a Villager and tap to build faster!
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
                        <GameIcon name={ut} size={16} />
                        <span className="cmd-card-name">{dispName}</span>
                      </span>
                      <span className="cmd-card-cost">
                        {unlocked ? (
                          <CostRow cost={uDef.cost} />
                        ) : (
                          <span className="cmd-cost-chip">
                            <GameIcon name="lock" size={11} />
                            <span>{uDef.age.toUpperCase()}</span>
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}

                {/* Researchable Technologies & Age Advancements */}
                {BUILDING_DEFS[selectedBuilding.type].researches
                  .filter((tid) => !p1.researched.includes(tid))
                  .map((tid) => {
                    const tDef = TECH_DEFS[tid];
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
                          <GameIcon name={tid} size={16} />
                          <span className="cmd-card-name">{tDef.name}</span>
                        </span>
                        <span className="cmd-card-cost">
                          {check.reason && check.reason !== 'Insufficient resources' ? (
                            <span className="cmd-reason-text">{check.reason}</span>
                          ) : (
                            <CostRow cost={tDef.cost} />
                          )}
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
                        <span className="cmd-card-top">
                          <GameIcon name={res} size={15} />
                          <span className="cmd-card-name">Buy +100</span>
                        </span>
                        <span className="cmd-card-cost">
                          <span className="cmd-cost-chip">
                            <GameIcon name="gold" size={12} />
                            <span>-{res === 'stone' ? 145 : 125}</span>
                          </span>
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
                        <span className="cmd-card-top">
                          <GameIcon name={res} size={15} />
                          <span className="cmd-card-name">Sell -100</span>
                        </span>
                        <span className="cmd-card-cost">
                          <span className="cmd-cost-chip">
                            <GameIcon name="gold" size={12} />
                            <span>+{res === 'stone' ? 95 : 75}</span>
                          </span>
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
          <div className="cmd-empty-note">
            <strong style={{ color: 'var(--gold-300)' }}>Royal Advisor:</strong> Tap a{' '}
            <strong>Villager</strong> to gather trees/berries/gold or construct buildings, or tap your{' '}
            <strong>Town Center</strong> to train Villagers &amp; advance to the Feudal Age!
          </div>
        )}
      </div>

      {/* Center: Unit / Building Inspector (Desktop & iPad) */}
      {!isCompactViewport && (
        <div className="hud-panel hud-inspector-desktop">
          {primaryUnit && primaryStats && (
            <>
              <div className="inspector-header">
                <span className="inspector-title">
                  <GameIcon name={primaryUnit.type} size={16} />
                  <span>
                    {getUnitDisplayName(
                      primaryUnit.type,
                      state.players[primaryUnit.owner].researched
                    )}
                    {selectedUnits.length > 1 ? ` (${selectedUnits.length} selected)` : ''}
                  </span>
                </span>
                <span style={{ fontSize: 12, color: 'var(--parchment-200)', flexShrink: 0 }}>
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
                      style={{ padding: '4px 8px', fontSize: 12 }}
                      onClick={() => onFilterUnitType(ut)}
                    >
                      <GameIcon name={ut} size={14} />
                      <span>×{count}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="stat-tags">
                  <span className="stat-chip">{UNIT_DEFS[primaryUnit.type].roleTag}</span>
                  <span className="stat-chip">
                    <GameIcon name="sword" size={12} /> Atk:{' '}
                    {primaryStats.attacks.melee ?? primaryStats.attacks.pierce ?? 0}
                  </span>
                  <span className="stat-chip">
                    <GameIcon name="shield" size={12} /> Arm: {primaryStats.armors.melee ?? 0}/
                    {primaryStats.armors.pierce ?? 0}
                  </span>
                  {primaryStats.range > 0 && (
                    <span className="stat-chip">Range: {primaryStats.range}</span>
                  )}
                  {primaryUnit.carryType && primaryUnit.carryAmount > 0 && (
                    <span className="stat-chip">
                      <GameIcon name={primaryUnit.carryType} size={12} /> {primaryUnit.carryAmount}/
                      {primaryStats.carryCap}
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
                  <GameIcon name={selectedBuilding.type} size={16} />
                  <span>{BUILDING_DEFS[selectedBuilding.type].name}</span>
                </span>
                <span style={{ fontSize: 12, flexShrink: 0 }}>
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
                    const iconName =
                      q.kind === 'unit' && q.unitType
                        ? q.unitType
                        : q.techId
                          ? q.techId
                          : 'star';
                    return (
                      <button
                        key={`${idx}-${q.kind}-${q.unitType ?? q.techId ?? 'item'}`}
                        type="button"
                        className="aoe-btn"
                        style={{ padding: '3px 8px', fontSize: 11.5 }}
                        title="Click to cancel & refund"
                        onClick={() => onCancelQueue(selectedBuilding.id, idx)}
                      >
                        <GameIcon name={iconName} size={14} />
                        <span>{Math.ceil(q.remainingTime)}s</span>
                        <GameIcon name="close" size={11} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--parchment-400)', lineHeight: 1.35 }}>
                  {BUILDING_DEFS[selectedBuilding.type].description}
                </div>
              )}
            </>
          )}

          {!primaryUnit && !selectedBuilding && (
            <div style={{ fontSize: 12, color: 'var(--parchment-400)', lineHeight: 1.45 }}>
              <div>• Drag (or toggle Box Select) to select multiple units</div>
              <div>• Right-click or tap target to Move, Gather, Build, or Attack</div>
              <div>• Tap Minimap to jump camera across the valley</div>
            </div>
          )}
        </div>
      )}

      {/* Right: Diamond Isometric Minimap + Quick Jump (Desktop & iPad; floats in viewport on Phone Portrait) */}
      {!isCompactViewport && (
        <div className="minimap-box">
          <canvas
            ref={minimapRef}
            id="minimap-canvas"
            className="minimap-canvas"
            width={154}
            height={102}
            onPointerDown={handleMinimapPointer}
            onPointerMove={handleMinimapPointer}
          />
          <button
            id="btn-center-tc"
            type="button"
            className="aoe-btn"
            style={{ padding: '3px 10px', fontSize: 12, width: '100%' }}
            title="Center on Town Center (H)"
            onClick={onCenterTownCenter}
          >
            <GameIcon name="home" size={14} />
            <span>Home</span>
          </button>
        </div>
      )}
    </section>
  );
}
