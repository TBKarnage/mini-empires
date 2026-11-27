import { soundEngine } from '../audio/soundEngine';
import {
  AGE_LABELS,
  AGE_ORDER,
  BUILDING_DEFS,
  TECH_DEFS,
  UNIT_DEFS,
} from '../engine/data';
import type { AgeId, PlayerState } from '../engine/types';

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
          <h2 className="modal-title">📜 Imperial Tech Tree &amp; Unit Counters</h2>
          <button
            id="btn-close-techtree"
            type="button"
            className="aoe-btn"
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
          >
            ✕ Close
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-section">
            <h3>⚖️ Combat Counter Triangle (Armor Classes &amp; Elevation)</h3>
            <div className="stat-tags" style={{ gap: 8 }}>
              <span className="stat-chip">🔱 Spearman beats 🐎 Cavalry (+15)</span>
              <span className="stat-chip">🎯 Skirmisher beats 🏹 Archer (+5 &amp; Pierce Armor)</span>
              <span className="stat-chip">⚔️ Militia / 🛡️ Knight beats 🎯 Skirmisher</span>
              <span className="stat-chip">🏹 Archer beats ⚔️ Infantry from range</span>
              <span className="stat-chip">☄️ Mangonel &amp; 🏗️ Trebuchet crush 🏰 Buildings</span>
              <span className="stat-chip">⛰️ High Ground grants +25% damage</span>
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
                <h3>
                  Age {AGE_LABELS[age].numeral}: {AGE_LABELS[age].name}{' '}
                  {unlocked ? '✅' : '🔒'}
                </h3>
                <div style={{ fontSize: 12, color: 'var(--parchment-200)', marginBottom: 8 }}>
                  <strong>Buildings:</strong>{' '}
                  {buildings.map((b) => `${b.icon} ${b.name}`).join(' · ')}
                </div>
                {units.length > 0 && (
                  <div style={{ fontSize: 12, color: 'var(--parchment-200)', marginBottom: 8 }}>
                    <strong>Units:</strong>{' '}
                    {units.map((u) => `${u.icon} ${u.name} (${u.roleTag})`).join(' · ')}
                  </div>
                )}
                {techs.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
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
                          {t.icon} {t.name} {done ? '✓' : ''}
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
