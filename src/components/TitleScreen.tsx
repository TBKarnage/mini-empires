import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { AGE_LABELS } from '../engine/data';
import type { DifficultyId, GameState, MapThemeId, MatchRecord } from '../engine/types';
import { navigateToHub } from '../utils/hubNavigation';
import { GameIcon, type GameIconName } from './GameIcon';

interface TitleScreenProps {
  savedGame: GameState | null;
  bestStars: Record<DifficultyId, number>;
  matchHistory: MatchRecord[];
  onStartNewGame: (opts: {
    difficulty: DifficultyId;
    mapTheme: MapThemeId;
    fastStart: boolean;
  }) => void;
  onResumeSavedGame: () => void;
  onOpenHowTo: () => void;
  onOpenSettings: () => void;
}

const DIFFICULTIES: Array<{ id: DifficultyId; label: string; desc: string }> = [
  {
    id: 'easy',
    label: 'Easy',
    desc: 'Relaxed AI pace, gentler economy & small scouting parties. Great for building up peacefully.',
  },
  {
    id: 'normal',
    label: 'Normal',
    desc: 'Balanced classic Age of Empires II build order, Feudal/Castle upgrades & counter waves.',
  },
  {
    id: 'hard',
    label: 'Hard',
    desc: 'Aggressive Imperial warlord with smart unit counters, siege engines & brisk raids.',
  },
];

const MAP_THEMES: Array<{ id: MapThemeId; label: string; icon: GameIconName; desc: string }> = [
  {
    id: 'green_valley',
    label: 'Green Valley',
    icon: 'tree',
    desc: 'Lush meadows bisected by a winding river with walkable shallows & hills.',
  },
  {
    id: 'highland_river',
    label: 'Highland River',
    icon: 'mountain',
    desc: 'Elevated tactical ridges (+25% high-ground bonus) overlooking river crossings.',
  },
  {
    id: 'gold_rush',
    label: 'Gold Rush',
    icon: 'gold',
    desc: 'Abundant gold & stone clustered atop the central contested plateau.',
  },
];

