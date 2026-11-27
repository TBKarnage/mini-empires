import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { APP_NAME, APP_VERSION, type AppSettings } from '../config/appDefaults';
import type { FeedbackReport } from '../engine/types';
import {
  clearFeedbackInbox,
  dispatchFeedbackToParent,
  exportBackupCode,
  importBackupCode,
  loadFeedbackInbox,
  resetAllProgress,
} from '../utils/storage';
import { GameIcon } from './GameIcon';

interface SettingsModalProps {
  settings: AppSettings;
  inMatch: boolean;
  onUpdateSettings: (next: AppSettings) => void;
  onSaveMatch?: () => void;
  onExitToMenu?: () => void;
  onProgressReset: () => void;
  onClose: () => void;
}

const BUG_WHAT_OPTIONS = [
  { id: 'Unit Stuck', icon: '🧱', label: 'Stuck / Cannot Move' },
  { id: 'Sound Issue', icon: '🔊', label: 'Sound Problem' },
  { id: 'Looks Weird', icon: '🖼️', label: 'Picture Looks Weird' },
  { id: 'Something Broke', icon: '💥', label: 'Something Broke' },
];

const BUG_DOING_OPTIONS = [
  { id: 'Gathering & Building', icon: '⛏️', label: 'Gathering & Building' },
  { id: 'Battling Army', icon: '⚔️', label: 'Battling Army' },
  { id: 'Upgrades & Menus', icon: '📜', label: 'Upgrades & Menus' },
  { id: 'Moving Map', icon: '🗺️', label: 'Moving the Map' },
];

type SpeechRecCtor = new () => {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
};

