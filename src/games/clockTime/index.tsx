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
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, getDifficultyLabel, Difficulty } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

interface TimeChallenge {
  hour: number;   // 1..12
  minute: number; // 0, 15, 30, 45, etc.
  label: string;
  options: string[];
}

const formatClock = (h: number, m: number) => `${h}:${m.toString().padStart(2, '0')}`;

function generateTimeChallenge(diff: Difficulty, lvl: number): TimeChallenge {
  const hour = Math.floor(Math.random() * 12) + 1;
  let minute = 0;

  if (diff === 'easy') {
    minute = 0; // O'clock times only on Easy mode!
  } else if (diff === 'normal') {
    const mins = lvl <= 2 ? [0, 30] : [0, 15, 30, 45];
    minute = mins[Math.floor(Math.random() * mins.length)];
  } else {
    const mins = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    minute = mins[Math.floor(Math.random() * mins.length)];
  }

  const correctLabel = formatClock(hour, minute);
  const optionCount = diff === 'easy' ? 2 : diff === 'hard' ? 4 : 3;
  const options = [correctLabel];

  let tries = 0;
  while (options.length < optionCount && tries < 60) {
    tries++;
    const fakeH = Math.floor(Math.random() * 12) + 1;
    const fakeM =
      diff === 'easy'
        ? 0
        : diff === 'normal'
        ? [0, 15, 30, 45][Math.floor(Math.random() * 4)]
        : Math.floor(Math.random() * 12) * 5;
    const candidate = formatClock(fakeH, fakeM);
    if (!options.includes(candidate)) options.push(candidate);
  }

  return {
    hour,
    minute,
    label: correctLabel,
    options: shuffle(options),
  };
}

