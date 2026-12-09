import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Speech from 'expo-speech';
import { shuffle } from '../../utils/math';
import {
  playSoundEffect,
  startBackgroundMusic,
  stopBackgroundMusic,
  playWinMusic,
  playLoseMusic,
  cleanupAudio,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, scaleNeeded } from '../../utils/difficulty';
import { sanitizeText } from '../../utils/security';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

interface Fruit {
  emoji: string;
  name: string;
  hint: string;
}

const FRUITS: Fruit[] = [
  { emoji: '🍎', name: 'apple', hint: 'Red and crunchy' },
  { emoji: '🍌', name: 'banana', hint: 'Yellow and curved' },
  { emoji: '🍊', name: 'orange', hint: 'Round and citrusy' },
  { emoji: '🍇', name: 'grape', hint: 'Small and purple in bunches' },
  { emoji: '🍓', name: 'strawberry', hint: 'Red berry with tiny seeds' },
  { emoji: '🍉', name: 'watermelon', hint: 'Big and green outside, juicy red inside' },
  { emoji: '🍑', name: 'peach', hint: 'Fuzzy and sweet pink-orange' },
  { emoji: '🍒', name: 'cherry', hint: 'Small red pair on stems' },
  { emoji: '🥝', name: 'kiwi', hint: 'Fuzzy brown outside, bright green inside' },
  { emoji: '🍐', name: 'pear', hint: 'Green and shaped like a bell' },
  { emoji: '🥭', name: 'mango', hint: 'Golden and tropical' },
  { emoji: '🍍', name: 'pineapple', hint: 'Spiky yellow crown on top' },
];

const EASY_FRUITS = FRUITS.slice(0, 6);
const baseRequired = (level: number) => (level <= 2 ? 3 : level <= 4 ? 4 : 5);
const requiredCorrectForLevel = (level: number) => scaleNeeded(baseRequired(level), getDifficulty());

function normalizeInput(input: string): string {
  return sanitizeText(input, 40)
    .toLowerCase()
    .replace(/^(a |an )/, '')
    .trim();
}

function isAnswerCorrect(rawInput: string, correctName: string): boolean {
  const raw = normalizeInput(rawInput);
  const correct = correctName.toLowerCase();
  if (!raw) return false;
  if (raw === correct) return true;
  if (raw === correct + 's') return true;
  if (raw.endsWith('es') && raw.slice(0, -2) === correct) return true;
  if (raw.endsWith('ies') && raw.slice(0, -3) + 'y' === correct) return true;
  if (correct.endsWith('y') && raw === correct.slice(0, -1) + 'ies') return true;
  return false;
}

type Choice = { letter: string; name: string };

function getChoices(correct: Fruit, pool: Fruit[], count: number = 3): Choice[] {
  const others = shuffle(pool.filter((f) => f.name !== correct.name));
  const raw = shuffle([correct.name, ...others.slice(0, count - 1).map((f) => f.name)]);
  const letters = ['A', 'B', 'C'];
  return raw.map((name, i) => ({ letter: letters[i] || String(i + 1), name }));
}

const FruitFinderGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [currentFruit, setCurrentFruit] = useState<Fruit | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [correctCount, setCorrectCount] = useState(0);
  const [showReward, setShowReward] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [isLocked, setIsLocked] = useState(false);

  const correctCountRef = useRef(0);
  const levelRef = useRef(1);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('fruit', 'Fruit Vocabulary Pro');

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

  const getFruitPool = (lvl: number) => {
    const diff = getDifficulty();
    if (diff === 'easy') return lvl <= 4 ? EASY_FRUITS : FRUITS;
    if (diff === 'hard') return FRUITS;
    return lvl <= 2 ? EASY_FRUITS : FRUITS;
  };

  const speakQuestion = (optionList: Choice[]) => {
    if (optionList.length < 2) return;
    try {
      Speech.stop();
      const spokenOpts = optionList.map((o) => `${o.letter}. ${o.name}`).join('. ');
      const phrase = `What is this fruit? ${spokenOpts}.`;
      Speech.speak(phrase, { rate: 0.78, volume: 1, language: 'en' });
    } catch {
      // ignore speech errors
    }
  };

  const generateNewFruit = useCallback((levelOverride?: number) => {
    const lvl = typeof levelOverride === 'number' ? levelOverride : levelRef.current;
    const diff = getDifficulty();
    const pool = getFruitPool(lvl);
    const randomFruit = pool[Math.floor(Math.random() * pool.length)];
    const optionList = getChoices(randomFruit, pool, diff === 'easy' ? 2 : 3);

    setCurrentFruit(randomFruit);
    setChoices(optionList);
    setUserAnswer('');
    setShowHint(diff === 'easy');
    setFeedback(null);
    setIsLocked(false);

    const t = setTimeout(() => {
      speakQuestion(optionList);
    }, 600);
    timersRef.current.push(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const progress = await getGameProgress('fruit');
      if (cancelled) return;
      const startLevel = progress?.level ?? 1;
      levelRef.current = startLevel;
      setLevel(startLevel);
      setScore(progress?.score ?? 0);
      generateNewFruit(startLevel);
    })();
    startBackgroundMusic();
    return () => {
      cancelled = true;
      clearTimers();
      stopBackgroundMusic();
    };
  }, [generateNewFruit]);

  const checkAnswer = async () => {
    if (!currentFruit || isLocked || !userAnswer.trim()) return;

    const isCorrect = isAnswerCorrect(userAnswer, currentFruit.name);
    recordAnswer(isCorrect);

    if (isCorrect) {
      setIsLocked(true);
      playSoundEffect('correct');
      const newScore = score + 20;
      setScore(newScore);
      correctCountRef.current = correctCount + 1;
      setCorrectCount(correctCountRef.current);

      const required = requiredCorrectForLevel(levelRef.current);
      if (correctCountRef.current >= required) {
        await playWinMusic();
        const newLevel = levelRef.current + 1;
        levelRef.current = newLevel;
        await updateGameProgress('fruit', {
          level: newLevel,
          score: newScore,
          stars: Math.min(3, level),
          completed: 1,
        });
        await recordLevelComplete(newLevel);
        setFeedback({ text: `Awesome! It's ${currentFruit.name}! Level Up! 🎉`, ok: true });
        setShowReward(true);
        const t = setTimeout(() => {
          setShowReward(false);
          setLevel(newLevel);
          correctCountRef.current = 0;
          setCorrectCount(0);
          generateNewFruit(newLevel);
        }, 2000);
        timersRef.current.push(t);
      } else {
        setFeedback({ text: `Correct! That's a ${currentFruit.name}! 🍎`, ok: true });
        const t = setTimeout(() => generateNewFruit(levelRef.current), 950);
        timersRef.current.push(t);
      }
    } else {
      await playLoseMusic();
      playSoundEffect('wrong');
      setShowHint(true);
      setFeedback({
        text: `Not quite! Hint: ${currentFruit.hint}. Try again!`,
        ok: false,
      });
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerText}>
            Level {level} | Score: {score} | Correct: {correctCount}/{requiredCorrectForLevel(level)}
          </Text>
          <TouchableOpacity
            style={styles.helpBtn}
            onPress={() => setShowGuide(true)}
            accessibilityRole="button"
            accessibilityLabel="How to play Fruit Finder"
          >
            <Text style={styles.helpBtnText}>?</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.gameContainer}>
          <Text style={styles.title}>🍎 Fruit Finder</Text>
          <Text style={styles.instruction}>
            Choose A, B, or C — or type the fruit name below!
          </Text>

          {feedback ? (
            <View style={[styles.feedbackBox, feedback.ok ? styles.feedbackOk : styles.feedbackBad]}>
              <Text style={styles.feedbackText}>{feedback.text}</Text>
            </View>
          ) : null}

          {currentFruit && (
            <>
              <TouchableOpacity
                style={styles.hearButton}
                onPress={() => speakQuestion(choices)}
                accessibilityRole="button"
              >
                <Text style={styles.hearButtonText}>🔊 Hear Choices Aloud</Text>
              </TouchableOpacity>

              <View style={styles.fruitContainer}>
                <Text style={styles.fruitEmoji}>{currentFruit.emoji}</Text>
              </View>

              <View style={styles.choicesRow}>
                {choices.map((c) => (
                  <TouchableOpacity
                    key={c.letter}
                    style={[
                      styles.choiceButton,
                      userAnswer === c.name && styles.choiceButtonSelected,
                    ]}
                    onPress={() => {
                      playSoundEffect('click');
                      setUserAnswer(c.name);
                      setFeedback(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: userAnswer === c.name }}
                  >
                    <Text style={styles.choiceLetter}>{c.letter}.</Text>
                    <Text style={styles.choiceName}>{c.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={styles.hintButton}
                onPress={() => setShowHint((h) => !h)}
                accessibilityRole="button"
              >
                <Text style={styles.hintButtonText}>
                  {showHint ? '🙈 Hide Hint' : '💡 Show Hint'}
                </Text>
              </TouchableOpacity>

              {showHint && (
                <View style={styles.hintContainer}>
                  <Text style={styles.hintText}>Hint: {currentFruit.hint}</Text>
                </View>
              )}

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Or type the fruit name:</Text>
                <TextInput
                  style={styles.input}
                  value={userAnswer}
                  onChangeText={(t) => {
                    setUserAnswer(t);
                    setFeedback(null);
                  }}
                  placeholder="e.g., apple"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={30}
                  onSubmitEditing={checkAnswer}
                  accessibilityLabel="Fruit name input"
                />
              </View>

              <TouchableOpacity
                style={[styles.checkButton, !userAnswer.trim() && styles.checkButtonDisabled]}
                onPress={checkAnswer}
                disabled={!userAnswer.trim() || isLocked}
                accessibilityRole="button"
              >
                <Text style={styles.checkButtonText}>✓ Check Answer</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.skipButton}
                onPress={() => generateNewFruit(levelRef.current)}
                accessibilityRole="button"
              >
                <Text style={styles.skipButtonText}>⏭️ Skip This Fruit</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Fruit Expert!"
        rewardIcon="🏆"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Fruit Finder"
        icon="🍎"
        steps={[
          { emoji: '👀', text: 'Look at the fruit picture in the card.' },
          { emoji: '🔊', text: 'Tap Hear Choices Aloud to listen to options A, B, and C.' },
          { emoji: '⌨️', text: 'Tap a choice or type the fruit name, then tap Check Answer!' },
        ]}
        tips={[
          'Need help? Tap Show Hint for a clue.',
          'Both singular and plural (apple / apples) are accepted!',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.amberLight },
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
  scrollContent: { flexGrow: 1, padding: 18, paddingBottom: 32 },
  gameContainer: { flex: 1, alignItems: 'center', maxWidth: 500, width: '100%', alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: 'bold', color: COLORS.orangeDark, textAlign: 'center', marginBottom: 6 },
  instruction: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 12 },
  feedbackBox: { width: '100%', padding: 12, borderRadius: 12, marginBottom: 12 },
  feedbackOk: { backgroundColor: COLORS.primaryLight },
  feedbackBad: { backgroundColor: COLORS.dangerBg },
  feedbackText: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  hearButton: {
    backgroundColor: COLORS.blue,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 999,
    marginBottom: 14,
  },
  hearButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  fruitContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 32,
    marginBottom: 18,
    borderWidth: 2,
    borderColor: '#FFCC80',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  fruitEmoji: { fontSize: 96, textAlign: 'center' },
  choicesRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginBottom: 16 },
  choiceButton: {
    backgroundColor: COLORS.surface,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.orange,
    minWidth: 96,
    alignItems: 'center',
  },
  choiceButtonSelected: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primaryDark, borderWidth: 3 },
  choiceLetter: { fontSize: 16, fontWeight: 'bold', color: COLORS.orangeDark },
  choiceName: { fontSize: 15, fontWeight: '600', color: COLORS.textPrimary, marginTop: 2 },
  hintButton: { backgroundColor: COLORS.primary, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10, marginBottom: 12 },
  hintButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  hintContainer: {
    backgroundColor: COLORS.primaryLight,
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.primary,
    width: '100%',
  },
  hintText: { fontSize: 15, color: COLORS.primaryDark, textAlign: 'center', fontWeight: '600' },
  inputContainer: { width: '100%', marginBottom: 14 },
  inputLabel: { fontSize: 15, color: COLORS.textPrimary, marginBottom: 6, fontWeight: 'bold' },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.orange,
    borderRadius: 12,
    padding: 14,
    fontSize: 18,
    textAlign: 'center',
    color: COLORS.textPrimary,
  },
  checkButton: { backgroundColor: COLORS.primaryDark, padding: 16, borderRadius: 12, width: '100%', marginBottom: 10 },
  checkButtonDisabled: { backgroundColor: COLORS.disabledBg },
  checkButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: 'bold', textAlign: 'center' },
  skipButton: { backgroundColor: COLORS.textSecondary, padding: 14, borderRadius: 12, width: '100%' },
  skipButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', textAlign: 'center' },
});

export default FruitFinderGame;
