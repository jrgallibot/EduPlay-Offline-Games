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
import * as Speech from 'expo-speech';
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

interface WordItem {
  word: string;
  emoji: string;
  clue: string;
}

const EASY_WORDS: WordItem[] = [
  { word: 'CAT', emoji: '🐱', clue: 'A furry pet that says meow' },
  { word: 'DOG', emoji: '🐶', clue: 'A loyal pet that barks' },
  { word: 'SUN', emoji: '☀️', clue: 'Shines bright in the daytime sky' },
  { word: 'BUG', emoji: '🐞', clue: 'A tiny spotted insect' },
  { word: 'HAT', emoji: '🎩', clue: 'You wear it on your head' },
  { word: 'PIG', emoji: '🐷', clue: 'A pink farm animal' },
  { word: 'BUS', emoji: '🚌', clue: 'A big yellow ride to school' },
  { word: 'FOX', emoji: '🦊', clue: 'A clever orange woodland animal' },
  { word: 'BEE', emoji: '🐝', clue: 'Makes sweet honey' },
  { word: 'CAR', emoji: '🚗', clue: 'Has four wheels on the road' },
  { word: 'CUP', emoji: '🥤', clue: 'You drink water from it' },
  { word: 'BED', emoji: '🛏️', clue: 'You sleep on it at night' },
];

const NORMAL_WORDS: WordItem[] = [
  { word: 'STAR', emoji: '⭐', clue: 'Twinkles high in the night sky' },
  { word: 'FROG', emoji: '🐸', clue: 'A green jumper on lily pads' },
  { word: 'FISH', emoji: '🐟', clue: 'Swims underwater with fins' },
  { word: 'TREE', emoji: '🌳', clue: 'Tall plant with green leaves' },
  { word: 'CAKE', emoji: '🎂', clue: 'Sweet treat for birthdays' },
  { word: 'MOON', emoji: '🌙', clue: 'Glows silver at night' },
  { word: 'BOAT', emoji: '⛵', clue: 'Floats and sails on water' },
  { word: 'BIRD', emoji: '🐦', clue: 'Flies with feathers and wings' },
  { word: 'APPLE', emoji: '🍎', clue: 'Crunchy red orchard fruit' },
  { word: 'TIGER', emoji: '🐯', clue: 'Big striped wild cat' },
];

const HARD_WORDS: WordItem[] = [
  { word: 'PLANET', emoji: '🪐', clue: 'Orbits around a star in space' },
  { word: 'ROCKET', emoji: '🚀', clue: 'Blasts astronauts into space' },
  { word: 'DRAGON', emoji: '🐉', clue: 'Mythical flying creature' },
  { word: 'FLOWER', emoji: '🌸', clue: 'Colorful bloom in a garden' },
  { word: 'TURTLE', emoji: '🐢', clue: 'Carries its shell on its back' },
  { word: 'RAINBOW', emoji: '🌈', clue: 'Colorful arc after the rain' },
  { word: 'DOLPHIN', emoji: '🐬', clue: 'Smart playful ocean swimmer' },
  { word: 'PENGUIN', emoji: '🐧', clue: 'Tuxedo bird that loves ice' },
];

interface TileLetter {
  id: number;
  letter: string;
  used: boolean;
}

const SpellingBeeGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>(() => getDifficulty());
  const [currentWord, setCurrentWord] = useState<WordItem>(EASY_WORDS[0]);
  const [tiles, setTiles] = useState<TileLetter[]>([]);
  const [spelled, setSpelled] = useState<TileLetter[]>([]);
  const [wordsSolved, setWordsSolved] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);

  const levelRef = useRef(1);
  const scoreRef = useRef(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('spellingBee', 'Spelling Bee Champion');

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const wordsNeeded = difficulty === 'easy' ? 2 : difficulty === 'hard' ? 4 : 3;

  const speakWord = (w: WordItem) => {
    try {
      Speech.stop();
      Speech.speak(`Spell the word ${w.word.toLowerCase()}`, { rate: 0.8, language: 'en' });
    } catch {}
  };

  const loadNewWord = useCallback((diff: Difficulty, lvl: number) => {
    clearTimers();
    const pool =
      diff === 'easy'
        ? EASY_WORDS
        : diff === 'hard'
        ? [...NORMAL_WORDS, ...HARD_WORDS]
        : lvl <= 2
        ? [...EASY_WORDS, ...NORMAL_WORDS]
        : NORMAL_WORDS;

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const rawLetters: TileLetter[] = shuffle(
      chosen.word.split('').map((letter, idx) => ({ id: idx, letter, used: false }))
    );

    setCurrentWord(chosen);
    setFeedback(null);
    setIsLocked(false);

    // On Easy mode, pre-fill the first letter automatically so young learners get a head start!
    if (diff === 'easy') {
      const firstTileIdx = rawLetters.findIndex((t) => t.letter === chosen.word[0]);
      if (firstTileIdx >= 0) {
        const prefilled = rawLetters[firstTileIdx];
        rawLetters[firstTileIdx] = { ...prefilled, used: true };
        setTiles(rawLetters);
        setSpelled([{ ...prefilled, used: true }]);
      } else {
        setTiles(rawLetters);
        setSpelled([]);
      }
    } else {
      setTiles(rawLetters);
      setSpelled([]);
    }

    const t = setTimeout(() => speakWord(chosen), 500);
    timersRef.current.push(t);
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
      const progress = await getGameProgress('spellingBee');
      if (cancelled) return;
      const startLevel = progress?.level ?? 1;
      const startScore = progress?.score ?? 0;
      levelRef.current = startLevel;
      scoreRef.current = startScore;
      setLevel(startLevel);
      setScore(startScore);
      loadNewWord(diff, startLevel);
    })();
    startBackgroundMusic();
    return () => {
      cancelled = true;
      clearTimers();
      stopBackgroundMusic();
    };
  }, [loadNewWord]);

  const handleTapTile = async (tile: TileLetter) => {
    if (isLocked || tile.used) return;
    playSoundEffect('click');

    const nextTiles = tiles.map((t) => (t.id === tile.id ? { ...t, used: true } : t));
    const nextSpelled = [...spelled, tile];
    setTiles(nextTiles);
    setSpelled(nextSpelled);
    setFeedback(null);

    if (nextSpelled.length === currentWord.word.length) {
      const attempt = nextSpelled.map((s) => s.letter).join('');
      if (attempt === currentWord.word) {
        setIsLocked(true);
        playSoundEffect('correct');
        recordAnswer(true);
        scoreRef.current += 25;
        setScore(scoreRef.current);
        const nextCount = wordsSolved + 1;
        setWordsSolved(nextCount);
        setFeedback({ text: `Awesome! You spelled ${currentWord.word}! 🐝`, ok: true });

        if (nextCount >= wordsNeeded) {
          await playWinMusic();
          const newLevel = levelRef.current + 1; // Infinite leveling!
          levelRef.current = newLevel;
          await updateGameProgress('spellingBee', {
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
            setWordsSolved(0);
            loadNewWord(getDifficulty(), newLevel);
          }, 2100);
          timersRef.current.push(t);
        } else {
          const t = setTimeout(() => loadNewWord(getDifficulty(), levelRef.current), 1000);
          timersRef.current.push(t);
        }
      } else {
        playSoundEffect('wrong');
        recordAnswer(false);
        setFeedback({ text: `Almost! "${attempt}" isn't quite right. Try rearranging!`, ok: false });
      }
    }
  };

  const handleUndo = () => {
    if (isLocked || spelled.length === 0) return;
    const last = spelled[spelled.length - 1];
    setSpelled(spelled.slice(0, -1));
    setTiles(tiles.map((t) => (t.id === last.id ? { ...t, used: false } : t)));
    setFeedback(null);
  };

  const handleHintLetter = () => {
    if (isLocked) return;
    const nextIdx = spelled.length;
    if (nextIdx >= currentWord.word.length) return;
    const neededChar = currentWord.word[nextIdx];
    const match = tiles.find((t) => !t.used && t.letter === neededChar);
    if (match) {
      handleTapTile(match);
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          Level {level} | Score: {score} | {wordsSolved}/{wordsNeeded} | {getDifficultyLabel(difficulty)}
        </Text>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => setShowGuide(true)}
          accessibilityRole="button"
          accessibilityLabel="How to play Spelling Bee"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.wordCard}>
          <Text style={styles.wordEmoji}>{currentWord.emoji}</Text>
          <Text style={styles.clueText}>Clue: {currentWord.clue}</Text>
          <TouchableOpacity
            style={styles.hearBtn}
            onPress={() => speakWord(currentWord)}
            accessibilityRole="button"
          >
            <Text style={styles.hearBtnText}>🔊 Hear Word</Text>
          </TouchableOpacity>
        </View>

        {/* Answer Slots */}
        <View style={styles.slotsRow}>
          {currentWord.word.split('').map((_, idx) => (
            <View key={idx} style={[styles.slot, spelled[idx] && styles.slotFilled]}>
              <Text style={styles.slotLetter}>{spelled[idx]?.letter || ''}</Text>
            </View>
          ))}
        </View>

        {feedback ? (
          <View style={[styles.feedbackBox, feedback.ok ? styles.fbOk : styles.fbBad]}>
            <Text style={styles.feedbackText}>{feedback.text}</Text>
          </View>
        ) : null}

        {/* Scrambled Letter Tiles */}
        <View style={styles.tilesRow}>
          {tiles.map((tile) => (
            <TouchableOpacity
              key={tile.id}
              style={[styles.tile, tile.used && styles.tileUsed]}
              onPress={() => handleTapTile(tile)}
              disabled={tile.used || isLocked}
              accessibilityRole="button"
              accessibilityLabel={`Letter ${tile.letter}`}
            >
              <Text style={[styles.tileText, tile.used && styles.tileTextUsed]}>
                {tile.letter}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.controlsRow}>
          <TouchableOpacity style={styles.undoBtn} onPress={handleUndo} accessibilityRole="button">
            <Text style={styles.controlText}>↩ Undo</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.hintBtn} onPress={handleHintLetter} accessibilityRole="button">
            <Text style={styles.controlText}>💡 Next Letter</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Spelling Bee Star!"
        rewardIcon="🐝"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Spelling Bee"
        icon="🐝"
        steps={[
          { emoji: '👀', text: 'Look at the picture, read the clue, or tap Hear Word.' },
          { emoji: '🔤', text: 'Tap the scrambled letters in order to spell the word.' },
          { emoji: '💡', text: 'Stuck? Tap Next Letter for a friendly hint!' },
        ]}
        tips={[
          'Easy mode uses short 3-letter words and fills in the first letter for you!',
          'Keep spelling words to climb through infinite levels.',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.amberLight },
  header: {
    backgroundColor: COLORS.orangeDark,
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
  scrollContent: { padding: 18, paddingBottom: 32, maxWidth: 500, width: '100%', alignSelf: 'center', alignItems: 'center' },
  wordCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFCC80',
    marginBottom: 18,
  },
  wordEmoji: { fontSize: 78, marginBottom: 8 },
  clueText: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 12, fontWeight: '600' },
  hearBtn: { backgroundColor: COLORS.blue, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  hearBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 14 },
  slotsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: 18 },
  slot: {
    width: 50,
    height: 58,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 3,
    borderColor: COLORS.orange,
    justifyContent: 'center',
    alignItems: 'center',
  },
  slotFilled: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primaryDark },
  slotLetter: { fontSize: 28, fontWeight: 'bold', color: COLORS.primaryDark },
  feedbackBox: { width: '100%', padding: 12, borderRadius: 12, marginBottom: 14 },
  fbOk: { backgroundColor: COLORS.primaryLight },
  fbBad: { backgroundColor: COLORS.dangerBg },
  feedbackText: { fontSize: 14, fontWeight: 'bold', color: COLORS.textPrimary, textAlign: 'center' },
  tilesRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginBottom: 20 },
  tile: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: COLORS.primaryDark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileUsed: { backgroundColor: COLORS.disabledBg },
  tileText: { color: '#FFFFFF', fontSize: 26, fontWeight: 'bold' },
  tileTextUsed: { color: COLORS.disabledText },
  controlsRow: { flexDirection: 'row', gap: 12, width: '100%' },
  undoBtn: { flex: 1, backgroundColor: COLORS.textSecondary, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  hintBtn: { flex: 1, backgroundColor: COLORS.blueDark, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  controlText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
});

export default SpellingBeeGame;