function getSpeechRecognition(): SpeechRecCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function SettingsModal({
  settings,
  inMatch,
  onUpdateSettings,
  onSaveMatch,
  onExitToMenu,
  onProgressReset,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'general' | 'feedback' | 'parent'>('general');

  // Backup / Reset states
  const [backupCode, setBackupCode] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);

  // Kid Feedback states
  const [feedbackKind, setFeedbackKind] = useState<'bug' | 'idea'>('bug');
  const [whatHappened, setWhatHappened] = useState(BUG_WHAT_OPTIONS[0].id);
  const [whatDoing, setWhatDoing] = useState(BUG_DOING_OPTIONS[0].id);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [feedbackSentMsg, setFeedbackSentMsg] = useState<string | null>(null);

  // Parent PIN states
  const [pinInput, setPinInput] = useState('');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [webhookDraft, setWebhookDraft] = useState(settings.parentWebhookUrl);
  const [emailDraft, setEmailDraft] = useState(settings.parentEmail);
  const [newPinDraft, setNewPinDraft] = useState('');
  const [parentStatus, setParentStatus] = useState<string | null>(null);
  const [inbox, setInbox] = useState<FeedbackReport[]>(() => loadFeedbackInbox());

  const speechSupported = Boolean(getSpeechRecognition());

  const startVoiceInput = () => {
    const Ctor = getSpeechRecognition();
    if (!Ctor || isListening) return;
    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.interimResults = false;
      setIsListening(true);
      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript ?? '';
        if (text) {
          setFeedbackNote((prev) => (prev ? `${prev} ${text}` : text));
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleCopyBackup = async () => {
    soundEngine.playUiClick();
    const code = exportBackupCode();
    setBackupCode(code);
    try {
      await navigator.clipboard.writeText(code);
      setBackupStatus('Save code copied to clipboard!');
    } catch {
      setBackupStatus('Save code generated below — select and copy it!');
    }
  };

  const handleImportBackup = () => {
    soundEngine.playUiClick();
    if (!backupCode.trim()) {
      setBackupStatus('Paste a backup code first.');
      return;
    }
    const ok = importBackupCode(backupCode.trim());
    if (ok) {
      setBackupStatus('Backup restored! Reloading state...');
      onProgressReset();
    } else {
      setBackupStatus('Invalid backup code. Please check and try again.');
    }
  };

  const handleSubmitFeedback = async () => {
    soundEngine.playUiClick();
    if (feedbackKind === 'idea' && !feedbackNote.trim()) {
      setFeedbackSentMsg('Type or speak your idea first!');
      return;
    }
    const report: FeedbackReport = {
      id: `${Date.now()}`,
      kind: feedbackKind,
      createdAt: new Date().toLocaleString(),
      whatHappened: feedbackKind === 'bug' ? whatHappened : undefined,
      whatDoing: feedbackKind === 'bug' ? whatDoing : undefined,
      note: feedbackNote.trim(),
      appVersion: APP_VERSION,
    };
    await dispatchFeedbackToParent(report, settings);
    setInbox(loadFeedbackInbox());
    setFeedbackNote('');
    setFeedbackSentMsg(
      feedbackKind === 'bug'
        ? 'Thank you! Your bug report was saved!'
        : 'Awesome! Your idea was saved!'
    );
  };

  const handleUnlockParent = () => {
    soundEngine.playUiClick();
    if (pinInput.trim() === settings.parentPin) {
      setPinUnlocked(true);
      setPinError(null);
      setPinInput('');
      setInbox(loadFeedbackInbox());
    } else {
      setPinError('Incorrect PIN. Please try again.');
    }
  };

  const handleSaveParentConfig = () => {
    soundEngine.playUiClick();
    let updatedPin = settings.parentPin;
    if (newPinDraft.trim().length > 0) {
      if (newPinDraft.trim().length < 4) {
        setParentStatus('New PIN must be at least 4 digits.');
        return;
      }
      updatedPin = newPinDraft.trim();
    }
    onUpdateSettings({
      ...settings,
      parentWebhookUrl: webhookDraft.trim(),
      parentEmail: emailDraft.trim(),
      parentPin: updatedPin,
    });
    setNewPinDraft('');
    setParentStatus('Parent settings saved!');
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="modal-card" id="settings-modal">
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <GameIcon name="settings" size={19} />
            <span>Settings &amp; Feedback</span>
          </h2>
          <button
            id="btn-close-settings"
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
          {/* Tab Switcher */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              id="tab-settings-general"
              type="button"
              className={`aoe-btn ${activeTab === 'general' ? 'aoe-btn-gold' : ''}`}
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab('general');
              }}
            >
              <GameIcon name="settings" size={14} />
              <span>Controls &amp; Save</span>
            </button>
            <button
              id="tab-settings-feedback"
              type="button"
              className={`aoe-btn ${activeTab === 'feedback' ? 'aoe-btn-gold' : ''}`}
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab('feedback');
                setFeedbackSentMsg(null);
              }}
            >
              <GameIcon name="bug" size={14} />
              <span>Bugs &amp; Ideas</span>
            </button>
            <button
              id="tab-settings-parent"
              type="button"
              className={`aoe-btn ${activeTab === 'parent' ? 'aoe-btn-gold' : ''}`}
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab('parent');
              }}
            >
              <GameIcon name="lock" size={14} />
              <span>Parent Area</span>
            </button>
          </div>

          {activeTab === 'general' && (
            <>
              <div className="modal-section">
                <h3>Audio &amp; Map Display</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    id="btn-toggle-sound"
                    type="button"
                    className={`aoe-btn ${settings.soundEnabled ? 'aoe-btn-active' : ''}`}
                    onClick={() => {
                      const next = !settings.soundEnabled;
                      onUpdateSettings({ ...settings, soundEnabled: next });
                    }}
                  >
                    <GameIcon name={settings.soundEnabled ? 'sound_on' : 'sound_off'} size={15} />
                    <span>{settings.soundEnabled ? 'Sound: ON' : 'Sound: OFF'}</span>
                  </button>
                  <button
                    id="btn-toggle-music"
                    type="button"
                    className={`aoe-btn ${settings.musicEnabled ? 'aoe-btn-active' : ''}`}
                    onClick={() => {
                      const next = !settings.musicEnabled;
                      onUpdateSettings({ ...settings, musicEnabled: next });
                    }}
                  >
                    <GameIcon name="music" size={15} />
                    <span>{settings.musicEnabled ? 'Lute Music: ON' : 'Lute Music: OFF'}</span>
                  </button>
                  <button
                    id="btn-toggle-grid"
                    type="button"
                    className={`aoe-btn ${settings.showGrid ? 'aoe-btn-active' : ''}`}
                    onClick={() => {
                      soundEngine.playUiClick();
                      onUpdateSettings({ ...settings, showGrid: !settings.showGrid });
                    }}
                  >
                    <GameIcon name="grid" size={15} />
                    <span>{settings.showGrid ? 'Tile Grid: ON' : 'Tile Grid: OFF'}</span>
                  </button>
                </div>
              </div>

              {inMatch && (
                <div className="modal-section">
                  <h3>Current Skirmish</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {onSaveMatch && (
                      <button
                        id="btn-save-skirmish-modal"
                        type="button"
                        className="aoe-btn aoe-btn-gold"
                        onClick={() => {
                          soundEngine.playUiClick();
                          onSaveMatch();
                          setBackupStatus('Skirmish saved!');
                        }}
                      >
                        <GameIcon name="save" size={15} />
                        <span>Save Skirmish Now</span>
                      </button>
                    )}
                    {onExitToMenu && (
                      <button
                        id="btn-exit-main-menu"
                        type="button"
                        className="aoe-btn"
                        onClick={() => {
                          soundEngine.playUiClick();
                          onExitToMenu();
                        }}
                      >
                        <GameIcon name="home" size={15} />
                        <span>Save &amp; Exit to Menu</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="modal-section">
                <h3>📦 Save Backup &amp; Restore</h3>
                <p style={{ margin: '0 0 8px', fontSize: 12.5, color: 'var(--parchment-200)' }}>
                  Copy a backup code to move your progress and saved skirmish to another iPad or browser.
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  <button
                    id="btn-export-backup"
                    type="button"
                    className="aoe-btn"
                    onClick={handleCopyBackup}
                  >
                    📋 Copy Save Code
                  </button>
                  <button
                    id="btn-import-backup"
                    type="button"
                    className="aoe-btn aoe-btn-gold"
                    onClick={handleImportBackup}
                  >
                    📥 Restore Save Code
                  </button>
                </div>
                <textarea
                  id="input-backup-code"
                  className="aoe-textarea"
                  rows={2}
                  placeholder="Paste save backup code here to restore..."
                  value={backupCode}
                  onChange={(e) => setBackupCode(e.target.value)}
                />
                {backupStatus && (
                  <p style={{ margin: '6px 0 0', fontSize: 12, color: '#86efac' }}>{backupStatus}</p>
                )}
              </div>

              <div className="modal-section">
                <h3>🔄 Start Over / Reset</h3>
                {resetStep === 0 && (
                  <button
                    id="btn-reset-step-0"
                    type="button"
                    className="aoe-btn aoe-btn-danger"
                    onClick={() => {
                      soundEngine.playUiClick();
                      setResetStep(1);
                    }}
                  >
                    🗑️ Reset All Progress
                  </button>
                )}
                {resetStep === 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13, color: '#fca5a5' }}>
                      Are you sure? This clears stars &amp; saved matches.
                    </span>
                    <button
                      id="btn-reset-step-1"
                      type="button"
                      className="aoe-btn aoe-btn-danger"
                      onClick={() => setResetStep(2)}
                    >
                      Yes, Continue
                    </button>
                    <button type="button" className="aoe-btn" onClick={() => setResetStep(0)}>
                      Cancel
                    </button>
                  </div>
                )}
                {resetStep === 2 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13, color: '#fca5a5', fontWeight: 700 }}>
                      Final check: Wipe all saved progress now?
                    </span>
                    <button
                      id="btn-reset-confirm-final"
                      type="button"
                      className="aoe-btn aoe-btn-danger"
                      onClick={() => {
                        resetAllProgress();
                        setResetStep(0);
                        onProgressReset();
                      }}
                    >
                      ⚠️ Confirm Wipe
                    </button>
                    <button type="button" className="aoe-btn" onClick={() => setResetStep(0)}>
                      Keep Progress
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'feedback' && (
            <div className="modal-section">
              <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <button
                  id="btn-feedback-bug"
                  type="button"
                  className={`aoe-btn ${feedbackKind === 'bug' ? 'aoe-btn-gold' : ''}`}
                  onClick={() => {
                    setFeedbackKind('bug');
                    setFeedbackSentMsg(null);
                  }}
                >
                  🐞 Report a Bug
                </button>
                <button
                  id="btn-feedback-idea"
                  type="button"
                  className={`aoe-btn ${feedbackKind === 'idea' ? 'aoe-btn-gold' : ''}`}
                  onClick={() => {
                    setFeedbackKind('idea');
                    setFeedbackSentMsg(null);
                  }}
                >
                  💡 Share an Idea
                </button>
              </div>

              {feedbackKind === 'bug' && (
                <>
                  <h3>1. What went wrong?</h3>
                  <div className="choice-grid-2" style={{ marginBottom: 12 }}>
                    {BUG_WHAT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`option-tile ${whatHappened === opt.id ? 'selected' : ''}`}
                        onClick={() => setWhatHappened(opt.id)}
                      >
                        <span className="option-tile-title">
                          <span>
                            {opt.icon} {opt.label}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>

                  <h3>2. What were you doing right before?</h3>
                  <div className="choice-grid-2" style={{ marginBottom: 12 }}>
                    {BUG_DOING_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`option-tile ${whatDoing === opt.id ? 'selected' : ''}`}
                        onClick={() => setWhatDoing(opt.id)}
                      >
                        <span className="option-tile-title">
                          <span>
                            {opt.icon} {opt.label}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <h3>
                {feedbackKind === 'bug'
                  ? '3. Anything else to tell us? (Optional)'
                  : 'Tell us your cool idea or unit suggestion!'}
              </h3>
              <textarea
                id="input-feedback-note"
                className="aoe-textarea"
                rows={3}
                placeholder={
                  feedbackKind === 'bug'
                    ? 'Write a quick note or tap Speak...'
                    : 'Example: Add war elephants or a snowy castle map!'
                }
                value={feedbackNote}
                onChange={(e) => setFeedbackNote(e.target.value)}
              />

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                {speechSupported && (
                  <button
                    id="btn-voice-to-text"
                    type="button"
                    className="aoe-btn"
                    onClick={startVoiceInput}
                  >
                    {isListening ? '🎙️ Listening...' : '🎤 Speak Note'}
                  </button>
                )}
                <button
                  id="btn-submit-feedback"
                  type="button"
                  className="aoe-btn aoe-btn-gold"
                  onClick={() => void handleSubmitFeedback()}
                >
                  📨 Send {feedbackKind === 'bug' ? 'Bug Report' : 'Idea'}
                </button>
              </div>

              {feedbackSentMsg && (
                <p style={{ margin: '8px 0 0', fontSize: 13, color: '#86efac', fontWeight: 700 }}>
                  {feedbackSentMsg}
                </p>
              )}
            </div>
          )}

          {activeTab === 'parent' && !pinUnlocked && (
            <div className="modal-section">
              <h3>🔒 Parent Verification</h3>
              <p style={{ margin: '0 0 8px', fontSize: 12.5, color: 'var(--parchment-200)' }}>
                Enter Parent PIN to manage notifications, view saved reports, or adjust parent helpers.
              </p>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  id="input-parent-pin"
                  type="password"
                  inputMode="numeric"
                  className="aoe-input"
                  style={{ maxWidth: 160 }}
                  placeholder="Enter PIN"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleUnlockParent();
                  }}
                />
                <button
                  id="btn-unlock-parent"
                  type="button"
                  className="aoe-btn aoe-btn-gold"
                  onClick={handleUnlockParent}
                >
                  Unlock
                </button>
              </div>
              {pinError && (
                <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#fca5a5' }}>{pinError}</p>
              )}
            </div>
          )}

          {activeTab === 'parent' && pinUnlocked && (
            <>
              <div className="modal-section">
                <h3>🛠️ Parent Controls &amp; Notifications</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 12.5 }}>
                    Parent Webhook URL (Telegram / Discord / Home Webhook)
                    <input
                      id="input-parent-webhook"
                      type="url"
                      className="aoe-input"
                      placeholder="https://..."
                      value={webhookDraft}
                      onChange={(e) => setWebhookDraft(e.target.value)}
                    />
                  </label>
                  <label style={{ fontSize: 12.5 }}>
                    Parent Email
                    <input
                      id="input-parent-email"
                      type="email"
                      className="aoe-input"
                      placeholder="parent@example.com"
                      value={emailDraft}
                      onChange={(e) => setEmailDraft(e.target.value)}
                    />
                  </label>
                  <label style={{ fontSize: 12.5 }}>
                    Change Parent PIN (leave blank to keep current PIN)
                    <input
                      id="input-new-parent-pin"
                      type="password"
                      inputMode="numeric"
                      className="aoe-input"
                      placeholder="New PIN"
                      value={newPinDraft}
                      onChange={(e) => setNewPinDraft(e.target.value)}
                    />
                  </label>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <button
                      id="btn-toggle-sandbox-fog"
                      type="button"
                      className={`aoe-btn ${settings.sandboxRevealFog ? 'aoe-btn-active' : ''}`}
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          sandboxRevealFog: !settings.sandboxRevealFog,
                        })
                      }
                    >
                      {settings.sandboxRevealFog
                        ? '🗺️ Reveal Fog Helper: ON'
                        : '🗺️ Reveal Fog Helper: OFF'}
                    </button>
                    <button
                      id="btn-save-parent-config"
                      type="button"
                      className="aoe-btn aoe-btn-gold"
                      onClick={handleSaveParentConfig}
                    >
                      💾 Save Parent Settings
                    </button>
                  </div>
                  {parentStatus && (
                    <p style={{ margin: 0, fontSize: 12.5, color: '#86efac' }}>{parentStatus}</p>
                  )}
                </div>
              </div>

              <div className="modal-section">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}
                >
                  <h3 style={{ margin: 0 }}>📬 Saved Bugs &amp; Ideas ({inbox.length})</h3>
                  {inbox.length > 0 && (
                    <button
                      id="btn-clear-feedback-inbox"
                      type="button"
                      className="aoe-btn aoe-btn-danger"
                      onClick={() => {
                        clearFeedbackInbox();
                        setInbox([]);
                      }}
                    >
                      Clear Inbox
                    </button>
                  )}
                </div>

                {inbox.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--parchment-400)' }}>
                    No reports saved yet.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {inbox.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          padding: 8,
                          borderRadius: 6,
                          background: 'rgba(0,0,0,0.35)',
                          border: '1px solid var(--stone-700)',
                          fontSize: 12.5,
                        }}
                      >
                        <div style={{ fontWeight: 700, color: 'var(--gold-300)' }}>
                          {item.kind === 'bug' ? '🐞 Bug' : '💡 Idea'} · {item.createdAt}
                        </div>
                        {item.whatHappened && (
                          <div>
                            {item.whatHappened} (while: {item.whatDoing})
                          </div>
                        )}
                        {item.note && <div style={{ marginTop: 2 }}>{item.note}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          <div className="version-footer" id="settings-version-footer">
            {APP_NAME} v{APP_VERSION}
          </div>
        </div>
      </div>
    </div>
  );
}
