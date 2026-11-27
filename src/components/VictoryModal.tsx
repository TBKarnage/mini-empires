import { soundEngine } from '../audio/soundEngine';
import { AGE_LABELS } from '../engine/data';
import { calculateMatchScoreAndStars } from '../engine/simulation';
import type { GameState } from '../engine/types';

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
          <h2 className="modal-title">
            {isVictory ? '👑 Glorious Victory!' : '🛡️ Settlement Fallen'}
          </h2>
        </div>

        <div className="modal-body" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 34, letterSpacing: 6 }}>
            {[1, 2, 3].map((n) => (
              <span key={n} style={{ opacity: n <= stars ? 1 : 0.25 }}>
                ⭐
              </span>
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
            <h3>📊 Royal Chronicle</h3>
            <div className="choice-grid-2" style={{ fontSize: 13 }}>
              <div>🌾 Food Gathered: <strong>{p1.stats.foodGathered}</strong></div>
              <div>🪵 Wood Gathered: <strong>{p1.stats.woodGathered}</strong></div>
              <div>🪙 Gold Mined: <strong>{p1.stats.goldGathered}</strong></div>
              <div>🪨 Stone Quarried: <strong>{p1.stats.stoneGathered}</strong></div>
              <div>⚔️ Units Trained: <strong>{p1.stats.unitsTrained}</strong></div>
              <div>🏆 Enemies Defeated: <strong>{p1.stats.enemiesDefeated}</strong></div>
              <div>🏗️ Buildings Built: <strong>{p1.stats.buildingsBuilt}</strong></div>
              <div>🔥 Enemy Razed: <strong>{p1.stats.buildingsRazed}</strong></div>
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
              ⚔️ New Skirmish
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
              🗺️ Keep Exploring Map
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
              🏠 Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
