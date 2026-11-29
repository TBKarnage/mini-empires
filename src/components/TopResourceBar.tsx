import { soundEngine } from '../audio/soundEngine';
import { AGE_LABELS } from '../engine/data';
import type { PlayerState } from '../engine/types';
import { navigateToHub } from '../utils/hubNavigation';
import { GameIcon } from './GameIcon';

interface TopResourceBarProps {
  player: PlayerState;
  idleVillagerCount: number;
  paused: boolean;
  saveFlash: boolean;
  onCycleIdleVillager: () => void;
  onOpenTechTree: () => void;
  onQuickSave: () => void;
  onTogglePause: () => void;
  onOpenHowTo: () => void;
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
  onOpenHowTo,
  onOpenSettings,
}: TopResourceBarProps) {
  const { resources, popUsed, popCap, age } = player;
  const popHoused = popUsed >= popCap;

  return (
    <header className="top-bar top-bar-ingame">
      <div className="top-bar-hub">
        <button
          id="btn-hub-ingame"
          type="button"
          className="aoe-btn top-bar-hub-btn"
          onClick={() => {
            soundEngine.playUiClick();
            navigateToHub();
          }}
        >
          <GameIcon name="hub" size={14} />
          <span>Hub</span>
        </button>
      </div>

      <div className="resource-strip" aria-label="Player Resources">
        <span className="res-pill" title="Wood">
          <GameIcon name="wood" size={15} />
          <span id="res-wood">{Math.floor(resources.wood)}</span>
        </span>
        <span className="res-pill" title="Food">
          <GameIcon name="food" size={15} />
          <span id="res-food">{Math.floor(resources.food)}</span>
        </span>
        <span className="res-pill" title="Gold">
          <GameIcon name="gold" size={15} />
          <span id="res-gold">{Math.floor(resources.gold)}</span>
        </span>
        <span className="res-pill" title="Stone">
          <GameIcon name="stone" size={15} />
          <span id="res-stone">{Math.floor(resources.stone)}</span>
        </span>
        <span
          className={`res-pill ${popHoused ? 'res-pill-warn' : ''}`}
          title={popHoused ? 'Build more Houses!' : 'Population'}
        >
          <GameIcon name="pop" size={15} />
          <span id="res-pop">
            {popUsed}/{popCap}
          </span>
        </span>
      </div>

      <div className="top-bar-right">
        <div className="age-crest" title={`${AGE_LABELS[age].name}: ${AGE_LABELS[age].subtitle}`}>
          <GameIcon name="crown" size={15} />
          <span>{AGE_LABELS[age].numeral}</span>
          <span className="age-full-label">{AGE_LABELS[age].name}</span>
        </div>

        <button
          id="btn-idle-villager"
          type="button"
          className={`aoe-btn top-bar-icon-btn ${idleVillagerCount > 0 ? 'aoe-btn-gold' : ''}`}
          title="Select next Idle Villager"
          onClick={onCycleIdleVillager}
        >
          <GameIcon name="idle_villager" size={15} />
          <span>{idleVillagerCount}</span>
        </button>

        <button
          id="btn-open-techtree"
          type="button"
          className="aoe-btn top-bar-icon-btn"
          title="Tech Tree & Unit Counters"
          aria-label="Open Tech Tree"
          onClick={() => {
            soundEngine.playUiClick();
            onOpenTechTree();
          }}
        >
          <GameIcon name="tech_tree" size={16} />
        </button>

        <button
          id="btn-quick-save"
          type="button"
          className={`aoe-btn top-bar-icon-btn ${saveFlash ? 'aoe-btn-gold' : ''}`}
          title="Quick Save Skirmish"
          aria-label="Quick Save Skirmish"
          onClick={onQuickSave}
        >
          <GameIcon name={saveFlash ? 'check' : 'save'} size={16} />
        </button>

        <button
          id="btn-toggle-pause"
          type="button"
          className={`aoe-btn top-bar-icon-btn ${paused ? 'aoe-btn-active' : ''}`}
          title={paused ? 'Resume Game' : 'Pause Game'}
          aria-label={paused ? 'Resume Game' : 'Pause Game'}
          onClick={() => {
            soundEngine.playUiClick();
            onTogglePause();
          }}
        >
          <GameIcon name={paused ? 'play' : 'pause'} size={15} />
        </button>

        <button
          id="btn-howto-ingame"
          type="button"
          className="aoe-btn top-bar-icon-btn"
          aria-label="How to Play"
          title="How to Play"
          onClick={() => {
            soundEngine.playUiClick();
            onOpenHowTo();
          }}
        >
          <GameIcon name="help" size={16} />
        </button>

        <button
          id="btn-settings-ingame"
          type="button"
          className="aoe-btn top-bar-icon-btn"
          aria-label="Open Settings"
          title="Settings"
          onClick={() => {
            soundEngine.playUiClick();
            onOpenSettings();
          }}
        >
          <GameIcon name="settings" size={16} />
        </button>
      </div>
    </header>
  );
}
