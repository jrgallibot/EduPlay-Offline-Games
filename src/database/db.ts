import * as SQLite from 'expo-sqlite';
import { schema, seedData, GAME_KEYS } from './schema';

export interface FeedbackSubmission {
  id?: number;
  name: string;
  email: string;
  message: string;
  created_at: string;
}

// Open database using synchronous API (Expo SDK 50+)
export const db = SQLite.openDatabaseSync('eduplay.db');

const ALLOWED_PROGRESS_COLUMNS = new Set([
  'level',
  'score',
  'completed',
  'stars',
  'playtime',
]);

// Initialize database - create tables, deduplicate legacy rows, and seed data
export const initDB = async () => {
  try {
    db.execSync(schema);

    // Migration: deduplicate legacy game_progress rows from older versions without UNIQUE
    db.execSync(`
      DELETE FROM game_progress
      WHERE id NOT IN (
        SELECT MIN(id) FROM game_progress GROUP BY game_key
      );
    `);
    db.execSync(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_game_progress_key ON game_progress(game_key);
    `);

    db.execSync(seedData);
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
};

// Helper function to execute SQL queries
export const executeSQL = (sql: string, params: any[] = []): any[] => {
  try {
    const sqlUpper = sql.trim().toUpperCase();
    if (sqlUpper.startsWith('SELECT')) {
      return db.getAllSync(sql, params);
    }
    db.runSync(sql, params);
    return [];
  } catch (error) {
    console.error('SQL execution error:', error);
    throw error;
  }
};

export const getUser = async () => {
  const result = executeSQL('SELECT * FROM user LIMIT 1');
  return result.length > 0 ? result[0] : null;
};

export const createUser = async (name: string, age: number, avatar?: string) => {
  executeSQL(
    'INSERT INTO user (name, age, avatar) VALUES (?, ?, ?)',
    [name, age, avatar || '🦊']
  );
};

export const updateUser = async (name: string, age: number, avatar?: string) => {
  const existing = await getUser();
  if (!existing) {
    await createUser(name, age, avatar);
    return;
  }
  executeSQL(
    'UPDATE user SET name = ?, age = ?, avatar = ? WHERE id = ?',
    [name, age, avatar || existing.avatar || '🦊', existing.id]
  );
};

export const getGameProgress = async (gameKey: string) => {
  const result = executeSQL(
    'SELECT * FROM game_progress WHERE game_key = ? LIMIT 1',
    [gameKey]
  );
  return result.length > 0 ? result[0] : null;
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
) => {
  const entries = Object.entries(data).filter(
    ([key, val]) => ALLOWED_PROGRESS_COLUMNS.has(key) && val !== undefined
  );
  if (entries.length === 0) return;

  const fields = entries.map(([key]) => `${key} = ?`).join(', ');
  const values = entries.map(([, val]) => val);

  executeSQL(
    `UPDATE game_progress SET ${fields}, last_played = datetime('now') WHERE game_key = ?`,
    [...values, gameKey]
  );
};

export const incrementGamePlaytime = async (gameKey: string, seconds: number) => {
  if (seconds <= 0) return;
  executeSQL(
    `UPDATE game_progress SET playtime = COALESCE(playtime, 0) + ?, last_played = datetime('now') WHERE game_key = ?`,
    [Math.round(seconds), gameKey]
  );
};

export const getAllProgress = async () => {
  return executeSQL('SELECT * FROM game_progress ORDER BY game_key');
};

export const resetAllGameProgress = async () => {
  for (const key of GAME_KEYS) {
    await updateGameProgress(key, {
      level: 1,
      score: 0,
      completed: 0,
      stars: 0,
      playtime: 0,
    });
  }
  executeSQL('DELETE FROM rewards');
};

export const unlockReward = async (rewardKey: string, rewardName: string) => {
  executeSQL(
    'INSERT OR REPLACE INTO rewards (reward_key, reward_name, unlocked, unlocked_at) VALUES (?, ?, 1, datetime("now"))',
    [rewardKey, rewardName]
  );
};

export const getRewards = async () => {
  return executeSQL('SELECT * FROM rewards WHERE unlocked = 1 ORDER BY unlocked_at DESC');
};

export const getSetting = (key: string): string | null => {
  try {
    const result = executeSQL('SELECT value FROM settings WHERE key = ?', [key]);
    return result.length > 0 && result[0].value != null ? String(result[0].value) : null;
  } catch {
    return null;
  }
};

export const setSetting = (key: string, value: string) => {
  executeSQL(
    'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
    [key, value]
  );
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
  executeSQL(
    'INSERT INTO feedback_submissions (name, email, message, created_at) VALUES (?, ?, ?, ?)',
    [name, email, message, new Date().toISOString()]
  );
};

export const getFeedbackSubmissions = async (): Promise<FeedbackSubmission[]> => {
  return executeSQL('SELECT * FROM feedback_submissions ORDER BY id DESC LIMIT 20');
};
