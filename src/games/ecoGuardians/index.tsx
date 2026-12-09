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
  cleanupAudio,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

interface Mission {
  id: string;
  title: string;
  icon: string;
  description: string;
  actionLabel: string;
  baseTarget: number;
  points: number;
}

const MISSIONS: Mission[] = [
  {
    id: 'ocean',
    title: 'Clean the Ocean',
    icon: '🌊',
    description: 'Collect floating plastic trash from the sea!',
    actionLabel: '🗑️ Pick Up Trash',
    baseTarget: 8,
    points: 30,
  },
  {
    id: 'trees',
    title: 'Plant Trees',
    icon: '🌳',
    description: 'Plant healthy saplings in the forest!',
    actionLabel: '🌱 Plant Tree',
    baseTarget: 5,
    points: 25,
  },
  {
    id: 'animals',
    title: 'Save Animals',
    icon: '🐼',
    description: 'Guide endangered animals safely home!',
    actionLabel: '🏡 Guide Animal',
    baseTarget: 4,
    points: 35,
  },
  {
    id: 'recycle',
    title: 'Recycle Waste',
    icon: '♻️',
    description: 'Sort bottles and paper into recycling bins!',
    actionLabel: '♻️ Sort Item',
    baseTarget: 8,
    points: 20,
  },
];

const EcoGuardiansGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [completedMissions, setCompletedMissions] = useState<string[]>([]);
  const [currentMission, setCurrentMission] = useState<Mission | null>(null);
  const [missionProgress, setMissionProgress] = useState(0);
  const [missionCompleteBanner, setMissionCompleteBanner] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('eco', 'Eco Guardian Hero');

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
    const progress = await getGameProgress('eco');
    if (progress) {
      setLevel(progress.level);
      setScore(progress.score);
    }
  };

  // Single source of truth for mission target (respects difficulty consistently!)
  const getMissionMaxProgress = (mission: Mission | null): number => {
    if (!mission) return 1;
    const diff = getDifficulty();
    if (diff === 'easy') return Math.max(2, Math.min(3, mission.baseTarget - 3));
    if (diff === 'hard') return mission.baseTarget + 2;
    return mission.baseTarget;
  };

  const missionsNeeded = getDifficulty() === 'easy' ? 2 : MISSIONS.length;

  const startMission = (mission: Mission) => {
    setCurrentMission(mission);
    setMissionProgress(0);
    setMissionCompleteBanner(false);
    playSoundEffect('click');
  };

  const doAction = async () => {
    if (!currentMission || missionCompleteBanner) return;

    const maxProgress = getMissionMaxProgress(currentMission);
    const newProgress = Math.min(maxProgress, missionProgress + 1);
    setMissionProgress(newProgress);
    playSoundEffect('click');

    if (newProgress >= maxProgress) {
      setMissionCompleteBanner(true);
      recordAnswer(true);
      playSoundEffect('win');
      const newScore = score + currentMission.points;
      setScore(newScore);

      if (!completedMissions.includes(currentMission.id)) {
        const newCompleted = [...completedMissions, currentMission.id];
        setCompletedMissions(newCompleted);

        if (newCompleted.length >= missionsNeeded) {
          await playWinMusic();
          const newLevel = level + 1;
          await updateGameProgress('eco', {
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
            setCompletedMissions([]);
          }, 2400);
          timersRef.current.push(t1);
        }
      }

      const t2 = setTimeout(() => {
        setCurrentMission(null);
        setMissionCompleteBanner(false);
      }, 1100);
      timersRef.current.push(t2);
    }
  };

  const currentMax = getMissionMaxProgress(currentMission);

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          Level {level} | Score: {score} | Missions: {completedMissions.length}/{missionsNeeded}
        </Text>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => setShowGuide(true)}
          accessibilityRole="button"
          accessibilityLabel="How to play Eco Guardians"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {!currentMission ? (
          <View style={styles.missionsContainer}>
            <Text style={styles.title}>🌍 Eco Guardian Missions</Text>
            <Text style={styles.subtitle}>Complete {missionsNeeded} planet-saving missions to level up!</Text>

            {MISSIONS.map((mission) => {
              const isCompleted = completedMissions.includes(mission.id);
              return (
                <TouchableOpacity
                  key={mission.id}
                  style={[styles.missionCard, isCompleted && styles.completedCard]}
                  onPress={() => !isCompleted && startMission(mission)}
                  disabled={isCompleted}
                  accessibilityRole="button"
                >
                  <Text style={styles.missionIcon}>{mission.icon}</Text>
                  <View style={styles.missionInfo}>
                    <Text style={styles.missionTitle}>{mission.title}</Text>
                    <Text style={styles.missionDescription}>{mission.description}</Text>
                    <Text style={styles.missionPoints}>
                      +{mission.points} pts • {getMissionMaxProgress(mission)} actions
                    </Text>
                  </View>
                  {isCompleted && <Text style={styles.checkmark}>✅</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <View style={styles.missionActive}>
            <Text style={styles.activeMissionIcon}>{currentMission.icon}</Text>
            <Text style={styles.activeMissionTitle}>{currentMission.title}</Text>
            <Text style={styles.activeMissionDesc}>{currentMission.description}</Text>

            {missionCompleteBanner ? (
              <View style={styles.successBanner}>
                <Text style={styles.successText}>🌟 Mission Accomplished! +{currentMission.points} pts!</Text>
              </View>
            ) : null}

            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.min(100, (missionProgress / currentMax) * 100)}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {missionProgress} / {currentMax}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.actionButton, missionCompleteBanner && styles.actionDisabled]}
              onPress={doAction}
              disabled={missionCompleteBanner}
              accessibilityRole="button"
            >
              <Text style={styles.actionButtonText}>{currentMission.actionLabel}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.backButton}
              onPress={() => setCurrentMission(null)}
              accessibilityRole="button"
            >
              <Text style={styles.backButtonText}>← Back to Missions</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Eco Guardian Hero!"
        rewardIcon="🌍"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Eco Guardians"
        icon="🌱"
        steps={[
          { emoji: '🌍', text: 'Choose one of the 4 planet-saving missions.' },
          { emoji: '👆', text: 'Tap the green action button until the progress bar fills to 100%.' },
          { emoji: '🏆', text: 'Finish all 4 missions to level up and earn your Eco Hero trophy!' },
        ]}
        tips={['Every action helps protect oceans, forests, and wildlife!']}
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
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  missionsContainer: { padding: 18, maxWidth: 540, width: '100%', alignSelf: 'center' },
  title: { fontSize: 25, fontWeight: 'bold', color: COLORS.primaryDark, textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 18 },
  missionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.primarySoft,
  },
  completedCard: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  missionIcon: { fontSize: 44, marginRight: 14 },
  missionInfo: { flex: 1 },
  missionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.textPrimary, marginBottom: 3 },
  missionDescription: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 4 },
  missionPoints: { fontSize: 13, fontWeight: 'bold', color: COLORS.primaryDark },
  checkmark: { fontSize: 28 },
  missionActive: { padding: 20, maxWidth: 500, width: '100%', alignSelf: 'center' },
  activeMissionIcon: { fontSize: 88, textAlign: 'center', marginBottom: 14 },
  activeMissionTitle: { fontSize: 26, fontWeight: 'bold', color: COLORS.primaryDark, textAlign: 'center', marginBottom: 8 },
  activeMissionDesc: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 20 },
  successBanner: { backgroundColor: COLORS.primaryLight, padding: 12, borderRadius: 12, marginBottom: 16, borderWidth: 2, borderColor: COLORS.primary },
  successText: { color: COLORS.primaryDark, fontWeight: 'bold', fontSize: 16, textAlign: 'center' },
  progressContainer: { marginBottom: 24 },
  progressBar: { height: 28, backgroundColor: '#CFD8DC', borderRadius: 14, overflow: 'hidden', marginBottom: 8 },
  progressFill: { height: '100%', backgroundColor: COLORS.primary },
  progressText: { fontSize: 17, fontWeight: 'bold', color: COLORS.textPrimary, textAlign: 'center' },
  actionButton: { backgroundColor: COLORS.primaryDark, padding: 22, borderRadius: 16, marginBottom: 12 },
  actionDisabled: { opacity: 0.6 },
  actionButtonText: { color: '#FFFFFF', fontSize: 21, fontWeight: 'bold', textAlign: 'center' },
  backButton: { backgroundColor: COLORS.textSecondary, padding: 14, borderRadius: 14 },
  backButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', textAlign: 'center' },
});

export default EcoGuardiansGame;
