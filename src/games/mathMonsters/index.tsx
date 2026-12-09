import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { generateMathQuestion, calculateStars } from '../../utils/math';
import {
  playSoundEffect,
  startBackgroundMusic,
  stopBackgroundMusic,
  playWinMusic,
  playLoseMusic,
  cleanupAudio,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, getDifficultyLabel } from '../../utils/difficulty';
import { ProgressBar } from '../../components/ProgressBar';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

const MathMonstersGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [question, setQuestion] = useState(() => generateMathQuestion(1, getDifficulty()));
  const [monsterHealth, setMonsterHealth] = useState(100);
  const [playerHealth, setPlayerHealth] = useState(100);
  const [streak, setStreak] = useState(0);
  const [showReward, setShowReward] = useState(false);
  const [showGameOver, setShowGameOver] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [questionCount, setQuestionCount] = useState(0);
  const [showGuide, setShowGuide] = useState(true);
  const [isAnswering, setIsAnswering] = useState(false);
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const levelCompleteRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('math', 'Math Monster Slayer');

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
    let cancelled = false;
    (async () => {
      const progress = await getGameProgress('math');
      if (cancelled) return;
      if (progress) {
        levelRef.current = progress.level;
        scoreRef.current = progress.score;
        setLevel(progress.level);
        setScore(progress.score);
        setQuestion(generateMathQuestion(progress.level, getDifficulty()));
      }
    })();
    startBackgroundMusic();
    return () => {
      cancelled = true;
      clearTimers();
      stopBackgroundMusic();
    };
  }, []);

  const resetLevel = (targetLevel: number) => {
    setMonsterHealth(100);
    setPlayerHealth(100);
    setStreak(0);
    setQuestionCount(0);
    setFeedback(null);
    setShowGameOver(false);
    setIsAnswering(false);
    setQuestion(generateMathQuestion(targetLevel, getDifficulty()));
  };

  const handleLevelComplete = async (finalScore: number, count: number) => {
    if (levelCompleteRef.current) return;
    levelCompleteRef.current = true;

    await playWinMusic();
    const stars = calculateStars(finalScore, Math.max(1, count) * 10);
    const newLevel = levelRef.current + 1;
    levelRef.current = newLevel;

    await updateGameProgress('math', {
      level: newLevel,
      score: finalScore,
      stars: Math.max(1, Math.min(3, stars)),
      completed: 1,
    });
    await recordLevelComplete(newLevel);

    setLevel(newLevel);
    setShowReward(true);
    const t = setTimeout(() => {
      setShowReward(false);
      resetLevel(newLevel);
      levelCompleteRef.current = false;
    }, 2400);
    timersRef.current.push(t);
  };

  const handleAnswer = (selectedAnswer: number) => {
    if (isAnswering || showGameOver || showReward) return;
    setIsAnswering(true);

    const correct = selectedAnswer === question.answer;
    recordAnswer(correct);

    if (correct) {
      playSoundEffect('correct');
      const diff = getDifficulty();
      const nextCount = questionCount + 1;
      const baseDmg = diff === 'easy' ? 35 : diff === 'hard' ? 18 : 25;
      const dmg = baseDmg + streak * 5;
      const nextMonsterHp = Math.max(0, monsterHealth - dmg);
      const nextScore = scoreRef.current + 10 + streak * 2;
      scoreRef.current = nextScore;

      setQuestionCount(nextCount);
      setMonsterHealth(nextMonsterHp);
      setScore(nextScore);
      setStreak((k) => k + 1);
      setFeedback({ text: `Direct hit! -${dmg} Monster HP! ⚡`, ok: true });

      if (nextMonsterHp <= 0) {
        handleLevelComplete(nextScore, nextCount);
        return;
      }
    } else {
      playSoundEffect('wrong');
      const diff = getDifficulty();
      const monsterHit = diff === 'easy' ? 5 : diff === 'hard' ? 20 : 12;
      const nextPlayerHp = Math.max(0, playerHealth - monsterHit);
      setPlayerHealth(nextPlayerHp);
      setStreak(0);
      setFeedback({ text: `Answer was ${question.answer}. Keep going! 🛡️`, ok: false });

      if (nextPlayerHp <= 0) {
        playLoseMusic();
        setShowGameOver(true);
        return;
      }
    }

    const t = setTimeout(() => {
      setQuestion(generateMathQuestion(levelRef.current, getDifficulty()));
      setIsAnswering(false);
    }, 450);
    timersRef.current.push(t);
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.statContainer}>
          <Text style={styles.stat}>Lvl {level}</Text>
          <Text style={styles.stat}>Score: {score}</Text>
          <Text style={styles.stat}>{getDifficultyLabel()}</Text>
          <TouchableOpacity
            style={styles.helpBtn}
            onPress={() => setShowGuide(true)}
            accessibilityRole="button"
            accessibilityLabel="How to play Math Monsters"
          >
            <Text style={styles.helpBtnText}>?</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.battleZone}>
          <View style={styles.fighterCard}>
            <Text style={styles.fighterEmoji} accessibilityElementsHidden>
              👾
            </Text>
            <View style={styles.hpWrap}>
              <Text style={styles.healthText}>Monster HP: {monsterHealth}</Text>
              <ProgressBar
                progress={monsterHealth / 100}
                color="#E53935"
                showPercentage={false}
              />
            </View>
          </View>

          <Text style={styles.vsText}>VS</Text>

          <View style={styles.fighterCard}>
            <Text style={styles.fighterEmoji} accessibilityElementsHidden>
              🧙
            </Text>
            <View style={styles.hpWrap}>
              <Text style={styles.healthText}>Your HP: {playerHealth}</Text>
              <ProgressBar
                progress={playerHealth / 100}
                color="#2E7D32"
                showPercentage={false}
              />
            </View>
          </View>
        </View>

        <View style={styles.questionContainer}>
          <Text style={styles.questionLabel}>Solve to Attack!</Text>
          <Text style={styles.question}>{question.question} = ?</Text>
          {feedback ? (
            <View style={[styles.feedbackPill, feedback.ok ? styles.feedbackOk : styles.feedbackBad]}>
              <Text style={styles.feedbackText}>{feedback.text}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.optionsContainer}>
          {question.options.map((option, index) => (
            <TouchableOpacity
              key={`${option}-${index}`}
              style={[styles.optionButton, isAnswering && styles.optionButtonDisabled]}
              onPress={() => handleAnswer(option)}
              disabled={isAnswering}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`Answer ${option}`}
            >
              <Text style={styles.optionText}>{option}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <Modal visible={showGameOver} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEmoji}>🛡️</Text>
            <Text style={styles.modalTitle}>Nice Try, Hero!</Text>
            <Text style={styles.modalBody}>
              The monster won this round, and you kept your {score} points. Ready for a rematch?
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => resetLevel(levelRef.current)}
              accessibilityRole="button"
            >
              <Text style={styles.retryBtnText}>🔄 Retry Level {level}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <RewardModal
        visible={showReward}
        rewardName={`Level ${level} Unlocked!`}
        rewardIcon="🏆"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Math Monsters Arena"
        icon="👾"
        steps={[
          { emoji: '➕', text: 'Look at the math question in the white card' },
          { emoji: '👆', text: 'Tap the correct answer from the 4 green buttons' },
          { emoji: '⚡', text: 'Correct answer = You attack the monster!' },
          { emoji: '🛡️', text: 'Wrong answer = Monster attacks you!' },
          { emoji: '🎯', text: 'Drop the monster HP to 0 to win the level!' },
        ]}
        tips={[
          'Build streaks for bonus attack power!',
          'Difficulty adjusts automatically from the Parent Dashboard.',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1E2A38' },
  header: { padding: 14, backgroundColor: '#263648' },
  statContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stat: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  helpBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 16 },
  scrollContent: { flexGrow: 1, justifyContent: 'space-between' },
  battleZone: { padding: 16, alignItems: 'center', gap: 10 },
  fighterCard: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C3E50',
    padding: 14,
    borderRadius: 16,
    gap: 14,
  },
  fighterEmoji: { fontSize: 52 },
  hpWrap: { flex: 1 },
  healthText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginBottom: 6 },
  vsText: { color: COLORS.gold, fontSize: 22, fontWeight: 'bold' },
  questionContainer: {
    backgroundColor: COLORS.surface,
    paddingVertical: 18,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  questionLabel: { fontSize: 15, color: COLORS.textSecondary, fontWeight: '600', marginBottom: 6 },
  question: { fontSize: 36, fontWeight: 'bold', color: COLORS.textPrimary },
  feedbackPill: { marginTop: 10, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  feedbackOk: { backgroundColor: COLORS.primaryLight },
  feedbackBad: { backgroundColor: COLORS.dangerBg },
  feedbackText: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    padding: 16,
    paddingBottom: 24,
    backgroundColor: COLORS.surface,
  },
  optionButton: {
    width: '46%',
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 18,
    borderRadius: 16,
    marginVertical: 8,
    alignItems: 'center',
    minHeight: 60,
    justifyContent: 'center',
  },
  optionButtonDisabled: { opacity: 0.6 },
  optionText: { color: COLORS.surface, fontSize: 26, fontWeight: 'bold' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 26,
    alignItems: 'center',
  },
  modalEmoji: { fontSize: 56, marginBottom: 10 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 8 },
  modalBody: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 20, lineHeight: 22 },
  retryBtn: {
    width: '100%',
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  retryBtnText: { color: COLORS.surface, fontSize: 17, fontWeight: 'bold' },
});

export default MathMonstersGame;