const CLOCK_NUMBERS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const ClockTimeGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>(() => getDifficulty());
  const [challenge, setChallenge] = useState<TimeChallenge>(() =>
    generateTimeChallenge(getDifficulty(), 1)
  );
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);

  const levelRef = useRef(1);
  const scoreRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('clockTime', 'Clock Time Master');

  const needed = difficulty === 'easy' ? 2 : difficulty === 'hard' ? 4 : 3;

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useFocusEffect(
    useCallback(() => {
      const latest = getDifficulty();
      setDifficulty(latest);
      return () => {
        clearTimer();
        cleanupAudio();
      };
    }, [])
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const diff = getDifficulty();
      setDifficulty(diff);
      const progress = await getGameProgress('clockTime');
      if (cancelled) return;
      const startLevel = progress?.level ?? 1;
      const startScore = progress?.score ?? 0;
      levelRef.current = startLevel;
      scoreRef.current = startScore;
      setLevel(startLevel);
      setScore(startScore);
      setChallenge(generateTimeChallenge(diff, startLevel));
    })();
    startBackgroundMusic();
    return () => {
      cancelled = true;
      clearTimer();
      stopBackgroundMusic();
    };
  }, []);

  const handleSelectOption = async (opt: string) => {
    if (isLocked) return;

    if (opt === challenge.label) {
      setIsLocked(true);
      playSoundEffect('correct');
      recordAnswer(true);
      scoreRef.current += 20;
      setScore(scoreRef.current);
      const nextCount = correctCount + 1;
      setCorrectCount(nextCount);
      setFeedback({ text: `Spot on! The clock shows ${challenge.label}! ⏰`, ok: true });

      if (nextCount >= needed) {
        await playWinMusic();
        const newLevel = levelRef.current + 1; // Infinite leveling!
        levelRef.current = newLevel;
        await updateGameProgress('clockTime', {
          level: newLevel,
          score: scoreRef.current,
          stars: 3,
          completed: 1,
        });
        await recordLevelComplete(newLevel);
        setShowReward(true);
        timerRef.current = setTimeout(() => {
          setShowReward(false);
          setLevel(newLevel);
          setCorrectCount(0);
          setFeedback(null);
          setIsLocked(false);
          setChallenge(generateTimeChallenge(getDifficulty(), newLevel));
        }, 2100);
      } else {
        timerRef.current = setTimeout(() => {
          setFeedback(null);
          setIsLocked(false);
          setChallenge(generateTimeChallenge(getDifficulty(), levelRef.current));
        }, 900);
      }
    } else {
      playSoundEffect('wrong');
      recordAnswer(false);
      setFeedback({
        text: `Look closely! The short blue hand points to hour ${challenge.hour}. Try again!`,
        ok: false,
      });
    }
  };

  // Angles in degrees (0 deg = 12 o'clock)
  const minuteDeg = challenge.minute * 6;
  const hourDeg = (challenge.hour % 12) * 30 + challenge.minute * 0.5;
  const radius = 84;

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          Level {level} | Score: {score} | {correctCount}/{needed} | {getDifficultyLabel(difficulty)}
        </Text>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => setShowGuide(true)}
          accessibilityRole="button"
          accessibilityLabel="How to play Clock Time Master"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.prompt}>What time does this clock show?</Text>
        <Text style={styles.subPrompt}>
          Short Blue Hand = Hour • Long Orange Hand = Minutes
        </Text>

        {/* Pure RN Analog Clock Face */}
        <View style={styles.clockFace} accessibilityLabel={`Analog clock showing ${challenge.label}`}>
          {CLOCK_NUMBERS.map((num, idx) => {
            const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
            const x = 105 + radius * Math.cos(angleRad) - 14;
            const y = 105 + radius * Math.sin(angleRad) - 14;
            return (
              <View key={num} style={[styles.clockNumWrap, { left: x, top: y }]}>
                <Text style={styles.clockNum}>{num}</Text>
              </View>
            );
          })}

          {/* Hour hand */}
          <View style={[styles.handPivot, { transform: [{ rotate: `${hourDeg}deg` }] }]}>
            <View style={styles.hourHand} />
          </View>

          {/* Minute hand */}
          <View style={[styles.handPivot, { transform: [{ rotate: `${minuteDeg}deg` }] }]}>
            <View style={styles.minuteHand} />
          </View>

          <View style={styles.centerDot} />
        </View>

        {feedback ? (
          <View style={[styles.feedbackBox, feedback.ok ? styles.fbOk : styles.fbBad]}>
            <Text style={styles.feedbackText}>{feedback.text}</Text>
          </View>
        ) : null}

        <View style={styles.optionsGrid}>
          {challenge.options.map((opt) => (
            <TouchableOpacity
              key={opt}
              style={styles.optionBtn}
              onPress={() => handleSelectOption(opt)}
              disabled={isLocked}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`Time ${opt}`}
            >
              <Text style={styles.optionText}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Time Master!"
        rewardIcon="⏰"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Clock Time Master"
        icon="⏰"
        steps={[
          { emoji: '🔵', text: 'Look at the SHORT blue hand — it points to the HOUR.' },
          { emoji: '🟠', text: 'Look at the LONG orange hand — it points to the MINUTES (12 = :00, 6 = :30).' },
          { emoji: '👆', text: 'Tap the matching digital time button below!' },
        ]}
        tips={[
          'Easy mode practices exact o’clock times (1:00–12:00) with 2 big choices!',
          'Keep leveling up infinitely as your clock-reading skills grow.',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.blueLight },
  header: {
    backgroundColor: COLORS.blueDark,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold', flex: 1, textAlign: 'center' },
  helpBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
  scrollContent: { padding: 18, paddingBottom: 32, alignItems: 'center', maxWidth: 480, width: '100%', alignSelf: 'center' },
  prompt: { fontSize: 22, fontWeight: 'bold', color: COLORS.blueDark, textAlign: 'center', marginBottom: 4 },
  subPrompt: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 18, fontWeight: '600' },
  clockFace: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: COLORS.surface,
    borderWidth: 6,
    borderColor: COLORS.blueDark,
    marginBottom: 20,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 5,
  },
  clockNumWrap: { position: 'absolute', width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  clockNum: { fontSize: 16, fontWeight: 'bold', color: COLORS.textPrimary },
  handPivot: {
    position: 'absolute',
    left: 104,
    top: 104,
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hourHand: {
    width: 8,
    height: 52,
    borderRadius: 4,
    backgroundColor: COLORS.blueDark,
    transform: [{ translateY: -26 }],
  },
  minuteHand: {
    width: 5,
    height: 76,
    borderRadius: 3,
    backgroundColor: COLORS.orangeDark,
    transform: [{ translateY: -38 }],
  },
  centerDot: {
    position: 'absolute',
    left: 97,
    top: 97,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.primaryDark,
  },
  feedbackBox: { width: '100%', padding: 12, borderRadius: 12, marginBottom: 14 },
  fbOk: { backgroundColor: COLORS.primaryLight },
  fbBad: { backgroundColor: COLORS.dangerBg },
  feedbackText: { fontSize: 14, fontWeight: 'bold', color: COLORS.textPrimary, textAlign: 'center' },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, width: '100%' },
  optionBtn: {
    width: '46%',
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    minHeight: 60,
    justifyContent: 'center',
  },
  optionText: { color: '#FFFFFF', fontSize: 24, fontWeight: 'bold' },
});

export default ClockTimeGame;
