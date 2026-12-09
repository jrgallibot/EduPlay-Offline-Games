/**
 * Web-only database layer using localStorage.
 * Mirrors db.ts API so the app works identically in the browser.
 */
import { GAME_KEYS } from './schema';

const STORAGE_KEY = 'eduplay_web_db';

type UserRow = { id: number; name: string; age: number; avatar: string | null };
type GameProgressRow = {
  id: number;
  game_key: string;
  level: number;
  score: number;
  completed: number;
  stars: number;
  playtime: number;
  last_played: string | null;
};
type RewardRow = {
  id: number;
  reward_key: string;
  reward_name: string | null;
  unlocked: number;
  unlocked_at: string | null;
};
type SettingRow = { id: number; key: string; value: string | null };
export interface FeedbackSubmission {
  id?: number;
  name: string;
  email: string;
  message: string;
  created_at: string;
}

type WebStore = {
  user: UserRow[];
  game_progress: GameProgressRow[];
  rewards: RewardRow[];
  settings: SettingRow[];
  feedback_submissions?: FeedbackSubmission[];
};

function loadStore(): WebStore {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as WebStore;
      return {
        user: Array.isArray(parsed.user) ? parsed.user : [],
        game_progress: Array.isArray(parsed.game_progress) ? parsed.game_progress : [],
        rewards: Array.isArray(parsed.rewards) ? parsed.rewards : [],
        settings: Array.isArray(parsed.settings) ? parsed.settings : [],
        feedback_submissions: Array.isArray(parsed.feedback_submissions)
          ? parsed.feedback_submissions
          : [],
      };
    }
  } catch {
    // Fallback to empty store if corrupted
  }
  return {
    user: [],
    game_progress: [],
    rewards: [],
    settings: [],
    feedback_submissions: [],
  };
}

function saveStore(store: WebStore): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    }
  } catch (e) {
    console.error('Web DB save error:', e);
  }
}

export const db = {} as unknown;

export const initDB = async (): Promise<void> => {
  const store = loadStore();
  let changed = false;

  // Deduplicate any existing game_progress entries
  const seen = new Set<string>();
  const deduped: GameProgressRow[] = [];
  for (const row of store.game_progress) {
    if (!seen.has(row.game_key)) {
      seen.add(row.game_key);
      deduped.push(row);
    } else {
      changed = true;
    }
  }

  for (const game_key of GAME_KEYS) {
    if (!seen.has(game_key)) {
      deduped.push({
        id: deduped.length + 1,
        game_key,
        level: 1,
        score: 0,
        completed: 0,
        stars: 0,
        playtime: 0,
        last_played: null,
      });
      changed = true;
    }
  }

  store.game_progress = deduped;
  if (changed) saveStore(store);
};

export const executeSQL = (sql: string, params: any[] = []): any[] => {
  const sqlUpper = sql.trim().toUpperCase();
  const store = loadStore();

  if (sqlUpper.includes('INSERT OR REPLACE INTO SETTINGS')) {
    const [key, value] = params;
    const idx = store.settings.findIndex((s) => s.key === key);
    const row: SettingRow = {
      id: idx >= 0 ? store.settings[idx].id : store.settings.length + 1,
      key,
      value: value != null ? String(value) : null,
    };
    if (idx >= 0) store.settings[idx] = row;
    else store.settings.push(row);
    saveStore(store);
    return [];
  }

  if (sqlUpper.startsWith('SELECT')) {
    if (sqlUpper.includes('FROM USER')) {
      return store.user.slice(0, 1);
    }
    if (sqlUpper.includes('FROM GAME_PROGRESS') && sqlUpper.includes('WHERE')) {
      const [gameKey] = params;
      return store.game_progress.filter((r) => r.game_key === gameKey);
    }
    if (sqlUpper.includes('FROM GAME_PROGRESS')) {
      return [...store.game_progress].sort((a, b) => a.game_key.localeCompare(b.game_key));
    }
    if (sqlUpper.includes('FROM REWARDS')) {
      return store.rewards.filter((r) => r.unlocked === 1);
    }
    if (sqlUpper.includes('FROM SETTINGS') && sqlUpper.includes('WHERE')) {
      const [key] = params;
      return store.settings.filter((s) => s.key === key);
    }
  }
  return [];
};

export const getUser = async (): Promise<UserRow | null> => {
  const result = executeSQL('SELECT * FROM user LIMIT 1');
  return result.length > 0 ? (result[0] as UserRow) : null;
};

export const createUser = async (name: string, age: number, avatar?: string): Promise<void> => {
  const store = loadStore();
  store.user = [
    {
      id: 1,
      name,
      age,
      avatar: avatar || '🦊',
    },
  ];
  saveStore(store);
};

