import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameIcon } from './GameIcon';

interface HowToPlayModalProps {
  onClose: () => void;
}

type HowToTab = 'basics' | 'controls' | 'combat';

export function HowToPlayModal({ onClose }: HowToPlayModalProps) {
  const [activeTab, setActiveTab] = useState<HowToTab>('basics');

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="How to Play">
      <div className="modal-card" style={{ maxWidth: 680 }} id="howto-modal">
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <GameIcon name="help" size={20} />
            <span>How to Play Mini Empires</span>
          </h2>
          <button
            id="btn-close-howto"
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
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              id="tab-howto-basics"
              type="button"
              className={`aoe-btn ${activeTab === 'basics' ? 'aoe-btn-gold' : ''}`}
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab('basics');
              }}
            >
              <GameIcon name="town_center" size={14} />
              <span>Quick Start</span>
            </button>
            <button
              id="tab-howto-controls"
              type="button"
              className={`aoe-btn ${activeTab === 'controls' ? 'aoe-btn-gold' : ''}`}
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab('controls');
              }}
            >
              <GameIcon name="pan" size={14} />
              <span>Controls</span>
            </button>
            <button
              id="tab-howto-combat"
              type="button"
              className={`aoe-btn ${activeTab === 'combat' ? 'aoe-btn-gold' : ''}`}
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab('combat');
              }}
            >
              <GameIcon name="sword" size={14} />
              <span>Combat &amp; Tips</span>
            </button>
          </div>

          {activeTab === 'basics' && (
            <>
              <div className="modal-section">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GameIcon name="crown" size={15} />
                  <span>1. Goal of the Skirmish</span>
                </h3>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: 'var(--parchment-200)' }}>
                  Grow a thriving medieval settlement, advance through <strong>4 Ages</strong> (Dark → Feudal → Castle → Imperial),
                  forge a counter-army, and destroy the rival kingdom&apos;s <strong>Town Center</strong> and military buildings.
                </p>
              </div>

              <div className="modal-section">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GameIcon name="villager" size={15} />
                  <span>2. Gather Resources &amp; Expand</span>
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: 'var(--parchment-200)', lineHeight: 1.4 }}>
                  <div>
                    <strong style={{ color: 'var(--gold-300)' }}>• Put Villagers to Work:</strong> Select Villagers and tap (or right-click)
                    <span style={{ color: 'var(--parchment-100)' }}> Trees (Wood)</span>,
                    <span style={{ color: 'var(--parchment-100)' }}> Berry Bushes / Farms (Food)</span>,
                    <span style={{ color: 'var(--parchment-100)' }}> Gold Mines</span>, or
                    <span style={{ color: 'var(--parchment-100)' }}> Stone</span>.
                  </div>
                  <div>
                    <strong style={{ color: 'var(--gold-300)' }}>• Build Houses &amp; Economy:</strong> Open the <strong>Build</strong> tab in the bottom HUD
                    (or select a Villager) to place <strong>Houses</strong> (raises Population cap), <strong>Lumber/Mining Camps</strong> near resources, and <strong>Farms</strong>.
                  </div>
                  <div>
                    <strong style={{ color: 'var(--gold-300)' }}>• Train &amp; Advance Ages:</strong> Tap your <strong>Town Center</strong> to train more Villagers
                    and research the next Age once you have enough Food &amp; Gold.
                  </div>
                </div>
              </div>

              <div className="modal-section">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GameIcon name="barracks" size={15} />
                  <span>3. Raise an Army &amp; Upgrade</span>
                </h3>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: 'var(--parchment-200)' }}>
                  Construct a <strong>Barracks</strong>, <strong>Archery Range</strong>, <strong>Stable</strong>, <strong>Siege Workshop</strong>, or <strong>Castle</strong> to train troops.
                  Build a <strong>Blacksmith</strong> to research weapon and armor upgrades, or a <strong>Market</strong> to trade surplus resources for Gold.
                </p>
              </div>
            </>
          )}

          {activeTab === 'controls' && (
            <>
              <div className="modal-section">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GameIcon name="box_select" size={15} />
                  <span>Touch Controls (iPad &amp; Phone)</span>
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: 'var(--parchment-200)', lineHeight: 1.4 }}>
                  <div><strong style={{ color: 'var(--gold-300)' }}>• Tap:</strong> Select a unit or building. Double-tap a unit to select all nearby units of the same type.</div>
                  <div><strong style={{ color: 'var(--gold-300)' }}>• Tap to Command:</strong> With units selected, tap ground to <strong>Move</strong>, tap resources to <strong>Gather</strong>, or tap enemies to <strong>Attack</strong>.</div>
                  <div><strong style={{ color: 'var(--gold-300)' }}>• Drag Mode Toggle:</strong> Use the bottom-left <strong>Pan / Box Select</strong> button to switch between panning the map and drawing a multi-unit selection box.</div>
                  <div><strong style={{ color: 'var(--gold-300)' }}>• Zoom &amp; Minimap:</strong> Pinch with two fingers (or tap <strong>+ / −</strong>) to zoom; tap the diamond <strong>Minimap</strong> to jump anywhere.</div>
                </div>
              </div>

              <div className="modal-section">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GameIcon name="settings" size={15} />
                  <span>Mouse &amp; Keyboard Shortcuts</span>
                </h3>
                <div className="stat-tags" style={{ gap: 6 }}>
                  <span className="stat-chip">Left-click / Drag: Select or Box-Select</span>
                  <span className="stat-chip">Right-click: Move / Gather / Attack</span>
                  <span className="stat-chip">WASD / Arrows: Pan Map</span>
                  <span className="stat-chip">Mouse Wheel: Zoom</span>
                  <span className="stat-chip">H: Center Town Center</span>
                  <span className="stat-chip">. or Space: Next Idle Villager</span>
                  <span className="stat-chip">A: Arm Attack-Move</span>
                  <span className="stat-chip">S: Stop Selected Units</span>
                  <span className="stat-chip">Esc: Cancel / Close Menu</span>
                </div>
              </div>
            </>
          )}

          {activeTab === 'combat' && (
            <>
              <div className="modal-section">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GameIcon name="shield" size={15} />
                  <span>Unit Counter Triangle</span>
                </h3>
                <div className="stat-tags" style={{ gap: 6 }}>
                  <span className="stat-chip">
                    <GameIcon name="spearman" size={13} /> Spearman beats <GameIcon name="scout" size={13} /> Cavalry
                  </span>
                  <span className="stat-chip">
                    <GameIcon name="skirmisher" size={13} /> Skirmisher beats <GameIcon name="archer" size={13} /> Archer
                  </span>
                  <span className="stat-chip">
                    <GameIcon name="militia" size={13} /> Infantry / <GameIcon name="knight" size={13} /> Knight beats Skirmisher
                  </span>
                  <span className="stat-chip">
                    <GameIcon name="archer" size={13} /> Archer beats Infantry at range
                  </span>
                  <span className="stat-chip">
                    <GameIcon name="mangonel" size={13} /> Siege crushes <GameIcon name="castle" size={13} /> Buildings
                  </span>
                  <span className="stat-chip">
                    <GameIcon name="mountain" size={13} /> High Ground: +25% Damage
                  </span>
                </div>
              </div>

              <div className="modal-section">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GameIcon name="idle_villager" size={15} />
                  <span>Pro Tips for Victory</span>
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: 'var(--parchment-200)', lineHeight: 1.4 }}>
                  <div><strong style={{ color: 'var(--gold-300)' }}>• Watch Idle Villagers:</strong> Tap the glowing <strong>Idle Villager</strong> button in the top bar whenever its count is above 0.</div>
                  <div><strong style={{ color: 'var(--gold-300)' }}>• Use Attack-Move:</strong> Arm <strong>Attack-Move</strong> in the command panel before marching so troops fight enemies they meet on the road.</div>
                  <div><strong style={{ color: 'var(--gold-300)' }}>• Check the Tech Tree:</strong> Tap the <strong>Tech Tree</strong> icon in the top bar anytime to preview Age unlocks and unit counters.</div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