function renderStarRow(stars: number) {
  return (
    <span className="star-row" aria-label={`${stars} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <GameIcon key={i} name={i <= stars ? 'star' : 'star_empty'} size={15} />
      ))}
    </span>
  );
}

export function TitleScreen({
  savedGame,
  bestStars,
  matchHistory,
  onStartNewGame,
  onResumeSavedGame,
  onOpenHowTo,
  onOpenSettings,
}: TitleScreenProps) {
  const [difficulty, setDifficulty] = useState<DifficultyId>('easy');
  const [mapTheme, setMapTheme] = useState<MapThemeId>('green_valley');
  const [fastStart, setFastStart] = useState(false);

  return (
    <div className="app-shell">
      <header className="top-bar top-bar-title">
        <div className="top-bar-left">
          <button
            id="btn-hub-title"
            type="button"
            className="aoe-btn"
            onClick={() => {
              soundEngine.playUiClick();
              navigateToHub();
            }}
          >
            <GameIcon name="hub" size={14} />
            <span>Hub</span>
          </button>
        </div>
        <div className="top-bar-right">
          <button
            id="btn-howto-title"
            type="button"
            className="aoe-btn"
            aria-label="How to Play"
            onClick={() => {
              soundEngine.playUiClick();
              onOpenHowTo();
            }}
          >
            <GameIcon name="help" size={15} />
            <span>How to Play</span>
          </button>
          <button
            id="btn-settings-title"
            type="button"
            className="aoe-btn"
            aria-label="Open Settings"
            onClick={() => {
              soundEngine.playUiClick();
              onOpenSettings();
            }}
          >
            <GameIcon name="settings" size={15} />
            <span>Settings</span>
          </button>
        </div>
      </header>

      <main className="title-screen">
        <div className="title-card">
          <div className="title-header">
            <div className="title-crest-row" aria-hidden="true">
              <GameIcon name="castle" size={30} />
              <GameIcon name="sword" size={28} />
              <GameIcon name="shield" size={28} />
            </div>
            <h1 className="title-h1">Mini Empires</h1>
            <p className="title-sub">
              Gather resources, advance through four Ages, forge counter-armies, and conquer the realm.
            </p>
          </div>

          {savedGame && (
            <div className="modal-section saved-skirmish-banner">
              <div style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <GameIcon name="tech_tree" size={15} />
                <strong style={{ color: 'var(--gold-300)' }}>Saved Skirmish Ready:</strong>
                <span>
                  {AGE_LABELS[savedGame.players[1].age].name} · {savedGame.difficulty.toUpperCase()} ·{' '}
                  {Math.floor(savedGame.elapsedSeconds / 60)}m{' '}
                  {Math.floor(savedGame.elapsedSeconds % 60)}s
                </span>
              </div>
              <button
                id="btn-resume-skirmish"
                type="button"
                className="aoe-btn aoe-btn-royal"
                onClick={() => {
                  soundEngine.playUiClick();
                  onResumeSavedGame();
                }}
              >
                <GameIcon name="play" size={14} />
                <span>Resume Skirmish</span>
              </button>
            </div>
          )}

          <div className="setup-section-label">1. Choose AI Opponent Difficulty</div>
          <div className="setup-grid">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                id={`btn-diff-${d.id}`}
                type="button"
                className={`option-tile ${difficulty === d.id ? 'selected' : ''}`}
                onClick={() => {
                  soundEngine.playUiClick();
                  setDifficulty(d.id);
                }}
              >
                <div className="option-tile-title">
                  <span>{d.label}</span>
                  {renderStarRow(bestStars[d.id] ?? 0)}
                </div>
                <div className="option-tile-desc">{d.desc}</div>
              </button>
            ))}
          </div>

          <div className="setup-section-label">2. Choose Map Realm</div>
          <div className="setup-grid">
            {MAP_THEMES.map((m) => (
              <button
                key={m.id}
                id={`btn-map-${m.id}`}
                type="button"
                className={`option-tile ${mapTheme === m.id ? 'selected' : ''}`}
                onClick={() => {
                  soundEngine.playUiClick();
                  setMapTheme(m.id);
                }}
              >
                <div className="option-tile-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <GameIcon name={m.icon} size={16} />
                    <span>{m.label}</span>
                  </span>
                </div>
                <div className="option-tile-desc">{m.desc}</div>
              </button>
            ))}
          </div>

          <div className="title-cta-row">
            <button
              id="btn-toggle-fast-start"
              type="button"
              className={`aoe-btn title-action-btn ${fastStart ? 'aoe-btn-active' : ''}`}
              onClick={() => {
                soundEngine.playUiClick();
                setFastStart((v) => !v);
              }}
            >
              <GameIcon name={fastStart ? 'bolt' : 'town_center'} size={15} />
              <span>
                {fastStart ? 'Stockpile: Empire Wars (Rich)' : 'Stockpile: Classic Standard'}
              </span>
            </button>

            <button
              id="btn-start-skirmish"
              type="button"
              className="aoe-btn aoe-btn-gold title-start-btn"
              onClick={() => {
                soundEngine.playUiClick();
                onStartNewGame({ difficulty, mapTheme, fastStart });
              }}
            >
              <GameIcon name="sword" size={16} />
              <span>Start Royal Skirmish</span>
            </button>
          </div>

          {matchHistory.length > 0 && (
            <div className="modal-section" style={{ marginTop: 14 }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <GameIcon name="trophy" size={15} />
                <span>Recent Match Chronicles</span>
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                {matchHistory.slice(0, 3).map((m) => (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                      color: 'var(--parchment-200)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <GameIcon name={m.outcome === 'victory' ? 'crown' : 'shield'} size={14} />
                      <span>
                        {m.outcome === 'victory' ? 'Victory' : 'Defeat'} ·{' '}
                        {m.difficulty.toUpperCase()} · {AGE_LABELS[m.finalAge].name}
                      </span>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span>Score {m.score}</span>
                      {renderStarRow(m.stars)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