export const updateUser = async (name: string, age: number, avatar?: string): Promise<void> => {
  const store = loadStore();
  const existing = store.user[0];
  store.user = [
    {
      id: existing?.id ?? 1,
      name,
      age,
      avatar: avatar || existing?.avatar || '🦊',
    },
  ];
  saveStore(store);
};

export const getGameProgress = async (gameKey: string): Promise<GameProgressRow | null> => {
  const result = executeSQL('SELECT * FROM game_progress WHERE game_key = ?', [gameKey]);
  return result.length > 0 ? (result[0] as GameProgressRow) : null;
};

export const updateGameProgress = async (
  gameKey: string,
  data: {
    level?: number;
    score?: number;
    completed?: number;
    stars?: number;
    playtime?: number;
  }
): Promise<void> => {
  const store = loadStore();
  const row = store.game_progress.find((r) => r.game_key === gameKey);
  if (!row) return;
  if (data.level !== undefined) row.level = data.level;
  if (data.score !== undefined) row.score = data.score;
  if (data.completed !== undefined) row.completed = data.completed;
  if (data.stars !== undefined) row.stars = data.stars;
  if (data.playtime !== undefined) row.playtime = data.playtime;
  row.last_played = new Date().toISOString();
  saveStore(store);
};

export const incrementGamePlaytime = async (gameKey: string, seconds: number): Promise<void> => {
  if (seconds <= 0) return;
  const store = loadStore();
  const row = store.game_progress.find((r) => r.game_key === gameKey);
  if (!row) return;
  row.playtime = (row.playtime || 0) + Math.round(seconds);
  row.last_played = new Date().toISOString();
  saveStore(store);
};

export const getAllProgress = async (): Promise<GameProgressRow[]> => {
  return executeSQL('SELECT * FROM game_progress ORDER BY game_key') as GameProgressRow[];
};

export const resetAllGameProgress = async (): Promise<void> => {
  const store = loadStore();
  store.game_progress = store.game_progress.map((row) => ({
    ...row,
    level: 1,
    score: 0,
    completed: 0,
    stars: 0,
    playtime: 0,
    last_played: null,
  }));
  store.rewards = [];
  saveStore(store);
};

export const unlockReward = async (rewardKey: string, rewardName: string): Promise<void> => {
  const store = loadStore();
  const existing = store.rewards.find((r) => r.reward_key === rewardKey);
  if (existing) {
    existing.reward_name = rewardName;
    existing.unlocked = 1;
    existing.unlocked_at = new Date().toISOString();
  } else {
    store.rewards.push({
      id: store.rewards.length + 1,
      reward_key: rewardKey,
      reward_name: rewardName,
      unlocked: 1,
      unlocked_at: new Date().toISOString(),
    });
  }
  saveStore(store);
};

export const getRewards = async (): Promise<RewardRow[]> => {
  return executeSQL('SELECT * FROM rewards WHERE unlocked = 1') as RewardRow[];
};

export const getSetting = (key: string): string | null => {
  const result = executeSQL('SELECT value FROM settings WHERE key = ?', [key]);
  return result.length > 0 && result[0].value != null ? String(result[0].value) : null;
};

export const setSetting = (key: string, value: string): void => {
  executeSQL('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
};

const getTodayIsoDate = () => new Date().toISOString().slice(0, 10);

export const getDailyPlaytimeSeconds = (): number => {
  const savedDate = getSetting('daily_playtime_date');
  const today = getTodayIsoDate();
  if (savedDate !== today) {
    setSetting('daily_playtime_date', today);
    setSetting('daily_playtime_seconds', '0');
    return 0;
  }
  const raw = parseInt(getSetting('daily_playtime_seconds') || '0', 10);
  return Number.isFinite(raw) && raw >= 0 ? raw : 0;
};

export const addDailyPlaytimeSeconds = (seconds: number): number => {
  if (seconds <= 0) return getDailyPlaytimeSeconds();
  const current = getDailyPlaytimeSeconds();
  const next = current + Math.round(seconds);
  setSetting('daily_playtime_date', getTodayIsoDate());
  setSetting('daily_playtime_seconds', String(next));
  return next;
};

export const saveFeedbackSubmission = async (
  name: string,
  email: string,
  message: string
): Promise<void> => {
  const store = loadStore();
  if (!store.feedback_submissions) store.feedback_submissions = [];
  store.feedback_submissions.unshift({
    id: store.feedback_submissions.length + 1,
    name,
    email,
    message,
    created_at: new Date().toISOString(),
  });
  store.feedback_submissions = store.feedback_submissions.slice(0, 20);
  saveStore(store);
};

export const getFeedbackSubmissions = async (): Promise<FeedbackSubmission[]> => {
  const store = loadStore();
  return store.feedback_submissions || [];
};
