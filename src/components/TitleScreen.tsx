import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { AGE_LABELS } from '../engine/data';
import type { DifficultyId, GameState, MapThemeId, MatchRecord } from '../engine/types';
import { navigateToHub } from '../utils/hubNavigation';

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
  onOpenSettings: () => void;
}

const DIFFICULTIES: Array<{ id: DifficultyId; label: string; desc: string }> = [
  {
    id: 'easy',
    label: 'Easy',
    desc: 'Relaxed AI pace & small scouting parties. Great for building up peacefully.',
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

const MAP_THEMES: Array<{ id: MapThemeId; label: string; icon: string; desc: string }> = [
  {
    id: 'green_valley',
    label: 'Green Valley',
    icon: '🌲',
    desc: 'Lush meadows bisected by a winding river with walkable shallows & hills.',
  },
  {
    id: 'highland_river',
    label: 'Highland River',
    icon: '⛰️',
    desc: 'Elevated tactical ridges (+25% high-ground bonus) overlooking river crossings.',
  },
  {
    id: 'gold_rush',
    label: 'Gold Rush',
    icon: '🪙',
    desc: 'Abundant gold & stone clustered atop the central contested plateau.',
  },
];

function renderStarRow(stars: number) {
  return (
    <span aria-label={`${stars} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <span key={i} style={{ opacity: i <= stars ? 1 : 0.25 }}>
          ⭐
        </span>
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
  onOpenSettings,
}: TitleScreenProps) {
  const [difficulty, setDifficulty] = useState<DifficultyId>('normal');
  const [mapTheme, setMapTheme] = useState<MapThemeId>('green_valley');
  const [fastStart, setFastStart] = useState(false);

  return (
    <div className="app-shell">
      <header className="top-bar">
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
            ← Hub
          </button>
        </div>
        <div className="top-bar-right">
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
            ⚙️ Settings
          </button>
        </div>
      </header>

      <main className="title-screen">
        <div className="title-card">
          <div className="title-header">
            <div style={{ fontSize: 32 }} aria-hidden="true">
              🏰 ⚔️ 🛡️
            </div>
            <h1 className="title-h1">Mini Empires</h1>
            <p className="title-sub">
              Gather resources, advance through four Ages, forge counter-armies, and conquer the realm.
            </p>
          </div>

          {savedGame && (
            <div
              className="modal-section"
              style={{
                marginBottom: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                borderColor: 'var(--gold-400)',
              }}
            >
              <div style={{ fontSize: 13 }}>
                <strong style={{ color: 'var(--gold-300)' }}>📜 Saved Skirmish Ready:</strong>{' '}
                {AGE_LABELS[savedGame.players[1].age].name} ·{' '}
                {savedGame.difficulty.toUpperCase()} ·{' '}
                {Math.floor(savedGame.elapsedSeconds / 60)}m{' '}
                {Math.floor(savedGame.elapsedSeconds % 60)}s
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
                ▶️ Resume Skirmish
              </button>
            </div>
          )}

          <div style={{ marginBottom: 6, fontSize: 13, fontWeight: 700, color: 'var(--gold-300)' }}>
            1. Choose AI Opponent Difficulty
          </div>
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

          <div style={{ marginBottom: 6, fontSize: 13, fontWeight: 700, color: 'var(--gold-300)' }}>
            2. Choose Map Realm
          </div>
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
                  <span>
                    {m.icon} {m.label}
                  </span>
                </div>
                <div className="option-tile-desc">{m.desc}</div>
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              marginTop: 8,
            }}
          >
            <button
              id="btn-toggle-fast-start"
              type="button"
              className={`aoe-btn ${fastStart ? 'aoe-btn-active' : ''}`}
              onClick={() => {
                soundEngine.playUiClick();
                setFastStart((v) => !v);
              }}
            >
              {fastStart
                ? '⚡ Starting Stockpile: Empire Wars (Rich)'
                : '🏛️ Starting Stockpile: Classic Standard'}
            </button>

            <button
              id="btn-start-skirmish"
              type="button"
              className="aoe-btn aoe-btn-gold"
              style={{ padding: '10px 22px', fontSize: 15 }}
              onClick={() => {
                soundEngine.playUiClick();
                onStartNewGame({ difficulty, mapTheme, fastStart });
              }}
            >
              ⚔️ Start Royal Skirmish
            </button>
          </div>

          {matchHistory.length > 0 && (
            <div className="modal-section" style={{ marginTop: 16 }}>
              <h3>🏆 Recent Match Chronicles</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                {matchHistory.slice(0, 3).map((m) => (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 8,
                      color: 'var(--parchment-200)',
                    }}
                  >
                    <span>
                      {m.outcome === 'victory' ? '👑 Victory' : '🛡️ Defeat'} ·{' '}
                      {m.difficulty.toUpperCase()} · {AGE_LABELS[m.finalAge].name}
                    </span>
                    <span>
                      Score {m.score} · {renderStarRow(m.stars)}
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
