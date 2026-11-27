import { soundEngine } from '../audio/soundEngine';
import { AGE_LABELS } from '../engine/data';
import type { PlayerState } from '../engine/types';
import { navigateToHub } from '../utils/hubNavigation';

interface TopResourceBarProps {
  player: PlayerState;
  idleVillagerCount: number;
  paused: boolean;
  saveFlash: boolean;
  onCycleIdleVillager: () => void;
  onOpenTechTree: () => void;
  onQuickSave: () => void;
  onTogglePause: () => void;
  onOpenSettings: () => void;
}

export function TopResourceBar({
  player,
  idleVillagerCount,
  paused,
  saveFlash,
  onCycleIdleVillager,
  onOpenTechTree,
  onQuickSave,
  onTogglePause,
  onOpenSettings,
}: TopResourceBarProps) {
  const { resources, popUsed, popCap, age } = player;
  const popHoused = popUsed >= popCap;

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <button
          id="btn-hub-ingame"
          type="button"
          className="aoe-btn"
          onClick={() => {
            soundEngine.playUiClick();
            navigateToHub();
          }}
        >
          ← Hub
        </button>

        <div className="resource-strip" aria-label="Player Resources">
          <span className="res-pill" title="Wood">
            🪵 <span id="res-wood">{Math.floor(resources.wood)}</span>
          </span>
          <span className="res-pill" title="Food">
            🌾 <span id="res-food">{Math.floor(resources.food)}</span>
          </span>
          <span className="res-pill" title="Gold">
            🪙 <span id="res-gold">{Math.floor(resources.gold)}</span>
          </span>
          <span className="res-pill" title="Stone">
            🪨 <span id="res-stone">{Math.floor(resources.stone)}</span>
          </span>
          <span
            className={`res-pill ${popHoused ? 'res-pill-warn' : ''}`}
            title={popHoused ? 'Build more Houses!' : 'Population'}
          >
            👥{' '}
            <span id="res-pop">
              {popUsed}/{popCap}
            </span>
          </span>
        </div>
      </div>

      <div className="top-bar-right">
        <div className="age-crest" title={AGE_LABELS[age].subtitle}>
          <span>👑 {AGE_LABELS[age].numeral}</span>
          <span className="age-full-label">{AGE_LABELS[age].name}</span>
        </div>

        <button
          id="btn-idle-villager"
          type="button"
          className={`aoe-btn ${idleVillagerCount > 0 ? 'aoe-btn-gold' : ''}`}
          title="Select next Idle Villager"
          onClick={onCycleIdleVillager}
        >
          ⛏️ {idleVillagerCount}
        </button>

        <button
          id="btn-open-techtree"
          type="button"
          className="aoe-btn"
          title="Tech Tree & Unit Counters"
          onClick={() => {
            soundEngine.playUiClick();
            onOpenTechTree();
          }}
        >
          📜
        </button>

        <button
          id="btn-quick-save"
          type="button"
          className={`aoe-btn ${saveFlash ? 'aoe-btn-gold' : ''}`}
          title="Quick Save Skirmish"
          onClick={onQuickSave}
        >
          {saveFlash ? '✓' : '💾'}
        </button>

        <button
          id="btn-toggle-pause"
          type="button"
          className={`aoe-btn ${paused ? 'aoe-btn-active' : ''}`}
          title={paused ? 'Resume Game' : 'Pause Game'}
          onClick={() => {
            soundEngine.playUiClick();
            onTogglePause();
          }}
        >
          {paused ? '▶️' : '⏸️'}
        </button>

        <button
          id="btn-settings-ingame"
          type="button"
          className="aoe-btn"
          aria-label="Open Settings"
          onClick={() => {
            soundEngine.playUiClick();
            onOpenSettings();
          }}
        >
          ⚙️
        </button>
      </div>
    </header>
  );
}
