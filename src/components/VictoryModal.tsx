import { soundEngine } from '../audio/soundEngine';
import { AGE_LABELS } from '../engine/data';
import { calculateMatchScoreAndStars } from '../engine/simulation';
import type { GameState } from '../engine/types';
import { GameIcon } from './GameIcon';

interface VictoryModalProps {
  state: GameState;
  onContinueSandbox: () => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function VictoryModal({
  state,
  onContinueSandbox,
  onPlayAgain,
  onMainMenu,
}: VictoryModalProps) {
  const isVictory = state.status === 'victory';
  const { score, stars } = calculateMatchScoreAndStars(state);
  const p1 = state.players[1];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Match Summary">
      <div className="modal-card" id="victory-modal" style={{ maxWidth: 520 }}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <GameIcon name={isVictory ? 'crown' : 'shield'} size={20} />
            <span>{isVictory ? 'Glorious Victory!' : 'Settlement Fallen'}</span>
          </h2>
        </div>

        <div className="modal-body" style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
            {[1, 2, 3].map((n) => (
              <GameIcon key={n} name={n <= stars ? 'star' : 'star_empty'} size={34} />
            ))}
          </div>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--gold-300)' }}>
            Imperial Score: {score.toLocaleString()}
          </div>
          <div style={{ fontSize: 13, color: 'var(--parchment-200)' }}>
            Difficulty: <strong>{state.difficulty.toUpperCase()}</strong> · Duration:{' '}
            <strong>{formatDuration(state.elapsedSeconds)}</strong> · Era:{' '}
            <strong>{AGE_LABELS[p1.age].name}</strong>
          </div>

          <div className="modal-section" style={{ textAlign: 'left' }}>
            <h3>Royal Chronicle</h3>
            <div className="choice-grid-2" style={{ fontSize: 13 }}>
              <div className="stat-line"><GameIcon name="food" size={14} /> Food: <strong>{p1.stats.foodGathered}</strong></div>
              <div className="stat-line"><GameIcon name="wood" size={14} /> Wood: <strong>{p1.stats.woodGathered}</strong></div>
              <div className="stat-line"><GameIcon name="gold" size={14} /> Gold: <strong>{p1.stats.goldGathered}</strong></div>
              <div className="stat-line"><GameIcon name="stone" size={14} /> Stone: <strong>{p1.stats.stoneGathered}</strong></div>
              <div className="stat-line"><GameIcon name="sword" size={14} /> Trained: <strong>{p1.stats.unitsTrained}</strong></div>
              <div className="stat-line"><GameIcon name="trophy" size={14} /> Defeated: <strong>{p1.stats.enemiesDefeated}</strong></div>
              <div className="stat-line"><GameIcon name="house" size={14} /> Built: <strong>{p1.stats.buildingsBuilt}</strong></div>
              <div className="stat-line"><GameIcon name="flame" size={14} /> Razed: <strong>{p1.stats.buildingsRazed}</strong></div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              id="btn-victory-play-again"
              type="button"
              className="aoe-btn aoe-btn-gold"
              onClick={() => {
                soundEngine.playUiClick();
                onPlayAgain();
              }}
            >
              <GameIcon name="sword" size={15} />
              <span>New Skirmish</span>
            </button>
            <button
              id="btn-victory-continue"
              type="button"
              className="aoe-btn"
              onClick={() => {
                soundEngine.playUiClick();
                onContinueSandbox();
              }}
            >
              <GameIcon name="map" size={15} />
              <span>Keep Exploring</span>
            </button>
            <button
              id="btn-victory-menu"
              type="button"
              className="aoe-btn"
              onClick={() => {
                soundEngine.playUiClick();
                onMainMenu();
              }}
            >
              <GameIcon name="home" size={15} />
              <span>Main Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
