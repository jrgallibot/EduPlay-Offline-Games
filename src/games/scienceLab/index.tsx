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
import { getDifficulty } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

interface Experiment {
  name: string;
  ingredients: string[];
  hint: string;
  result: string;
  icon: string;
}

const experiments: Experiment[] = [
  {
    name: 'Fizzy Volcano',
    ingredients: ['🌋 Baking Soda', '🍋 Vinegar'],
    hint: 'Mix a white powder with a sour liquid!',
    result: '💥 Bubbly Eruption!',
    icon: '🌋',
  },
  {
    name: 'Plant Growth',
    ingredients: ['🌱 Seed', '💧 Water', '☀️ Sunlight'],
    hint: 'What 3 things does a tiny seed need to sprout?',
    result: '🌿 Growing Plant!',
    icon: '🌱',
  },
  {
    name: 'Magnet Power',
    ingredients: ['🧲 Magnet', '📎 Metal'],
    hint: 'Combine something magnetic with a shiny paperclip!',
    result: '✨ Magnetic Pull!',
    icon: '🧲',
  },
  {
    name: 'Rainbow Prism',
    ingredients: ['💧 Water', '☀️ Sunlight', '💎 Prism'],
    hint: 'Bend bright light through water and crystal!',
    result: '🌈 Bright Rainbow!',
    icon: '🌈',
  },
  {
    name: 'Floating Egg',
    ingredients: ['🥚 Egg', '💧 Water', '🧂 Salt'],
    hint: 'Make water denser with salt so an egg can float!',
    result: '🥚 Egg Floats!',
    icon: '🥚',
  },
  {
    name: 'Gas Balloon',
    ingredients: ['🎈 Balloon', '🌋 Baking Soda', '🍋 Vinegar'],
    hint: 'Trap volcano fizz gas inside a balloon!',
    result: '🎈 Self-Inflating Balloon!',
    icon: '🎈',
  },
];

const ALL_INGREDIENTS = [
  '🌋 Baking Soda',
  '🍋 Vinegar',
  '🌱 Seed',
  '💧 Water',
  '☀️ Sunlight',
  '🧲 Magnet',
  '📎 Metal',
  '💎 Prism',
  '🥚 Egg',
  '🧂 Salt',
  '🎈 Balloon',
];

const ScienceLabGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [currentExperiment, setCurrentExperiment] = useState<Experiment | null>(null);
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);
  const [completedExperiments, setCompletedExperiments] = useState<string[]>([]);
  const [showResult, setShowResult] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('science', 'Junior Scientist');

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

  useEffect(() => {
    loadProgress();
    startBackgroundMusic();
    return () => {
      clearTimers();
      stopBackgroundMusic();
    };
  }, []);

  const loadProgress = async () => {
    const progress = await getGameProgress('science');
    if (progress) {
      setLevel(progress.level);
      setScore(progress.score);
    }
  };

  const diff = getDifficulty();
  const needed = diff === 'easy' ? 2 : diff === 'hard' ? 6 : 4;

  const selectExperiment = (experiment: Experiment) => {
    setCurrentExperiment(experiment);
    setSelectedIngredients([]);
    setShowResult(false);
    // Auto-show clue on Easy mode so children learn while playing!
    setShowHint(getDifficulty() === 'easy');
    setFeedback(null);
    playSoundEffect('click');
  };

  const toggleIngredient = (ingredient: string) => {
    playSoundEffect('click');
    setFeedback(null);
    if (selectedIngredients.includes(ingredient)) {
      setSelectedIngredients(selectedIngredients.filter((i) => i !== ingredient));
    } else {
      setSelectedIngredients([...selectedIngredients, ingredient]);
    }
  };

  const runExperiment = async () => {
    if (!currentExperiment) return;

    const correctIngredients = currentExperiment.ingredients;
    const isCorrect =
      selectedIngredients.length === correctIngredients.length &&
      selectedIngredients.every((ing) => correctIngredients.includes(ing));

    if (isCorrect) {
      playSoundEffect('win');
      recordAnswer(true);
      setShowResult(true);
      const newScore = score + 30;
      setScore(newScore);

      if (!completedExperiments.includes(currentExperiment.name)) {
        const newCompleted = [...completedExperiments, currentExperiment.name];
        setCompletedExperiments(newCompleted);

        if (newCompleted.length >= needed) {
          await playWinMusic();
          const newLevel = level + 1;
          await updateGameProgress('science', {
            level: newLevel,
            score: newScore,
            stars: 3,
            completed: 1,
          });
          await recordLevelComplete(newLevel);
          setShowReward(true);
          const t1 = setTimeout(() => {
            setShowReward(false);
            setLevel(newLevel);
            setCompletedExperiments([]);
          }, 2400);
          timersRef.current.push(t1);
        }
      }

      const t2 = setTimeout(() => {
        setShowResult(false);
        setCurrentExperiment(null);
      }, 1700);
      timersRef.current.push(t2);
    } else {
      recordAnswer(false);
      await playLoseMusic();
      playSoundEffect('wrong');
      setFeedback(
        `Not quite! This experiment needs ${correctIngredients.length} specific ingredients. Tap Hint if you need a clue!`
      );
    }
  };

  if (showResult && currentExperiment) {
    return (
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
        <View style={styles.resultContainer}>
          <Text style={styles.resultTitle}>Success!</Text>
          <Text style={styles.resultIcon}>{currentExperiment.result}</Text>
          <Text style={styles.resultText}>{currentExperiment.name} Complete!</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          Level {level} | Score: {score} | Done: {completedExperiments.length}/{needed}
        </Text>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => setShowGuide(true)}
          accessibilityRole="button"
          accessibilityLabel="How to play Science Lab"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {!currentExperiment ? (
          <View style={styles.experimentsContainer}>
            <Text style={styles.title}>🧪 Choose an Experiment</Text>
            <Text style={styles.subtitle}>Complete {needed} experiments to level up!</Text>
            {experiments.map((exp) => {
              const isCompleted = completedExperiments.includes(exp.name);
              return (
                <TouchableOpacity
                  key={exp.name}
                  style={[styles.experimentCard, isCompleted && styles.completedCard]}
                  onPress={() => selectExperiment(exp)}
                  accessibilityRole="button"
                >
                  <Text style={styles.experimentIcon}>{exp.icon}</Text>
                  <View style={styles.expInfo}>
                    <Text style={styles.experimentName}>{exp.name}</Text>
                    <Text style={styles.expCount}>
                      Needs {exp.ingredients.length} ingredients
                    </Text>
                  </View>
                  {isCompleted && <Text style={styles.checkmark}>✅</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <View style={styles.labContainer}>
            <Text style={styles.labTitle}>
              {currentExperiment.icon} {currentExperiment.name}
            </Text>
            <Text style={styles.instruction}>
              Pick the {currentExperiment.ingredients.length} right ingredients:
            </Text>

            <TouchableOpacity
              style={styles.hintToggle}
              onPress={() => setShowHint((h) => !h)}
              accessibilityRole="button"
            >
              <Text style={styles.hintToggleText}>
                {showHint ? '🙈 Hide Hint' : '💡 Show Hint'}
              </Text>
            </TouchableOpacity>

            {showHint && (
              <View style={styles.hintBox}>
                <Text style={styles.hintText}>💡 {currentExperiment.hint}</Text>
              </View>
            )}

            {feedback ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{feedback}</Text>
              </View>
            ) : null}

            <View style={styles.ingredientsGrid}>
              {(diff === 'easy'
                ? [
                    ...currentExperiment.ingredients,
                    ...ALL_INGREDIENTS.filter(
                      (item) => !currentExperiment.ingredients.includes(item)
                    ).slice(0, 2),
                  ]
                : ALL_INGREDIENTS
              ).map((ingredient) => {
                const isSelected = selectedIngredients.includes(ingredient);
                return (
                  <TouchableOpacity
                    key={ingredient}
                    style={[styles.ingredientButton, isSelected && styles.selectedIngredient]}
                    onPress={() => toggleIngredient(ingredient)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.ingredientText,
                        isSelected && styles.selectedIngredientText,
                      ]}
                    >
                      {ingredient}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.runButton}
              onPress={runExperiment}
              accessibilityRole="button"
            >
              <Text style={styles.runButtonText}>🔬 Run Experiment!</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.backButton}
              onPress={() => setCurrentExperiment(null)}
              accessibilityRole="button"
            >
              <Text style={styles.backButtonText}>← Back to Lab</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Science Master!"
        rewardIcon="🧪"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Science Tap Lab"
        icon="🧪"
        steps={[
          { emoji: '🧪', text: 'Pick one of the 6 fun experiments from the list' },
          { emoji: '👆', text: 'Tap the exact ingredients needed to make it react' },
          { emoji: '💡', text: 'Tap Show Hint anytime if you need a science clue' },
          { emoji: '🔬', text: 'Tap Run Experiment! to see what happens!' },
        ]}
        tips={[
          `Complete ${needed} experiments to earn your Science Master trophy!`,
          'Tap a selected ingredient again to unselect it.',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.primaryDark,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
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
  scrollContent: { paddingBottom: 32 },
  experimentsContainer: { padding: 18, maxWidth: 540, width: '100%', alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', color: COLORS.primaryDark, textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 18 },
  experimentCard: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.primarySoft,
  },
  completedCard: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  experimentIcon: { fontSize: 38, marginRight: 14 },
  expInfo: { flex: 1 },
  experimentName: { fontSize: 17, fontWeight: 'bold', color: COLORS.textPrimary },
  expCount: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  checkmark: { fontSize: 26 },
  labContainer: { padding: 18, maxWidth: 540, width: '100%', alignSelf: 'center' },
  labTitle: { fontSize: 24, fontWeight: 'bold', color: COLORS.primaryDark, textAlign: 'center', marginBottom: 8 },
  instruction: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 12 },
  hintToggle: {
    alignSelf: 'center',
    backgroundColor: COLORS.blue,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    marginBottom: 12,
  },
  hintToggleText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 14 },
  hintBox: {
    backgroundColor: COLORS.amberLight,
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.orange,
  },
  hintText: { fontSize: 14, color: COLORS.textPrimary, textAlign: 'center' },
  errorBox: { backgroundColor: COLORS.dangerBg, padding: 12, borderRadius: 12, marginBottom: 12 },
  errorText: { fontSize: 14, fontWeight: '600', color: COLORS.danger, textAlign: 'center' },
  ingredientsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginBottom: 18, gap: 8 },
  ingredientButton: {
    backgroundColor: COLORS.surface,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  selectedIngredient: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  ingredientText: { fontSize: 15, color: COLORS.textPrimary, fontWeight: '600' },
  selectedIngredientText: { color: '#FFFFFF', fontWeight: 'bold' },
  runButton: { backgroundColor: COLORS.orangeDark, padding: 18, borderRadius: 14, marginBottom: 10 },
  runButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  backButton: { backgroundColor: COLORS.textSecondary, padding: 14, borderRadius: 14 },
  backButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', textAlign: 'center' },
  resultContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.primaryDark, padding: 24 },
  resultTitle: { fontSize: 42, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 16 },
  resultIcon: { fontSize: 72, color: '#FFFFFF', marginBottom: 16, textAlign: 'center' },
  resultText: { fontSize: 22, color: '#FFFFFF', fontWeight: 'bold', textAlign: 'center' },
});

export default ScienceLabGame;
