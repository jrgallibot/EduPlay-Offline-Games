/**
 * Difficulty setting (easy / normal / hard) from Parent Dashboard.
 * Easy mode is tuned specifically for young children (smaller sets, fewer rounds,
 * clearer choices, gentler pace, and helpful hints) while still supporting infinite levels.
 */
import { getSetting } from '../database/db';

export type Difficulty = 'easy' | 'normal' | 'hard';

export function getDifficulty(): Difficulty {
  const v = getSetting('difficulty');
  if (v === 'easy' || v === 'normal' || v === 'hard') return v;
  return 'normal';
}

export function getDifficultyLabel(difficulty: Difficulty = getDifficulty()): string {
  if (difficulty === 'easy') return '🌱 Easy';
  if (difficulty === 'hard') return '🔥 Hard';
  return '⭐ Normal';
}

/** For "correct needed to level up": easy = gentle (min 2), normal = base, hard = more. */
export function scaleNeeded(base: number, difficulty: Difficulty): number {
  if (difficulty === 'easy') return Math.max(2, Math.min(3, base - 1));
  if (difficulty === 'hard') return base + 1;
  return base;
}

/** For "number of choices / options": easy = fewer & clearer, normal = base, hard = more. */
export function scaleChoices(base: number, max: number, difficulty: Difficulty): number {
  if (difficulty === 'easy') return Math.max(2, Math.min(base - 2 >= 2 ? base - 2 : base - 1, max));
  if (difficulty === 'hard') return Math.min(base + 1, max);
  return Math.min(base, max);
}

/**
 * For "effective level" used in content complexity:
 * Supports infinite progression (level 1 -> infinity) while capping complexity gently on Easy.
 */
export function scaleLevel(level: number, difficulty: Difficulty): number {
  const safe = Math.max(1, level);
  if (difficulty === 'easy') return Math.max(1, Math.min(3, Math.ceil(safe / 2)));
  if (difficulty === 'hard') return Math.min(12, safe + 1);
  return Math.min(10, safe);
}

/** For max value (e.g. max numbers in sequence): easy = lower cap, hard = higher cap. */
export function scaleMax(base: number, difficulty: Difficulty): number {
  if (difficulty === 'easy') return Math.max(3, base - 2);
  if (difficulty === 'hard') return base + 2;
  return base;
}
