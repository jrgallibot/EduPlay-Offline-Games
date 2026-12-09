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
import { random } from '../../utils/math';
import {
  playSoundEffect,
  startBackgroundMusic,
  stopBackgroundMusic,
  playWinMusic,
  cleanupAudio,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, scaleLevel } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

const SHAPE_EMOJIS = ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠', '⭐', '💎', '🔷', '🔶'];

const ArtDetectiveGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [shapes, setShapes] = useState<string[]>([]);
  const [targetShape, setTargetShape] = useState('');
  const [foundCount, setFoundCount] = useState(0);
  const [totalToFind, setTotalToFind] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('art', 'Art Detective');

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        cleanupAudio();
      };
    }, [])
  );

  const generateLevel = useCallback((lvl: number) => {
    const diff = getDifficulty();
    const effLevel = Math.min(8, scaleLevel(lvl, diff));
    const newShapes: string[] = [];
    const target = SHAPE_EMOJIS[random(0, SHAPE_EMOJIS.length - 1)];
    const targetCount = diff === 'easy' ? Math.min(4, 2 + Math.floor(lvl / 3)) : 3 + effLevel;

    for (let i = 0; i < targetCount; i++) {
      newShapes.push(target);
    }

    const gridSize = diff === 'easy' ? 12 : Math.min(35, 15 + effLevel * 4);
    for (let i = targetCount; i < gridSize; i++) {
      let randomShape;
      do {
        randomShape = SHAPE_EMOJIS[random(0, SHAPE_EMOJIS.length - 1)];
      } while (randomShape === target);
      newShapes.push(randomShape);
    }

    for (let i = newShapes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newShapes[i], newShapes[j]] = [newShapes[j], newShapes[i]];
    }

    setShapes(newShapes);
    setTargetShape(target);
    setFoundCount(0);
    setTotalToFind(targetCount);
    setFeedback(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const progress = await getGameProgress('art');
      if (cancelled) return;
      const startLevel = progress?.level ?? 1;
      const startScore = progress?.score ?? 0;
      levelRef.current = startLevel;
      scoreRef.current = startScore;
      setLevel(startLevel);
      setScore(startScore);
      generateLevel(startLevel);
    })();
    startBackgroundMusic();
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      stopBackgroundMusic();
    };
  }, [generateLevel]);

  const handleShapePress = async (shape: string, index: number) => {
    if (shape === '✓') return;
    if (shape !== targetShape) {
      playSoundEffect('wrong');
      recordAnswer(false);
      setFeedback(`Oops! Look for ${targetShape} shapes.`);
      return;
    }

    playSoundEffect('correct');
    recordAnswer(true);
    setFeedback(null);

    const newShapes = [...shapes];
    newShapes[index] = '✓';
    const remaining = newShapes.filter((s) => s === targetShape).length;

    setShapes(newShapes);
    setFoundCount((prev) => prev + 1);
    scoreRef.current += 10;
    setScore(scoreRef.current);

    if (remaining === 0) {
      await playWinMusic();
      const newLevel = levelRef.current + 1;
      levelRef.current = newLevel;
      const newScore = scoreRef.current;
      await updateGameProgress('art', {
        level: newLevel,
        score: newScore,
        stars: Math.min(3, newLevel - 1),
        completed: 1,
      });
      await recordLevelComplete(newLevel);
      setShowReward(true);
      timerRef.current = setTimeout(() => {
        setShowReward(false);
        setLevel(newLevel);
        generateLevel(newLevel);
      }, 2000);
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          Level {level} | Score: {score}
        </Text>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => setShowGuide(true)}
          accessibilityRole="button"
          accessibilityLabel="How to play Art Detective"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.instructionBox}>
          <Text style={styles.instructionText}>Find and tap every:</Text>
          <Text style={styles.targetShape}>{targetShape}</Text>
          <Text style={styles.progressText}>
            Found: {foundCount} / {totalToFind}
          </Text>
          {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}
        </View>

        <View style={styles.grid}>
          {shapes.map((shape, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.shapeButton, shape === '✓' && styles.foundButton]}
              onPress={() => handleShapePress(shape, index)}
              accessibilityRole="button"
              accessibilityLabel={shape === '✓' ? 'Found shape' : `Shape ${shape}`}
            >
              <Text style={styles.shape}>{shape}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Art Detective Master!"
        rewardIcon="🎨"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Art Detective"
        icon="🎨"
        steps={[
          { emoji: '🎯', text: 'Look at the big shape at the top.' },
          { emoji: '👆', text: 'Tap every tile in the grid that matches it!' },
          { emoji: '✅', text: 'Find them all to unlock the next level.' },
        ]}
        tips={[
          'Scan row by row so you don’t miss any!',
          'Higher levels add more shapes to spot.',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF3E0' },
  header: {
    backgroundColor: COLORS.orangeDark,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold', flex: 1, textAlign: 'center' },
  helpBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
  scrollContent: { paddingBottom: 28 },
  instructionBox: {
    backgroundColor: COLORS.surface,
    padding: 18,
    margin: 15,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFCC80',
  },
  instructionText: { fontSize: 17, fontWeight: '600', color: COLORS.textPrimary },
  targetShape: { fontSize: 56, marginVertical: 8 },
  progressText: { fontSize: 16, fontWeight: 'bold', color: COLORS.primaryDark },
  feedbackText: { marginTop: 8, fontSize: 14, fontWeight: '700', color: COLORS.danger },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingHorizontal: 10,
    maxWidth: 500,
    alignSelf: 'center',
  },
  shapeButton: {
    width: '18.5%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    margin: '0.75%',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FFE0B2',
  },
  foundButton: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  shape: { fontSize: 28 },
});

export default ArtDetectiveGame;
