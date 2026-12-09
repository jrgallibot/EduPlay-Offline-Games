import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { shuffle } from '../../utils/math';
import {
  playSoundEffect,
  startBackgroundMusic,
  stopBackgroundMusic,
  playWinMusic,
  cleanupAudio,
  initializeAudio,
  loadSoundSetting,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, scaleMax } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

const BASE_MAX = 7;
const getMaxNumForLevel = (level: number) =>
  Math.min(level + 1, scaleMax(BASE_MAX, getDifficulty()));

const NumberHopGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [nextTap, setNextTap] = useState(1);
  const [isLocked, setIsLocked] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [hint, setHint] = useState<string | null>(null);
  const scoreRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('numberHop', 'Number Hop Champion');

  const maxNum = getMaxNumForLevel(level);
  const numbers = Array.from({ length: maxNum }, (_, i) => i + 1);
  const [shuffledOrder, setShuffledOrder] = useState<number[]>(() => shuffle(numbers));

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useFocusEffect(
    useCallback(() => {
      return () => {
        clearTimer();
        cleanupAudio();
      };
    }, [])
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const progress = await getGameProgress('numberHop');
      if (cancelled) return;
      if (progress) {
        setLevel(progress.level);
        setScore(progress.score);
        scoreRef.current = progress.score;
      }
      loadSoundSetting();
      await initializeAudio();
      if (!cancelled) startBackgroundMusic();
    })();
    return () => {
      cancelled = true;
      clearTimer();
      stopBackgroundMusic();
    };
  }, []);

  useEffect(() => {
    const nums = Array.from({ length: maxNum }, (_, i) => i + 1);
    setShuffledOrder(shuffle(nums));
  }, [level, maxNum]);

  const onTapNumber = async (num: number) => {
    if (isLocked) return;
    setHint(null);

    if (num === nextTap) {
      playSoundEffect('correct');
      recordAnswer(true);
      scoreRef.current += 10;
      setScore(scoreRef.current);

      if (num === maxNum) {
        setIsLocked(true);
        await playWinMusic();
        const newLevel = level + 1;
        const newScore = scoreRef.current;
        await updateGameProgress('numberHop', {
          level: newLevel,
          score: newScore,
          stars: Math.min(3, level),
          completed: 1,
        });
        await recordLevelComplete(newLevel);
        setShowReward(true);
        timerRef.current = setTimeout(() => {
          setShowReward(false);
          setLevel(newLevel);
          setScore(newScore);
          setNextTap(1);
          setIsLocked(false);
        }, 2000);
      } else {
        setNextTap((n) => n + 1);
      }
    } else {
      playSoundEffect('wrong');
      recordAnswer(false);
      setHint(`That was ${num}. Hop onto number ${nextTap} next! 🐸`);
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerText}>
            Level {level} | Score: {score}
          </Text>
          <TouchableOpacity
            style={styles.helpBtn}
            onPress={() => setShowGuide(true)}
            accessibilityRole="button"
            accessibilityLabel="How to play Number Hop"
          >
            <Text style={styles.helpBtnText}>?</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.headerSubtext}>Order: {numbers.join(' → ')}</Text>
      </View>

      <View style={styles.objectiveBox}>
        <Text style={styles.objectiveTitle}>🐸 Hop in Counting Order</Text>
        <View style={styles.nextBox}>
          <Text style={styles.nextLabel}>Tap this number next:</Text>
          <Text style={styles.nextNumber}>{nextTap}</Text>
        </View>
        {hint ? <Text style={styles.hintText}>{hint}</Text> : null}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.padsLabel}>Find & tap lily pads 1 → {maxNum}:</Text>
        <View style={styles.pads}>
          {shuffledOrder.map((num) => {
            const isDone = num < nextTap;
            return (
              <TouchableOpacity
                key={num}
                style={[styles.pad, isDone && styles.padDone]}
                onPress={() => onTapNumber(num)}
                activeOpacity={0.8}
                disabled={isLocked || isDone}
                accessibilityRole="button"
                accessibilityLabel={`Lily pad ${num}${isDone ? ', completed' : ''}`}
              >
                <Text style={[styles.padNumber, isDone && styles.padNumberDone]}>
                  {isDone ? '✓' : num}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Number Master!"
        rewardIcon="🐸"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Number Hop"
        icon="🐸"
        steps={[
          { emoji: '🐸', text: 'Help the frog hop across the shuffled lily pads in order: 1, 2, 3…' },
          { emoji: '1️⃣', text: 'Check “Tap this number next” at the top if you forget where you are.' },
          { emoji: '⭐', text: 'Complete the full counting sequence to level up!' },
        ]}
        tips={[
          'Each level adds another lily pad and reshuffles their positions.',
          'Mistakes never lose points — just tap the right number next!',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.primaryDark, padding: 14 },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', flex: 1, textAlign: 'center' },
  helpBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
  headerSubtext: { color: COLORS.primarySoft, fontSize: 13, marginTop: 4, textAlign: 'center' },
  objectiveBox: {
    backgroundColor: COLORS.primary,
    margin: 14,
    padding: 16,
    borderRadius: 18,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.primaryDark,
  },
  objectiveTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 10 },
  nextBox: {
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    paddingHorizontal: 26,
    borderRadius: 16,
    minWidth: 160,
    alignItems: 'center',
  },
  nextLabel: { fontSize: 13, color: COLORS.primaryDark, fontWeight: '600', marginBottom: 2 },
  nextNumber: { fontSize: 36, fontWeight: 'bold', color: COLORS.primaryDark },
  hintText: { fontSize: 14, color: '#FFFFFF', marginTop: 10, textAlign: 'center', fontWeight: '700' },
  scrollContent: { padding: 16, flexGrow: 1, justifyContent: 'center' },
  padsLabel: { fontSize: 15, fontWeight: '700', color: COLORS.primaryDark, marginBottom: 14, textAlign: 'center' },
  pads: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, maxWidth: 420, alignSelf: 'center' },
  pad: {
    width: 80,
    height: 80,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.primaryDark,
  },
  padDone: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  padNumber: { fontSize: 32, fontWeight: 'bold', color: COLORS.primaryDark },
  padNumberDone: { color: '#FFFFFF' },
});

export default NumberHopGame;
