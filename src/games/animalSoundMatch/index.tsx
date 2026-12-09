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
  playAnimalSound,
  cleanupAudio,
  initializeAudio,
  loadSoundSetting,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, scaleNeeded, scaleChoices } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

const ANIMALS = [
  { emoji: '🐄', name: 'Cow', key: 'cow' },
  { emoji: '🐕', name: 'Dog', key: 'dog' },
  { emoji: '🐱', name: 'Cat', key: 'cat' },
  { emoji: '🐷', name: 'Pig', key: 'pig' },
  { emoji: '🐔', name: 'Chicken', key: 'chicken' },
  { emoji: '🐑', name: 'Sheep', key: 'sheep' },
  { emoji: '🦆', name: 'Duck', key: 'duck' },
  { emoji: '🐸', name: 'Frog', key: 'frog' },
];

const REPEAT_DELAY_MS = 1350;
const baseNeeded = (level: number) => (level <= 2 ? 2 : level <= 4 ? 3 : 4);
const neededPerLevel = (level: number) => scaleNeeded(baseNeeded(level), getDifficulty());

const AnimalSoundMatchGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [target, setTarget] = useState<(typeof ANIMALS)[0] | null>(null);
  const [choices, setChoices] = useState<typeof ANIMALS>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [isAnswerLocked, setIsAnswerLocked] = useState(false);

  const correctCountRef = useRef(0);
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('animalSound', 'Animal Sound Explorer');

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  useFocusEffect(
    useCallback(() => {
      return () => {
        clearTimers();
        cleanupAudio();
      };
    }, [])
  );

  const playSoundThreeTimes = useCallback((animal: (typeof ANIMALS)[0]) => {
    clearTimers();
    stopBackgroundMusic();
    [0, 1, 2].forEach((i) => {
      const t = setTimeout(() => {
        playAnimalSound(animal.key);
      }, i * REPEAT_DELAY_MS);
      timersRef.current.push(t);
    });
  }, []);

  const newRound = useCallback(() => {
    clearTimers();
    setFeedback(null);
    setIsAnswerLocked(false);
    const t = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
    setTarget(t);
    const others = shuffle(ANIMALS.filter((a) => a.name !== t.name));
    const choiceCount = scaleChoices(3, 6, getDifficulty());
    // Properly shuffle choices so the first animal isn't always right!
    setChoices(shuffle([t, ...others.slice(0, choiceCount - 1)]));

    const timer = setTimeout(() => playSoundThreeTimes(t), 650);
    timersRef.current.push(timer);
  }, [playSoundThreeTimes]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      loadSoundSetting();
      await initializeAudio();
      if (cancelled) return;
      const progress = await getGameProgress('animalSound');
      if (cancelled) return;
      if (progress) {
        levelRef.current = progress.level;
        scoreRef.current = progress.score;
        setLevel(progress.level);
        setScore(progress.score);
      }
      newRound();
    })();
    return () => {
      cancelled = true;
      clearTimers();
      stopBackgroundMusic();
    };
  }, [newRound]);

  const onTapAnimal = async (animal: (typeof ANIMALS)[0]) => {
    if (!target || isAnswerLocked) return;

    if (animal.name === target.name) {
      setIsAnswerLocked(true);
      clearTimers();
      playSoundEffect('correct');
      recordAnswer(true);
      setFeedback({ text: `Correct! That's the ${target.name}! ${target.emoji}`, ok: true });
      correctCountRef.current = correctCount + 1;
      scoreRef.current = score + 20;
      setCorrectCount(correctCountRef.current);
      setScore(scoreRef.current);

      const needed = neededPerLevel(levelRef.current);
      if (correctCountRef.current >= needed) {
        await playWinMusic();
        const newLevel = levelRef.current + 1;
        levelRef.current = newLevel;
        await updateGameProgress('animalSound', {
          level: newLevel,
          score: scoreRef.current,
          stars: Math.min(3, level),
          completed: 1,
        });
        await recordLevelComplete(newLevel);
        setShowReward(true);
        const t = setTimeout(() => {
          setShowReward(false);
          setLevel(newLevel);
          correctCountRef.current = 0;
          setCorrectCount(0);
          newRound();
        }, 2100);
        timersRef.current.push(t);
      } else {
        const t = setTimeout(() => newRound(), 1400);
        timersRef.current.push(t);
      }
    } else {
      playSoundEffect('wrong');
      recordAnswer(false);
      setFeedback({
        text: `Not quite! That was ${animal.name}. Listen again!`,
        ok: false,
      });
      const t = setTimeout(() => playSoundThreeTimes(target), 550);
      timersRef.current.push(t);
    }
  };

  const needed = neededPerLevel(level);

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerText}>
            Level {level} | Score: {score} | Correct: {correctCount}/{needed}
          </Text>
          <TouchableOpacity
            style={styles.helpBtn}
            onPress={() => setShowGuide(true)}
            accessibilityRole="button"
            accessibilityLabel="How to play Animal Sound Match"
          >
            <Text style={styles.helpBtnText}>?</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.objectiveBox}>
        <Text style={styles.objectiveTitle}>🐾 Which animal makes this sound?</Text>
        <Text style={styles.objectiveHint}>Listen carefully, then tap the matching animal!</Text>
        <TouchableOpacity
          style={styles.replayBtn}
          onPress={() => target && playSoundThreeTimes(target)}
          disabled={!target}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={styles.replayBtnText}>🔊 Play Animal Sound Again</Text>
        </TouchableOpacity>
        {feedback ? (
          <View style={[styles.feedbackPill, feedback.ok ? styles.fbOk : styles.fbBad]}>
            <Text style={styles.feedbackText}>{feedback.text}</Text>
          </View>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.choices}>
          {choices.map((animal, index) => (
            <TouchableOpacity
              key={`${animal.key}-${index}`}
              style={[styles.animalButton, isAnswerLocked && styles.animalButtonDisabled]}
              onPress={() => onTapAnimal(animal)}
              activeOpacity={0.8}
              disabled={isAnswerLocked}
              accessibilityRole="button"
              accessibilityLabel={animal.name}
            >
              <Text style={styles.animalEmoji}>{animal.emoji}</Text>
              <Text style={styles.animalName}>{animal.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Sound Master!"
        rewardIcon="🐾"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Animal Sound Match"
        icon="🐾"
        steps={[
          { emoji: '🔊', text: 'Listen closely to the real animal sound!' },
          { emoji: '👆', text: 'Tap the animal card that makes that sound.' },
          { emoji: '⭐', text: `Match ${needed} animal sounds to level up!` },
        ]}
        tips={['Tap “Play Animal Sound Again” anytime to replay the sound.']}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF3E0' },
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
  objectiveBox: {
    backgroundColor: COLORS.orange,
    margin: 14,
    padding: 16,
    borderRadius: 18,
    alignItems: 'center',
  },
  objectiveTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 4, textAlign: 'center' },
  objectiveHint: { fontSize: 14, color: '#FFF3E0', marginBottom: 12, textAlign: 'center' },
  replayBtn: { paddingVertical: 12, paddingHorizontal: 20, backgroundColor: COLORS.surface, borderRadius: 999 },
  replayBtnText: { fontSize: 14, fontWeight: 'bold', color: COLORS.orangeDark },
  feedbackPill: { marginTop: 12, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  fbOk: { backgroundColor: COLORS.primaryLight },
  fbBad: { backgroundColor: COLORS.dangerBg },
  feedbackText: { fontSize: 14, fontWeight: 'bold', color: COLORS.textPrimary, textAlign: 'center' },
  scrollContent: { padding: 16, flexGrow: 1, justifyContent: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16, maxWidth: 440, alignSelf: 'center' },
  animalButton: {
    width: 112,
    height: 112,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFB74D',
  },
  animalButtonDisabled: { opacity: 0.7 },
  animalEmoji: { fontSize: 48 },
  animalName: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginTop: 4 },
});

export default AnimalSoundMatchGame;
