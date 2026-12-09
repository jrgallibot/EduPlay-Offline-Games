import { useEffect, useRef, useState, useCallback } from 'react';
import {
  incrementGamePlaytime,
  addDailyPlaytimeSeconds,
  getDailyPlaytimeSeconds,
  getSetting,
  unlockReward,
} from '../database/db';
import { trackGameStart, trackAnswer, trackLevelUp } from '../utils/analytics';

/**
 * Shared game session hook:
 * - Tracks accurate playtime per game + daily playtime
 * - Enforces Parent Dashboard daily screen time limit
 * - Records privacy-safe local learning analytics
 * - Unlocks Trophy Room rewards automatically
 */
export function useGameSession(gameKey: string, rewardTitle: string) {
  const lastFlushRef = useRef<number>(Date.now());
  const overrideRef = useRef<boolean>(false);
  const [timeLimitReached, setTimeLimitReached] = useState(false);

  const getDailyLimitSeconds = () => {
    const raw = parseInt(getSetting('screen_time_limit') || '60', 10);
    const mins = Number.isFinite(raw) && raw >= 15 && raw <= 180 ? raw : 60;
    return mins * 60;
  };

  const flushPlaytime = useCallback(() => {
    const now = Date.now();
    const deltaSecs = Math.floor((now - lastFlushRef.current) / 1000);
    if (deltaSecs >= 1) {
      lastFlushRef.current = now;
      incrementGamePlaytime(gameKey, deltaSecs).catch(() => {});
      const dailyTotal = addDailyPlaytimeSeconds(deltaSecs);
      if (!overrideRef.current && dailyTotal >= getDailyLimitSeconds()) {
        setTimeLimitReached(true);
      }
    }
  }, [gameKey]);

  useEffect(() => {
    lastFlushRef.current = Date.now();
    trackGameStart(gameKey);

    if (getDailyPlaytimeSeconds() >= getDailyLimitSeconds()) {
      setTimeLimitReached(true);
    }

    const timer = setInterval(flushPlaytime, 10_000);
    return () => {
      clearInterval(timer);
      flushPlaytime();
    };
  }, [gameKey, flushPlaytime]);

  const recordAnswer = useCallback(
    (correct: boolean) => {
      trackAnswer(gameKey, correct);
    },
    [gameKey]
  );

  const recordLevelComplete = useCallback(
    async (newLevel: number) => {
      trackLevelUp(gameKey);
      try {
        await unlockReward(`${gameKey}_lvl_2`, `${rewardTitle} (Starter)`);
        if (newLevel >= 3) {
          await unlockReward(`${gameKey}_master`, `${rewardTitle} (Pro)`);
        }
      } catch {
        // ignore
      }
    },
    [gameKey, rewardTitle]
  );

  const grantExtraTime = useCallback(() => {
    overrideRef.current = true;
    setTimeLimitReached(false);
  }, []);

  return {
    timeLimitReached,
    recordAnswer,
    recordLevelComplete,
    grantExtraTime,
  };
}
