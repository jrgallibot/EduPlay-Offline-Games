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
import { getDifficulty, scaleNeeded } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS as THEME } from '../../theme/colors';

const PARADE_COLORS = [
  { emoji: '🔴', name: 'red', hex: '#C62828', textHex: '#FFFFFF' },
  { emoji: '🔵', name: 'blue', hex: '#1565C0', textHex: '#FFFFFF' },
  { emoji: '🟢', name: 'green', hex: '#2E7D32', textHex: '#FFFFFF' },
  { emoji: '🟡', name: 'yellow', hex: '#FDD835', textHex: '#1A231E' },
  { emoji: '🟣', name: 'purple', hex: '#6A1B9A', textHex: '#FFFFFF' },
  { emoji: '🟠', name: 'orange', hex: '#D84315', textHex: '#FFFFFF' },
];

const getHex = (name: string) => PARADE_COLORS.find((c) => c.name === name)?.hex ?? '#546E7A';

const ANIMALS_BY_COLOR: Record<string, string[]> = {
  red: ['🐞', '🦀', '🐙', '🦜', '🦊'],
  blue: ['🐋', '🐦', '🦋', '🐟', '🐬'],
  green: ['🐸', '🐢', '🐊', '🦎', '🐛'],
  yellow: ['🐥', '🦆', '🐝', '🐤', '🦁'],
  purple: ['🐙', '🦄', '🦋', '🐌', '🦉'],
  orange: ['🐯', '🦊', '🐻', '🐠', '🦁'],
};

const baseNeeded = (level: number) => (level <= 1 ? 3 : level <= 2 ? 4 : 5);
const getNeededPerLevel = (level: number) => scaleNeeded(baseNeeded(level), getDifficulty());

const ColorMatchParadeGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [targetColor, setTargetColor] = useState(PARADE_COLORS[0]);
  const [parade, setParade] = useState<{ emoji: string; color: string }[]>([]);
  const [hits, setHits] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('colorMatch', 'Color Parade Star');

  const neededPerLevel = getNeededPerLevel(level);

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

  const startParade = useCallback((resetHits: boolean = false) => {
    const diff = getDifficulty();
    const color = PARADE_COLORS[Math.floor(Math.random() * PARADE_COLORS.length)];
    setTargetColor(color);
    const animals = ANIMALS_BY_COLOR[color.name] || ANIMALS_BY_COLOR.red;
    const otherColors = PARADE_COLORS.filter((c) => c.name !== color.name);
    const row: { emoji: string; color: string }[] = [];
    const totalBoxes = diff === 'easy' ? 6 : 8;

    for (let i = 0; i < totalBoxes; i++) {
      if (i < 3) {
        row.push({ emoji: animals[i % animals.length], color: color.name });
      } else {
        const other = otherColors[Math.floor(Math.random() * otherColors.length)];
        const otherAnimals = ANIMALS_BY_COLOR[other.name] || ANIMALS_BY_COLOR.blue;
        row.push({ emoji: otherAnimals[i % otherAnimals.length], color: other.name });
      }
    }

    // Properly shuffle parade order!
    setParade(shuffle(row));
    if (resetHits) setHits(0);
    setFeedback(null);
    setIsLocked(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const progress = await getGameProgress('colorMatch');
      if (cancelled) return;
      if (progress) {
        levelRef.current = progress.level;
        scoreRef.current = progress.score;
        setLevel(progress.level);
        setScore(progress.score);
      }
      loadSoundSetting();
      await initializeAudio();
      if (cancelled) return;
      startParade(true);
      startBackgroundMusic();
    })();
    return () => {
      cancelled = true;
      clearTimer();
      stopBackgroundMusic();
    };
  }, [startParade]);

  const onTapAnimal = async (color: string) => {
    if (!targetColor || isLocked) return;

    if (color === targetColor.name) {
      setIsLocked(true);
      playSoundEffect('correct');
      recordAnswer(true);
      setFeedback(`Correct! That's ${targetColor.name}! 🌈`);
      scoreRef.current += 10;
      setScore(scoreRef.current);
      const newHits = hits + 1;
      setHits(newHits);

      if (newHits >= neededPerLevel) {
        await playWinMusic();
        const newLevel = levelRef.current + 1;
        levelRef.current = newLevel;
        await updateGameProgress('colorMatch', {
          level: newLevel,
          score: scoreRef.current,
          stars: Math.min(3, level),
          completed: 1,
        });
        await recordLevelComplete(newLevel);
        setShowReward(true);
        timerRef.current = setTimeout(() => {
          setShowReward(false);
          setLevel(newLevel);
          startParade(true); // Reset hits ONLY on level up!
        }, 2100);
      } else {
        timerRef.current = setTimeout(() => {
          startParade(false); // Preserve hits progress across rounds!
        }, 750);
      }
    } else {
      playSoundEffect('wrong');
      recordAnswer(false);
      setFeedback(`That box is ${color}. Tap a ${targetColor.name} box! 🌈`);
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerText}>
            Level {level} | Score: {score} | Matched: {hits}/{neededPerLevel}
          </Text>
          <TouchableOpacity
            style={styles.helpBtn}
            onPress={() => setShowGuide(true)}
            accessibilityRole="button"
            accessibilityLabel="How to play Color Match Parade"
          >
            <Text style={styles.helpBtnText}>?</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.objectiveBox}>
        <Text style={styles.objectiveTitle}>🌈 Match the Color Box</Text>
        <View style={styles.targetRow}>
          <Text style={styles.targetLabel}>Tap a box that is:</Text>
          <View style={[styles.targetColorBox, { backgroundColor: targetColor.hex }]}>
            <Text style={styles.targetEmoji}>{targetColor.emoji}</Text>
            <Text style={[styles.targetColorName, { color: targetColor.textHex }]}>
              {targetColor.name}
            </Text>
          </View>
        </View>
        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.paradeLabel}>Tap an animal in the matching color box:</Text>
        <View style={styles.parade}>
          {parade.map((item, index) => (
            <TouchableOpacity
              key={`${item.color}-${index}`}
              style={[styles.animalButton, { backgroundColor: getHex(item.color) }]}
              onPress={() => onTapAnimal(item.color)}
              activeOpacity={0.8}
              disabled={isLocked}
              accessibilityRole="button"
              accessibilityLabel={`${item.color} box`}
            >
              <Text style={styles.animalEmoji}>{item.emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Color Master!"
        rewardIcon="🌈"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Color Match Parade"
        icon="🌈"
        steps={[
          { emoji: '🌈', text: 'Check the target color shown in the card at the top.' },
          { emoji: '👆', text: 'Tap any animal sitting inside a box of that exact color.' },
          { emoji: '⭐', text: `Match ${neededPerLevel} colors in a row to level up!` },
        ]}
        tips={['Match the box color — not the animal emoji!']}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.amberLight },
  header: { backgroundColor: THEME.orangeDark, padding: 14 },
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
    backgroundColor: THEME.surface,
    margin: 14,
    padding: 16,
    borderRadius: 18,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: THEME.orange,
  },
  objectiveTitle: { fontSize: 18, fontWeight: 'bold', color: THEME.orangeDark, marginBottom: 8 },
  targetRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  targetLabel: { fontSize: 16, color: THEME.textPrimary, fontWeight: '600' },
  targetColorBox: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    minWidth: 92,
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.2)',
  },
  targetEmoji: { fontSize: 32 },
  targetColorName: { fontSize: 17, fontWeight: 'bold', marginTop: 2, textTransform: 'capitalize' },
  feedbackText: { fontSize: 15, color: THEME.primaryDark, marginTop: 10, textAlign: 'center', fontWeight: '700' },
  scrollContent: { padding: 16, flexGrow: 1 },
  paradeLabel: { fontSize: 15, fontWeight: '700', color: THEME.orangeDark, marginBottom: 14, textAlign: 'center' },
  parade: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, maxWidth: 420, alignSelf: 'center' },
  animalButton: {
    width: 80,
    height: 80,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(0,0,0,0.2)',
  },
  animalEmoji: { fontSize: 40 },
});

export default ColorMatchParadeGame;
