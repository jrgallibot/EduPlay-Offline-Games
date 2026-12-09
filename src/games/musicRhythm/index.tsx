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
import {
  playSoundEffect,
  playGameNote,
  startBackgroundMusic,
  stopBackgroundMusic,
  playWinMusic,
  playLoseMusic,
  cleanupAudio,
  initializeAudio,
  loadSoundSetting,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, scaleLevel } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

interface Tile {
  id: number;
  note: string;
  pitch: string;
}

const NOTES_CONFIG = [
  { icon: '🎵', pitch: 'C' },
  { icon: '🎶', pitch: 'E' },
  { icon: '🎼', pitch: 'G' },
  { icon: '🎹', pitch: 'A' },
];

const MusicRhythmGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTileIndex, setCurrentTileIndex] = useState(-1);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [roundResult, setRoundResult] = useState<string | null>(null);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);

  const tilesRef = useRef<Tile[]>([]);
  const scoreRef = useRef(0);
  const hitsRef = useRef(0);
  const levelRef = useRef(1);
  const tappedIndicesRef = useRef<Set<number>>(new Set());
  const stepTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('music', 'Rhythm Maestro');

  const clearStepTimer = () => {
    if (stepTimeoutRef.current) {
      clearTimeout(stepTimeoutRef.current);
      stepTimeoutRef.current = null;
    }
  };

  useFocusEffect(
    useCallback(() => {
      return () => {
        clearStepTimer();
        cleanupAudio();
      };
    }, [])
  );

  const generateSequence = useCallback((lvl: number) => {
    clearStepTimer();
    const diff = getDifficulty();
    const effLevel = Math.min(8, scaleLevel(lvl, diff));
    const sequenceLength =
      diff === 'easy' ? Math.min(5, 3 + Math.floor(lvl / 2)) : Math.min(14, 5 + effLevel * 2);
    const newTiles: Tile[] = [];

    for (let i = 0; i < sequenceLength; i++) {
      const cfg = NOTES_CONFIG[Math.floor(Math.random() * NOTES_CONFIG.length)];
      newTiles.push({ id: i, note: cfg.icon, pitch: cfg.pitch });
    }

    tilesRef.current = newTiles;
    tappedIndicesRef.current = new Set();
    setTiles(newTiles);
    setCurrentTileIndex(-1);
    setHits(0);
    setMisses(0);
    hitsRef.current = 0;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    (async () => {
      const progress = await getGameProgress('music');
      if (!mountedRef.current) return;
      const startLevel = progress?.level ?? 1;
      const startScore = progress?.score ?? 0;
      levelRef.current = startLevel;
      scoreRef.current = startScore;
      setLevel(startLevel);
      setScore(startScore);
      generateSequence(startLevel);
      loadSoundSetting();
      await initializeAudio();
      if (mountedRef.current) startBackgroundMusic();
    })();
    return () => {
      mountedRef.current = false;
      clearStepTimer();
      stopBackgroundMusic();
    };
  }, [generateSequence]);

  const checkResults = async () => {
    if (!mountedRef.current) return;
    const totalTiles = tilesRef.current.length;
    const finalHits = hitsRef.current;
    const finalScore = scoreRef.current;
    const accuracy = totalTiles > 0 ? Math.round((finalHits / totalTiles) * 100) : 0;

    const passThreshold = getDifficulty() === 'easy' ? 50 : 70;
    if (accuracy >= passThreshold) {
      await playWinMusic();
      const newLevel = levelRef.current + 1;
      levelRef.current = newLevel;
      await updateGameProgress('music', {
        level: newLevel,
        score: finalScore,
        stars: accuracy >= 90 ? 3 : accuracy >= 80 ? 2 : 1,
        completed: 1,
      });
      await recordLevelComplete(newLevel);

      setScore(finalScore);
      setRoundResult(`Awesome! ${finalHits}/${totalTiles} (${accuracy}%) — Level Up! 🎶`);
      setShowReward(true);
      stepTimeoutRef.current = setTimeout(() => {
        if (!mountedRef.current) return;
        setShowReward(false);
        setLevel(newLevel);
        generateSequence(newLevel);
      }, 2200);
    } else {
      await playLoseMusic();
      setRoundResult(
        `You hit ${finalHits}/${totalTiles} (${accuracy}%). Aim for ${passThreshold}% or higher — tap Start to try again!`
      );
      generateSequence(levelRef.current);
    }
  };

  const startGame = async () => {
    setRoundResult(null);
    await stopBackgroundMusic();
    setIsPlaying(true);
    tappedIndicesRef.current = new Set();
    hitsRef.current = 0;
    setHits(0);
    setMisses(0);

    const sequence = tilesRef.current;
    const diff = getDifficulty();
    const effLevel = Math.min(8, scaleLevel(levelRef.current, diff));
    const speed =
      diff === 'easy'
        ? 1200
        : Math.max(
            550,
            diff === 'hard' ? 920 - effLevel * 50 : 1000 - effLevel * 40
          );

    let index = 0;
    const playStep = () => {
      if (!mountedRef.current) return;
      if (index >= sequence.length) {
        setIsPlaying(false);
        setCurrentTileIndex(-1);
        checkResults();
        return;
      }
      setCurrentTileIndex(index);
      playGameNote(sequence[index].pitch, 5, 180);
      index++;
      stepTimeoutRef.current = setTimeout(playStep, speed);
    };

    stepTimeoutRef.current = setTimeout(playStep, 450);
  };

  const tapTile = (tileId: number) => {
    if (!isPlaying) return;

    // Prevent double-scoring by tapping the same lit tile multiple times
    if (tileId === currentTileIndex && !tappedIndicesRef.current.has(tileId)) {
      tappedIndicesRef.current.add(tileId);
      playSoundEffect('correct');
      recordAnswer(true);
      hitsRef.current += 1;
      scoreRef.current += 10;
      setHits((h) => h + 1);
      setScore(scoreRef.current);
    } else if (tileId !== currentTileIndex) {
      playSoundEffect('wrong');
      recordAnswer(false);
      setMisses((m) => m + 1);
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          Level {level} | Score: {score} | Hits: {hits} | Misses: {misses}
        </Text>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => setShowGuide(true)}
          accessibilityRole="button"
          accessibilityLabel="How to play Music Rhythm"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.objectiveBox}>
          <Text style={styles.objectiveTitle}>🎯 Listen & Tap on the Beat</Text>
          <Text style={styles.objectiveText}>
            Tap each tile once while it glows purple! Hit at least 70% to pass the level.
          </Text>
        </View>

        {roundResult ? (
          <View style={styles.resultBanner}>
            <Text style={styles.resultBannerText}>{roundResult}</Text>
          </View>
        ) : null}

        <View style={styles.gameContainer}>
          {!isPlaying ? (
            <View style={styles.startContainer}>
              <Text style={styles.title}>🎵 Music Rhythm Tiles</Text>
              <Text style={styles.instruction}>
                {tiles.length} musical tiles ready. Turn up your sound and tap Start!
              </Text>
              <TouchableOpacity
                style={styles.startButton}
                onPress={startGame}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.startButtonText}>▶️ Start Rhythm</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.tilesContainer}>
              {tiles.map((tile, index) => {
                const isActive = index === currentTileIndex;
                const isHit = tappedIndicesRef.current.has(tile.id);
                return (
                  <TouchableOpacity
                    key={tile.id}
                    style={[
                      styles.tile,
                      isActive && styles.activeTile,
                      isHit && styles.hitTile,
                    ]}
                    onPress={() => tapTile(tile.id)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`Music tile ${index + 1}`}
                  >
                    <Text style={styles.tileNote}>{tile.note}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Rhythm Master!"
        rewardIcon="🎹"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Music Rhythm"
        icon="🎵"
        steps={[
          { emoji: '▶️', text: 'Tap Start Rhythm — tiles light up one by one with musical notes.' },
          { emoji: '👆', text: 'Tap the glowing purple tile once while it is lit.' },
          { emoji: '✅', text: 'Hit 70% or more of the tiles to level up!' },
        ]}
        tips={[
          'Watch the next tile in line so you can stay on beat.',
          'Each tile plays a musical note (C, E, G, or A).',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1A1A2E' },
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
  objectiveBox: {
    backgroundColor: COLORS.purpleDark,
    marginHorizontal: 16,
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#8E24AA',
  },
  objectiveTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 4 },
  objectiveText: { fontSize: 14, color: '#F3E5F5', lineHeight: 20 },
  resultBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: '#2E234E',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#CE93D8',
  },
  resultBannerText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 28, flexGrow: 1 },
  gameContainer: { flex: 1, padding: 18, justifyContent: 'center', minHeight: 280 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#FFFFFF', textAlign: 'center', marginBottom: 14 },
  startContainer: { alignItems: 'center' },
  instruction: { fontSize: 16, color: '#E1BEE7', textAlign: 'center', marginBottom: 24, lineHeight: 23 },
  startButton: {
    backgroundColor: COLORS.purple,
    paddingHorizontal: 42,
    paddingVertical: 18,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#CE93D8',
  },
  startButtonText: { color: '#FFFFFF', fontSize: 21, fontWeight: 'bold' },
  tilesContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  tile: {
    width: 88,
    height: 88,
    backgroundColor: '#16213E',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#3949AB',
  },
  activeTile: {
    backgroundColor: '#8E24AA',
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.08 }],
  },
  hitTile: {
    borderColor: '#81C784',
    backgroundColor: '#1B5E20',
  },
  tileNote: { fontSize: 36 },
});

export default MusicRhythmGame;
