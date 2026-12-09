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

interface CardItem {
  uid: number;
  emoji: string;
  label: string;
  matched: boolean;
}

const THEMES = [
  {
    name: 'Friendly Animals',
    items: [
      { emoji: '🐶', label: 'Dog' },
      { emoji: '🐱', label: 'Cat' },
      { emoji: '🐼', label: 'Panda' },
      { emoji: '🦊', label: 'Fox' },
      { emoji: '🦁', label: 'Lion' },
      { emoji: '🐸', label: 'Frog' },
      { emoji: '🐰', label: 'Rabbit' },
      { emoji: '🦉', label: 'Owl' },
    ],
  },
  {
    name: 'Space Adventure',
    items: [
      { emoji: '🚀', label: 'Rocket' },
      { emoji: '🪐', label: 'Saturn' },
      { emoji: '🌙', label: 'Moon' },
      { emoji: '⭐', label: 'Star' },
      { emoji: '🌍', label: 'Earth' },
      { emoji: '☄️', label: 'Comet' },
      { emoji: '🛸', label: 'Spaceship' },
      { emoji: '☀️', label: 'Sun' },
    ],
  },
  {
    name: 'Ocean Friends',
    items: [
      { emoji: '🐳', label: 'Whale' },
      { emoji: '🐙', label: 'Octopus' },
      { emoji: '🐢', label: 'Turtle' },
      { emoji: '🦀', label: 'Crab' },
      { emoji: '🐬', label: 'Dolphin' },
      { emoji: '🐠', label: 'Fish' },
      { emoji: '🦈', label: 'Shark' },
      { emoji: '🐚', label: 'Shell' },
    ],
  },
  {
    name: 'Yummy Treats',
    items: [
      { emoji: '🍎', label: 'Apple' },
      { emoji: '🍓', label: 'Strawberry' },
      { emoji: '🍌', label: 'Banana' },
      { emoji: '🍉', label: 'Watermelon' },
      { emoji: '🍕', label: 'Pizza' },
      { emoji: '🧁', label: 'Cupcake' },
      { emoji: '🍇', label: 'Grapes' },
      { emoji: '🥑', label: 'Avocado' },
    ],
  },
];

const getPairCount = (lvl: number, diff: Difficulty): number => {
  if (diff === 'easy') return lvl <= 2 ? 3 : 4; // Always gentle: 6 or 8 cards max!
  if (diff === 'hard') return Math.min(8, 5 + Math.floor((lvl - 1) / 2));
  return Math.min(6, 4 + Math.floor((lvl - 1) / 2));
};

const MemoryMatchGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>(() => getDifficulty());
  const [themeName, setThemeName] = useState(THEMES[0].name);
  const [cards, setCards] = useState<CardItem[]>([]);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [isPeeking, setIsPeeking] = useState(false);
  const [moves, setMoves] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);

  const levelRef = useRef(1);
  const scoreRef = useRef(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('memoryMatch', 'Memory Match Genius');

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const setupBoard = useCallback((lvl: number, diff: Difficulty) => {
    clearTimers();
    const theme = THEMES[(lvl - 1) % THEMES.length];
    const pairCount = getPairCount(lvl, diff);
    const chosen = shuffle(theme.items).slice(0, pairCount);
    const deck: CardItem[] = shuffle(
      [...chosen, ...chosen].map((item, idx) => ({
        uid: idx,
        emoji: item.emoji,
        label: item.label,
        matched: false,
      }))
    );

    setThemeName(theme.name);
    setCards(deck);
    setFlippedIndices([]);
    setMoves(0);
    setFeedback(null);
    setIsLocked(false);

    // Friendly peek at start on Easy & Normal so kids can memorize pairs
    if (diff !== 'hard') {
      setIsPeeking(true);
      const peekMs = diff === 'easy' ? 2200 : 1400;
      const t = setTimeout(() => setIsPeeking(false), peekMs);
      timersRef.current.push(t);
    } else {
      setIsPeeking(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      const latestDiff = getDifficulty();
      setDifficulty(latestDiff);
      return () => {
        clearTimers();
        cleanupAudio();
      };
    }, [])
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const diff = getDifficulty();
      setDifficulty(diff);
      const progress = await getGameProgress('memoryMatch');
      if (cancelled) return;
      const startLevel = progress?.level ?? 1;
      const startScore = progress?.score ?? 0;
      levelRef.current = startLevel;
      scoreRef.current = startScore;
      setLevel(startLevel);
      setScore(startScore);
      setupBoard(startLevel, diff);
    })();
    startBackgroundMusic();
    return () => {
      cancelled = true;
      clearTimers();
      stopBackgroundMusic();
    };
  }, [setupBoard]);

  const handleCardPress = async (index: number) => {
    if (isLocked || isPeeking) return;
    if (cards[index]?.matched || flippedIndices.includes(index)) return;

    playSoundEffect('click');
    const nextFlipped = [...flippedIndices, index];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setIsLocked(true);
      setMoves((m) => m + 1);
      const [firstIdx, secondIdx] = nextFlipped;
      const first = cards[firstIdx];
      const second = cards[secondIdx];

      if (first.emoji === second.emoji) {
        playSoundEffect('correct');
        recordAnswer(true);
        const updated = cards.map((c, idx) =>
          idx === firstIdx || idx === secondIdx ? { ...c, matched: true } : c
        );
        scoreRef.current += 20;
        setScore(scoreRef.current);
        setCards(updated);
        setFeedback(`Match! You found both ${first.label}s! 🎉`);

        const allMatched = updated.every((c) => c.matched);
        if (allMatched) {
          await playWinMusic();
          const newLevel = levelRef.current + 1; // Infinite leveling!
          levelRef.current = newLevel;
          await updateGameProgress('memoryMatch', {
            level: newLevel,
            score: scoreRef.current,
            stars: 3,
            completed: 1,
          });
          await recordLevelComplete(newLevel);
          setShowReward(true);
          const t = setTimeout(() => {
            setShowReward(false);
            setLevel(newLevel);
            setupBoard(newLevel, getDifficulty());
          }, 2100);
          timersRef.current.push(t);
        } else {
          const t = setTimeout(() => {
            setFlippedIndices([]);
            setIsLocked(false);
          }, 450);
          timersRef.current.push(t);
        }
      } else {
        playSoundEffect('wrong');
        recordAnswer(false);
        setFeedback('Not a match — remember where they are! 🧠');
        const delayMs = difficulty === 'easy' ? 1100 : 800;
        const t = setTimeout(() => {
          setFlippedIndices([]);
          setIsLocked(false);
        }, delayMs);
        timersRef.current.push(t);
      }
    }
  };

  const matchedPairs = cards.filter((c) => c.matched).length / 2;
  const totalPairs = cards.length / 2;

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          Level {level} | Score: {score} | {getDifficultyLabel(difficulty)}
        </Text>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => setShowGuide(true)}
          accessibilityRole="button"
          accessibilityLabel="How to play Memory Match"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.infoBanner}>
          <Text style={styles.themeTitle}>🃏 Theme: {themeName}</Text>
          <Text style={styles.statsLine}>
            Pairs Found: {matchedPairs}/{totalPairs} • Moves: {moves}
          </Text>
          {isPeeking ? (
            <Text style={styles.peekBadge}>👀 Peek time! Remember the cards...</Text>
          ) : feedback ? (
            <Text style={styles.feedbackText}>{feedback}</Text>
          ) : null}
        </View>

        <View style={styles.grid}>
          {cards.map((card, idx) => {
            const isFaceUp = isPeeking || card.matched || flippedIndices.includes(idx);
            return (
              <TouchableOpacity
                key={card.uid}
                style={[
                  styles.card,
                  isFaceUp && styles.cardFlipped,
                  card.matched && styles.cardMatched,
                ]}
                onPress={() => handleCardPress(idx)}
                activeOpacity={0.8}
                disabled={isLocked || isPeeking || card.matched}
                accessibilityRole="button"
                accessibilityLabel={isFaceUp ? card.label : `Hidden card ${idx + 1}`}
              >
                <Text style={styles.cardEmoji}>{isFaceUp ? card.emoji : '❓'}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName={`Level ${level} Cleared!`}
        rewardIcon="🃏"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Memory Match"
        icon="🃏"
        steps={[
          { emoji: '👀', text: 'Watch closely during peek time to remember where pictures hide.' },
          { emoji: '👆', text: 'Tap two cards to flip them over and find matching pairs!' },
          { emoji: '🏆', text: 'Match every pair to unlock the next theme & level forever!' },
        ]}
        tips={[
          'Easy mode gives you 3–4 pairs with a longer peek at the start.',
          'Themes rotate every level: Animals, Space, Ocean & Treats!',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3E5F5' },
  header: {
    backgroundColor: COLORS.purple,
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
  scrollContent: { padding: 16, paddingBottom: 32, maxWidth: 520, width: '100%', alignSelf: 'center' },
  infoBanner: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#CE93D8',
  },
  themeTitle: { fontSize: 19, fontWeight: 'bold', color: COLORS.purpleDark, marginBottom: 4 },
  statsLine: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  peekBadge: {
    marginTop: 8,
    backgroundColor: COLORS.amberLight,
    color: COLORS.orangeDark,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    fontWeight: 'bold',
    fontSize: 13,
  },
  feedbackText: { marginTop: 8, fontSize: 14, fontWeight: '700', color: COLORS.primaryDark, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  card: {
    width: 92,
    height: 102,
    borderRadius: 18,
    backgroundColor: COLORS.purple,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.purpleDark,
  },
  cardFlipped: { backgroundColor: COLORS.surface, borderColor: '#AB47BC' },
  cardMatched: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primaryDark },
  cardEmoji: { fontSize: 42 },
});

export default MemoryMatchGame;
