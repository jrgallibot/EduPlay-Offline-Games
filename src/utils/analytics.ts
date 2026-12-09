/**
 * Privacy-first, COPPA/GDPR-K safe local learning analytics.
 * All metrics stay 100% on-device (SQLite / localStorage) with zero external trackers.
 * Respects user Cookie/Storage consent preferences.
 */
import { getSetting, setSetting } from '../database/db';

export type ConsentLevel = 'all' | 'essential' | null;

export interface LocalAnalyticsState {
  totalSessions: number;
  totalCorrect: number;
  totalWrong: number;
  totalLevelUps: number;
  gameSessions: Record<string, number>;
  pageViews: Record<string, number>;
  lastActiveDate: string | null;
  streakDays: number;
}

const ANALYTICS_KEY = 'local_analytics_v1';
const CONSENT_KEY = 'cookie_consent_v1';

const DEFAULT_STATE: LocalAnalyticsState = {
  totalSessions: 0,
  totalCorrect: 0,
  totalWrong: 0,
  totalLevelUps: 0,
  gameSessions: {},
  pageViews: {},
  lastActiveDate: null,
  streakDays: 0,
};

export function getCookieConsent(): ConsentLevel {
  const val = getSetting(CONSENT_KEY);
  if (val === 'all' || val === 'essential') return val;
  return null;
}

export function setCookieConsent(level: 'all' | 'essential'): void {
  setSetting(CONSENT_KEY, level);
}

export function isAnalyticsEnabled(): boolean {
  const consent = getCookieConsent();
  // On mobile (where web cookie banner isn't shown) default to local learning insights unless opted out
  return consent !== 'essential';
}

function loadState(): LocalAnalyticsState {
  try {
    const raw = getSetting(ANALYTICS_KEY);
    if (!raw) return { ...DEFAULT_STATE, gameSessions: {}, pageViews: {} };
    const parsed = JSON.parse(raw) as Partial<LocalAnalyticsState>;
    return {
      totalSessions: parsed.totalSessions || 0,
      totalCorrect: parsed.totalCorrect || 0,
      totalWrong: parsed.totalWrong || 0,
      totalLevelUps: parsed.totalLevelUps || 0,
      gameSessions: parsed.gameSessions || {},
      pageViews: parsed.pageViews || {},
      lastActiveDate: parsed.lastActiveDate || null,
      streakDays: parsed.streakDays || 0,
    };
  } catch {
    return { ...DEFAULT_STATE, gameSessions: {}, pageViews: {} };
  }
}

function saveState(state: LocalAnalyticsState): void {
  try {
    setSetting(ANALYTICS_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function updateStreak(state: LocalAnalyticsState): void {
  const today = new Date().toISOString().slice(0, 10);
  if (state.lastActiveDate === today) return;

  if (state.lastActiveDate) {
    const prev = new Date(state.lastActiveDate);
    const cur = new Date(today);
    const diffDays = Math.round((cur.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
    state.streakDays = diffDays === 1 ? state.streakDays + 1 : 1;
  } else {
    state.streakDays = 1;
  }
  state.lastActiveDate = today;
}

export function trackPageView(routeName: string): void {
  if (!isAnalyticsEnabled() || !routeName) return;
  const state = loadState();
  updateStreak(state);
  state.pageViews[routeName] = (state.pageViews[routeName] || 0) + 1;
  saveState(state);
}

export function trackGameStart(gameKey: string): void {
  if (!isAnalyticsEnabled() || !gameKey) return;
  const state = loadState();
  updateStreak(state);
  state.totalSessions += 1;
  state.gameSessions[gameKey] = (state.gameSessions[gameKey] || 0) + 1;
  saveState(state);
}

export function trackAnswer(gameKey: string, isCorrect: boolean): void {
  if (!isAnalyticsEnabled() || !gameKey) return;
  const state = loadState();
  if (isCorrect) state.totalCorrect += 1;
  else state.totalWrong += 1;
  saveState(state);
}

export function trackLevelUp(gameKey: string): void {
  if (!isAnalyticsEnabled() || !gameKey) return;
  const state = loadState();
  state.totalLevelUps += 1;
  saveState(state);
}

export function resetAnalytics(): void {
  saveState({ ...DEFAULT_STATE, gameSessions: {}, pageViews: {} });
}

export function getAnalyticsSummary() {
  const state = loadState();
  const totalAnswers = state.totalCorrect + state.totalWrong;
  const accuracy =
    totalAnswers > 0 ? Math.round((state.totalCorrect / totalAnswers) * 100) : 0;

  let favoriteGameKey: string | null = null;
  let maxPlays = 0;
  for (const [key, count] of Object.entries(state.gameSessions)) {
    if (count > maxPlays) {
      maxPlays = count;
      favoriteGameKey = key;
    }
  }

  return {
    ...state,
    totalAnswers,
    accuracy,
    favoriteGameKey,
    favoriteGamePlays: maxPlays,
  };
}
