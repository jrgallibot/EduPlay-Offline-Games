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
import { speak } from '../../utils/voice';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

interface Building {
  type: string;
  position: number;
  stable: boolean;
}

const ALL_BUILDINGS = ['🏠', '🏢', '🏪', '🏫', '🏥', '🏛️'];
const GRID_SIZE = 5;

const LogicTownGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const buildingCount = getDifficulty() === 'easy' ? 3 : getDifficulty() === 'hard' ? 6 : 5;
  const [availableBuildings, setAvailableBuildings] = useState<string[]>(
    ALL_BUILDINGS.slice(0, buildingCount)
  );
  const [selectedBuilding, setSelectedBuilding] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('logic', 'Master Town Architect');

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        cleanupAudio();
      };
    }, [])
  );

  useEffect(() => {
    loadProgress();
    startBackgroundMusic();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      stopBackgroundMusic();
    };
  }, []);

  const loadProgress = async () => {
    const progress = await getGameProgress('logic');
    if (progress) {
      setLevel(progress.level);
      setScore(progress.score);
    }
  };

  const resetTown = () => {
    setBuildings([]);
    const n = getDifficulty() === 'easy' ? 3 : getDifficulty() === 'hard' ? 6 : 5;
    setAvailableBuildings(ALL_BUILDINGS.slice(0, n));
    setSelectedBuilding(null);
    setFeedback(null);
  };

  const selectBuilding = (building: string) => {
    setSelectedBuilding(building);
    setFeedback(null);
    playSoundEffect('click');
  };

  const placeBuilding = async (position: number) => {
    if (!selectedBuilding) {
      setFeedback({ text: 'Step 1: Tap a building above first!', ok: false });
      return;
    }

    if (buildings.some((b) => b.position === position)) {
      setFeedback({ text: 'That spot already has a building!', ok: false });
      return;
    }

    const isGroundLevel = position >= GRID_SIZE * (GRID_SIZE - 1);
    const hasSupport =
      isGroundLevel ||
      buildings.some((b) => b.position === position + GRID_SIZE && b.stable);

    if (!hasSupport) {
      recordAnswer(false);
      await playLoseMusic();
      await playSoundEffect('wrong');
      setFeedback({
        text: 'Unstable! Buildings need ground or another building directly underneath.',
        ok: false,
      });
      return;
    }

    recordAnswer(true);
    await playSoundEffect('correct');
    const newBuilding: Building = { type: selectedBuilding, position, stable: true };
    const newBuildings = [...buildings, newBuilding];
    const updatedScore = score + 10;

    setBuildings(newBuildings);
    setScore(updatedScore);
    setFeedback({ text: 'Solid placement! 🏗️', ok: true });

    const newAvailable = [...availableBuildings];
    const idx = newAvailable.indexOf(selectedBuilding);
    if (idx > -1) newAvailable.splice(idx, 1);
    setAvailableBuildings(newAvailable);
    setSelectedBuilding(null);

    if (newAvailable.length === 0) {
      await playWinMusic();
      await playSoundEffect('win');
      speak('Level complete! You are a master architect!');
      const finalScore = updatedScore + 50;
      const newLevel = level + 1;
      setScore(finalScore);

      await updateGameProgress('logic', {
        level: newLevel,
        score: finalScore,
        stars: Math.min(3, level),
        completed: 1,
      });
      await recordLevelComplete(newLevel);

      setShowReward(true);
      timerRef.current = setTimeout(() => {
        setShowReward(false);
        setLevel(newLevel);
        resetTown();
      }, 2200);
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
          accessibilityLabel="How to play Logic Town"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.gameContainer}>
          <Text style={styles.stepLabel}>Step 1 — Pick a building:</Text>
          <View style={styles.buildingsPanel}>
            <View style={styles.buildingsContainer}>
              {availableBuildings.length === 0 ? (
                <Text style={styles.doneText}>All buildings placed! 🎉</Text>
              ) : (
                availableBuildings.map((building, index) => (
                  <TouchableOpacity
                    key={`${building}-${index}`}
                    style={[
                      styles.buildingButton,
                      selectedBuilding === building && styles.selectedBuildingButton,
                    ]}
                    onPress={() => selectBuilding(building)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedBuilding === building }}
                  >
                    <Text style={styles.buildingButtonIcon}>{building}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
            {selectedBuilding ? (
              <Text style={styles.selectedHint}>
                Selected {selectedBuilding} — now tap a green spot below!
              </Text>
            ) : null}
          </View>

          {feedback ? (
            <View style={[styles.feedbackBox, feedback.ok ? styles.feedbackOk : styles.feedbackBad]}>
              <Text style={styles.feedbackText}>{feedback.text}</Text>
            </View>
          ) : null}

          <Text style={styles.stepLabel}>Step 2 — Place on ground or supported spots:</Text>
          <View style={styles.legend}>
            <Text style={styles.legendText}>🟤 Ground</Text>
            <Text style={styles.legendText}>🟢 Supported</Text>
            <Text style={styles.legendText}>🔴 Needs support</Text>
          </View>

          {/* True 5x5 row-based grid so support below is always aligned! */}
          <View style={styles.grid}>
            {Array.from({ length: GRID_SIZE }).map((_, rowIdx) => (
              <View key={rowIdx} style={styles.gridRow}>
                {Array.from({ length: GRID_SIZE }).map((__, colIdx) => {
                  const index = rowIdx * GRID_SIZE + colIdx;
                  const building = buildings.find((b) => b.position === index);
                  const isGroundLevel = rowIdx === GRID_SIZE - 1;
                  const canPlace =
                    Boolean(selectedBuilding) &&
                    !building &&
                    (isGroundLevel ||
                      buildings.some((b) => b.position === index + GRID_SIZE && b.stable));

                  return (
                    <TouchableOpacity
                      key={colIdx}
                      style={[
                        styles.gridCell,
                        isGroundLevel && styles.groundCell,
                        canPlace && styles.availableCell,
                        Boolean(selectedBuilding) &&
                          !building &&
                          !canPlace &&
                          !isGroundLevel &&
                          styles.unavailableCell,
                      ]}
                      onPress={() => placeBuilding(index)}
                      accessibilityRole="button"
                      accessibilityLabel={`Row ${rowIdx + 1} Column ${colIdx + 1}`}
                    >
                      {building ? (
                        <Text style={styles.buildingIcon}>{building.type}</Text>
                      ) : isGroundLevel ? (
                        <Text style={styles.groundLabel}>🌍</Text>
                      ) : (
                        <Text style={styles.emptyLabel}>·</Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={styles.resetButton}
            onPress={resetTown}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={styles.resetButtonText}>🔄 Reset Town</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Master Architect!"
        rewardIcon="🏗️"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Logic Town"
        icon="🏙️"
        steps={[
          { emoji: '1️⃣', text: 'Tap a building at the top to select it.' },
          { emoji: '2️⃣', text: 'Start on the brown ground row at the bottom.' },
          { emoji: '🟢', text: 'Stack upward — every upper building needs support directly below it!' },
        ]}
        tips={[
          'Green squares show valid supported spots.',
          'Place all buildings to complete the level!',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#E8EAF6' },
  header: {
    backgroundColor: '#283593',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', flex: 1, textAlign: 'center' },
  helpBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 28 },
  gameContainer: { padding: 16, maxWidth: 480, width: '100%', alignSelf: 'center' },
  stepLabel: { fontSize: 15, fontWeight: 'bold', color: '#1A237E', marginBottom: 8 },
  buildingsPanel: {
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: 14,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#9FA8DA',
  },
  buildingsContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  doneText: { fontSize: 15, fontWeight: '700', color: COLORS.primaryDark },
  selectedHint: { fontSize: 14, color: COLORS.primaryDark, textAlign: 'center', marginTop: 10, fontWeight: '700' },
  feedbackBox: { padding: 10, borderRadius: 10, marginBottom: 12 },
  feedbackOk: { backgroundColor: COLORS.primaryLight },
  feedbackBad: { backgroundColor: COLORS.dangerBg },
  feedbackText: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginBottom: 10 },
  legendText: { fontSize: 13, color: '#283593', fontWeight: '700' },
  grid: {
    backgroundColor: '#C5CAE9',
    padding: 8,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#283593',
    marginBottom: 16,
    gap: 6,
  },
  gridRow: { flexDirection: 'row', gap: 6 },
  gridCell: {
    flex: 1,
    aspectRatio: 1,
    borderWidth: 2,
    borderColor: '#7986CB',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E8EAF6',
    borderRadius: 8,
  },
  groundCell: { backgroundColor: '#6D4C41', borderColor: '#4E342E' },
  availableCell: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryDark, borderWidth: 3 },
  unavailableCell: { backgroundColor: '#FFCDD2', borderColor: COLORS.danger, opacity: 0.7 },
  groundLabel: { fontSize: 20 },
  emptyLabel: { fontSize: 18, color: '#5C6BC0' },
  buildingIcon: { fontSize: 26 },
  buildingButton: {
    width: 54,
    height: 54,
    backgroundColor: '#E8EAF6',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#5C6BC0',
  },
  selectedBuildingButton: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  buildingButtonIcon: { fontSize: 30 },
  resetButton: { backgroundColor: COLORS.orangeDark, padding: 15, borderRadius: 12 },
  resetButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold', textAlign: 'center' },
});

export default LogicTownGame;
