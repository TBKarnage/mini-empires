import { APP_DEFAULT_SETTINGS, APP_VERSION, type AppSettings } from '../config/appDefaults';
import type { DifficultyId, FeedbackReport, GameState, MatchRecord } from '../engine/types';

const KEYS = {
  SETTINGS: 'mini_empires_settings_v1',
  SAVED_GAME: 'mini_empires_saved_skirmish_v1',
  MATCH_HISTORY: 'mini_empires_matches_v1',
  BEST_STARS: 'mini_empires_best_stars_v1',
  FEEDBACK_INBOX: 'mini_empires_feedback_v1',
} as const;

const memoryFallback = new Map<string, string>();

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryFallback.set(key, value);
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    memoryFallback.delete(key);
  }
}

export function loadSettings(): AppSettings {
  const raw = safeGet(KEYS.SETTINGS);
  if (!raw) return { ...APP_DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...APP_DEFAULT_SETTINGS,
      ...parsed,
      parentPin:
        typeof parsed.parentPin === 'string' && parsed.parentPin.trim().length >= 4
          ? parsed.parentPin.trim()
          : APP_DEFAULT_SETTINGS.parentPin,
    };
  } catch {
    return { ...APP_DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  safeSet(KEYS.SETTINGS, JSON.stringify(settings));
}

export function saveSkirmishState(state: GameState): boolean {
  try {
    safeSet(KEYS.SAVED_GAME, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadSkirmishState(): GameState | null {
  const raw = safeGet(KEYS.SAVED_GAME);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || typeof parsed.width !== 'number' || !Array.isArray(parsed.tiles)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSkirmishState(): void {
  safeRemove(KEYS.SAVED_GAME);
}

export function loadMatchHistory(): MatchRecord[] {
  const raw = safeGet(KEYS.MATCH_HISTORY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MatchRecord[]) : [];
  } catch {
    return [];
  }
}

export function loadBestStars(): Record<DifficultyId, number> {
  const defaults: Record<DifficultyId, number> = { easy: 0, normal: 0, hard: 0 };
  const raw = safeGet(KEYS.BEST_STARS);
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<Record<DifficultyId, number>>;
    return {
      easy: Math.max(0, Math.min(3, parsed.easy ?? 0)),
      normal: Math.max(0, Math.min(3, parsed.normal ?? 0)),
      hard: Math.max(0, Math.min(3, parsed.hard ?? 0)),
    };
  } catch {
    return defaults;
  }
}

export function recordMatchResult(record: MatchRecord): void {
  const history = [record, ...loadMatchHistory()].slice(0, 20);
  safeSet(KEYS.MATCH_HISTORY, JSON.stringify(history));
  if (record.outcome === 'victory') {
    const stars = loadBestStars();
    if (record.stars > stars[record.difficulty]) {
      stars[record.difficulty] = record.stars;
      safeSet(KEYS.BEST_STARS, JSON.stringify(stars));
    }
  }
}

export function loadFeedbackInbox(): FeedbackReport[] {
  const raw = safeGet(KEYS.FEEDBACK_INBOX);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedbackReport[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedbackReport(report: FeedbackReport): void {
  const inbox = [report, ...loadFeedbackInbox()].slice(0, 50);
  safeSet(KEYS.FEEDBACK_INBOX, JSON.stringify(inbox));
}

export function clearFeedbackInbox(): void {
  safeRemove(KEYS.FEEDBACK_INBOX);
}

export async function dispatchFeedbackToParent(
  report: FeedbackReport,
  settings: AppSettings
): Promise<void> {
  saveFeedbackReport(report);
  const webhook = settings.parentWebhookUrl.trim();
  if (webhook) {
    try {
      const summaryLines = [
        `🏰 Mini Empires (${report.appVersion}) — ${report.kind === 'bug' ? '🐞 Bug Report' : '💡 Kid Idea'}`,
        report.whatHappened ? `What happened: ${report.whatHappened}` : '',
        report.whatDoing ? `While doing: ${report.whatDoing}` : '',
        report.note ? `Note: ${report.note}` : '',
        `Time: ${report.createdAt}`,
      ].filter(Boolean);
      await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: summaryLines.join('\n'),
          content: summaryLines.join('\n'),
          report,
        }),
      });
    } catch {
      // Offline or blocked in sandbox — safely stored in local inbox
    }
  }
}

export interface BackupPayload {
  app: 'mini-empires';
  version: string;
  settings: AppSettings;
  bestStars: Record<DifficultyId, number>;
  matches: MatchRecord[];
  savedSkirmish: GameState | null;
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToUtf8(b64: string): string {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function exportBackupCode(): string {
  const payload: BackupPayload = {
    app: 'mini-empires',
    version: APP_VERSION,
    settings: loadSettings(),
    bestStars: loadBestStars(),
    matches: loadMatchHistory(),
    savedSkirmish: loadSkirmishState(),
  };
  return utf8ToBase64(JSON.stringify(payload));
}

export function importBackupCode(code: string): boolean {
  try {
    const raw = base64ToUtf8(code);
    const parsed = JSON.parse(raw) as Partial<BackupPayload>;
    if (parsed.app !== 'mini-empires') return false;
    if (parsed.settings) saveSettings({ ...APP_DEFAULT_SETTINGS, ...parsed.settings });
    if (parsed.bestStars) safeSet(KEYS.BEST_STARS, JSON.stringify(parsed.bestStars));
    if (Array.isArray(parsed.matches)) safeSet(KEYS.MATCH_HISTORY, JSON.stringify(parsed.matches));
    if (parsed.savedSkirmish) {
      saveSkirmishState(parsed.savedSkirmish);
    }
    return true;
  } catch {
    return false;
  }
}

export function resetAllProgress(): void {
  const currentSettings = loadSettings();
  safeRemove(KEYS.SAVED_GAME);
  safeRemove(KEYS.MATCH_HISTORY);
  safeRemove(KEYS.BEST_STARS);
  saveSettings({
    ...APP_DEFAULT_SETTINGS,
    parentWebhookUrl: currentSettings.parentWebhookUrl,
    parentEmail: currentSettings.parentEmail,
    parentPin: currentSettings.parentPin,
  });
}
