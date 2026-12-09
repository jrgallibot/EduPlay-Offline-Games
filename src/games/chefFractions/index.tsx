import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  playSoundEffect,
  startBackgroundMusic,
  stopBackgroundMusic,
  playWinMusic,
  playLoseMusic,
  cleanupAudio,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, scaleLevel } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

interface FractionChallenge {
  food: string;
  totalSlices: number;
  targetFraction: { numerator: number; denominator: number };
}

const FOODS = ['🍕', '🍰', '🥧', '🍪', '🧀'];

const ChefFractionsGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [challenge, setChallenge] = useState<FractionChallenge | null>(null);
  const [selectedSlices, setSelectedSlices] = useState<number[]>([]);
  const [challengesCompleted, setChallengesCompleted] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const levelRef = useRef(1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('chef', 'Master Fraction Chef');

  const neededForLevel = getDifficulty() === 'easy' ? 3 : getDifficulty() === 'hard' ? 6 : 5;

  const generateChallenge = useCallback((lvl: number) => {
    const food = FOODS[Math.floor(Math.random() * FOODS.length)];
    const diff = getDifficulty();
    const denominators = diff === 'easy' ? [2, 3, 4] : [2, 3, 4, 6, 8];
    const effectiveLevel = scaleLevel(lvl, diff);
    const denominator = denominators[Math.min(effectiveLevel - 1, denominators.length - 1)];
    const numerator = Math.floor(Math.random() * (denominator - 1)) + 1;

    setChallenge({
      food,
      totalSlices: denominator,
      targetFraction: { numerator, denominator },
    });
    setSelectedSlices([]);
    setFeedback(null);
    setIsLocked(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        cleanupAudio();
      };
    }, [])
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const progress = await getGameProgress('chef');
      if (cancelled) return;
      const startLevel = progress?.level ?? 1;
      levelRef.current = startLevel;
      setLevel(startLevel);
      setScore(progress?.score ?? 0);
      generateChallenge(startLevel);
    })();
    startBackgroundMusic();
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      stopBackgroundMusic();
    };
  }, [generateChallenge]);

  const toggleSlice = (index: number) => {
    if (isLocked) return;
    playSoundEffect('click');
    setFeedback(null);
    if (selectedSlices.includes(index)) {
      setSelectedSlices(selectedSlices.filter((i) => i !== index));
    } else {
      setSelectedSlices([...selectedSlices, index]);
    }
  };

  const checkAnswer = async () => {
    if (!challenge || isLocked) return;

    const { numerator, denominator } = challenge.targetFraction;
    if (selectedSlices.length === numerator) {
      setIsLocked(true);
      playSoundEffect('correct');
      recordAnswer(true);
      const newScore = score + 20;
      setScore(newScore);
      const newCompleted = challengesCompleted + 1;
      setChallengesCompleted(newCompleted);
      setFeedback({ text: `Yum! Exactly ${numerator}/${denominator}! 🍽️`, ok: true });

      if (newCompleted % neededForLevel === 0) {
        await playWinMusic();
        const newLevel = levelRef.current + 1;
        levelRef.current = newLevel;
        await updateGameProgress('chef', {
          level: newLevel,
          score: newScore,
          stars: Math.min(3, Math.max(1, Math.floor(newCompleted / neededForLevel))),
          completed: 1,
        });
        await recordLevelComplete(newLevel);
        setShowReward(true);
        timerRef.current = setTimeout(() => {
          setShowReward(false);
          setLevel(newLevel);
          generateChallenge(newLevel);
        }, 2000);
      } else {
        timerRef.current = setTimeout(() => generateChallenge(levelRef.current), 900);
      }
    } else {
      recordAnswer(false);
      await playLoseMusic();
      playSoundEffect('wrong');
      setFeedback({
        text: `Not quite! You picked ${selectedSlices.length}, but ${numerator}/${denominator} needs ${numerator} slice${numerator !== 1 ? 's' : ''}.`,
        ok: false,
      });
    }
  };

  if (!challenge) return null;

  const { food, totalSlices, targetFraction } = challenge;
  const { numerator, denominator } = targetFraction;

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerText}>
            Level {level} | Score: {score} | Done: {challengesCompleted % neededForLevel}/{neededForLevel}
          </Text>
          <TouchableOpacity
            style={styles.helpBtn}
            onPress={() => setShowGuide(true)}
            accessibilityRole="button"
            accessibilityLabel="How to play Chef Fractions"
          >
            <Text style={styles.helpBtnText}>?</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.headerSubtext}>
          Complete {neededForLevel} orders to level up!
        </Text>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.gameContainer}>
          <View style={styles.instructionBox}>
            <Text style={styles.instructionLabel}>Customer order:</Text>
            <Text style={styles.fraction}>
              {numerator}/{denominator}
            </Text>
            <Text style={styles.fractionMeaning}>
              = &quot;{numerator} out of {denominator}&quot; → tap{' '}
              <Text style={styles.fractionBold}>
                {numerator} slice{numerator !== 1 ? 's' : ''}
              </Text>
            </Text>
          </View>

          {feedback ? (
            <View style={[styles.feedbackBox, feedback.ok ? styles.feedbackOk : styles.feedbackBad]}>
              <Text style={styles.feedbackText}>{feedback.text}</Text>
            </View>
          ) : null}

          <View style={styles.plateContainer}>
            <Text style={styles.plateLabel}>
              Tap {numerator} of the {totalSlices} equal slices:
            </Text>
            <View style={styles.slicesGrid}>
              {Array.from({ length: totalSlices }).map((_, index) => {
                const isSelected = selectedSlices.includes(index);
                return (
                  <TouchableOpacity
                    key={index}
                    style={[styles.slice, isSelected && styles.selectedSlice]}
                    onPress={() => toggleSlice(index)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Slice ${index + 1}`}
                  >
                    <Text style={styles.food}>{food}</Text>
                    {isSelected && <Text style={styles.checkmark}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Text style={styles.selectionText}>
            Selected: {selectedSlices.length} / {totalSlices} slices
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.submitButton}
          onPress={checkAnswer}
          activeOpacity={0.85}
          disabled={isLocked}
          accessibilityRole="button"
        >
          <Text style={styles.submitButtonText}>🍴 Serve Order!</Text>
        </TouchableOpacity>
      </View>

      <RewardModal
        visible={showReward}
        rewardName="Master Chef!"
        rewardIcon="👨‍🍳"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Chef Fractions"
        icon="🍕"
        steps={[
          { emoji: '🔢', text: 'Top number (numerator) = how many slices to pick.' },
          { emoji: '🍰', text: 'Bottom number (denominator) = total slices on the plate.' },
          { emoji: '👆', text: 'Tap slices to pick them, then tap Serve Order!' },
        ]}
        tips={[
          'Tap a selected slice again to unselect it.',
          `Serve ${neededForLevel} right orders to level up!`,
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8F0' },
  header: { backgroundColor: COLORS.orangeDark, padding: 14 },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold', flex: 1, textAlign: 'center' },
  helpBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
  headerSubtext: { color: '#FFE0B2', fontSize: 12, marginTop: 4, textAlign: 'center' },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 24 },
  gameContainer: { padding: 18, maxWidth: 540, width: '100%', alignSelf: 'center' },
  instructionBox: {
    backgroundColor: COLORS.surface,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#FFB74D',
  },
  instructionLabel: { fontSize: 15, color: '#4E342E', marginBottom: 4 },
  fraction: { fontSize: 44, fontWeight: 'bold', color: COLORS.orangeDark, marginVertical: 4 },
  fractionMeaning: { fontSize: 15, color: '#4E342E', textAlign: 'center' },
  fractionBold: { fontWeight: 'bold', color: COLORS.primaryDark },
  feedbackBox: { padding: 12, borderRadius: 12, marginBottom: 14 },
  feedbackOk: { backgroundColor: COLORS.primaryLight },
  feedbackBad: { backgroundColor: COLORS.dangerBg },
  feedbackText: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  plateContainer: {
    backgroundColor: COLORS.surface,
    padding: 18,
    borderRadius: 16,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#FFB74D',
  },
  plateLabel: { fontSize: 15, color: '#4E342E', textAlign: 'center', marginBottom: 14 },
  slicesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  slice: {
    width: 72,
    height: 72,
    backgroundColor: '#FFF8E1',
    borderRadius: 36,
    borderWidth: 3,
    borderColor: '#BDBDBD',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedSlice: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryDark },
  food: { fontSize: 34 },
  checkmark: { position: 'absolute', fontSize: 26, fontWeight: 'bold', color: COLORS.primaryDark },
  selectionText: { fontSize: 17, fontWeight: 'bold', color: COLORS.textPrimary, textAlign: 'center' },
  footer: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#FFF8F0',
    borderTopWidth: 2,
    borderTopColor: '#FFB74D',
  },
  submitButton: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    minHeight: 54,
    justifyContent: 'center',
  },
  submitButtonText: { color: '#FFFFFF', fontSize: 19, fontWeight: 'bold' },
});

export default ChefFractionsGame;
