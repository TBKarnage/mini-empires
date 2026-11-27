import { soundEngine } from '../audio/soundEngine';
import {
  AGE_LABELS,
  AGE_ORDER,
  BUILDING_DEFS,
  TECH_DEFS,
  UNIT_DEFS,
} from '../engine/data';
import type { AgeId, PlayerState } from '../engine/types';
import { GameIcon } from './GameIcon';

interface TechTreeModalProps {
  player: PlayerState;
  onClose: () => void;
}

export function TechTreeModal({ player, onClose }: TechTreeModalProps) {
  const currentAgeIdx = AGE_ORDER.indexOf(player.age);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Technology Tree">
      <div className="modal-card" style={{ maxWidth: 740 }} id="tech-tree-modal">
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <GameIcon name="tech_tree" size={20} />
            <span>Tech Tree &amp; Unit Counters</span>
          </h2>
          <button
            id="btn-close-techtree"
            type="button"
            className="aoe-btn"
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
          >
            <GameIcon name="close" size={14} />
            <span>Close</span>
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-section">
            <h3>Combat Counter Triangle (Armor Classes &amp; Elevation)</h3>
            <div className="stat-tags" style={{ gap: 6 }}>
              <span className="stat-chip">
                <GameIcon name="spearman" size={13} /> Spearman beats <GameIcon name="scout" size={13} /> Cavalry (+15)
              </span>
              <span className="stat-chip">
                <GameIcon name="skirmisher" size={13} /> Skirmisher beats <GameIcon name="archer" size={13} /> Archer (+5)
              </span>
              <span className="stat-chip">
                <GameIcon name="militia" size={13} /> Infantry / <GameIcon name="knight" size={13} /> Knight beats Skirmisher
              </span>
              <span className="stat-chip">
                <GameIcon name="archer" size={13} /> Archer beats Infantry from range
              </span>
              <span className="stat-chip">
                <GameIcon name="mangonel" size={13} /> Siege crushes <GameIcon name="castle" size={13} /> Buildings
              </span>
              <span className="stat-chip">
                <GameIcon name="mountain" size={13} /> High Ground grants +25% damage
              </span>
            </div>
          </div>

          {AGE_ORDER.map((age: AgeId, idx: number) => {
            const unlocked = idx <= currentAgeIdx;
            const buildings = Object.values(BUILDING_DEFS).filter((b) => b.age === age);
            const units = Object.values(UNIT_DEFS).filter((u) => u.age === age);
            const techs = Object.values(TECH_DEFS).filter(
              (t) => t.age === age && !t.advancesToAge
            );

            return (
              <div
                key={age}
                className="modal-section"
                style={{
                  borderColor: unlocked ? 'var(--gold-500)' : 'var(--stone-700)',
                  opacity: unlocked ? 1 : 0.78,
                }}
              >
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GameIcon name={unlocked ? 'check' : 'lock'} size={15} />
                  <span>
                    Age {AGE_LABELS[age].numeral}: {AGE_LABELS[age].name}
                  </span>
                </h3>
                <div className="tech-chip-row">
                  <strong style={{ fontSize: 12, color: 'var(--gold-300)' }}>Buildings:</strong>
                  {buildings.map((b) => (
                    <span key={b.type} className="stat-chip">
                      <GameIcon name={b.type} size={13} /> {b.name}
                    </span>
                  ))}
                </div>
                {units.length > 0 && (
                  <div className="tech-chip-row">
                    <strong style={{ fontSize: 12, color: 'var(--gold-300)' }}>Units:</strong>
                    {units.map((u) => (
                      <span key={u.type} className="stat-chip">
                        <GameIcon name={u.type} size={13} /> {u.name}
                      </span>
                    ))}
                  </div>
                )}
                {techs.length > 0 && (
                  <div className="tech-chip-row">
                    <strong style={{ fontSize: 12, color: 'var(--gold-300)' }}>Upgrades:</strong>
                    {techs.map((t) => {
                      const done = player.researched.includes(t.id);
                      return (
                        <span
                          key={t.id}
                          className="stat-chip"
                          style={{
                            borderColor: done ? '#4ade80' : undefined,
                            color: done ? '#86efac' : undefined,
                          }}
                        >
                          <GameIcon name={t.id} size={13} /> {t.name}
                          {done && <GameIcon name="check" size={12} />}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
