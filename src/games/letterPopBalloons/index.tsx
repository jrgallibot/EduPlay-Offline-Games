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
  initializeAudio,
  loadSoundSetting,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, scaleNeeded, scaleChoices } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const baseNeeded = (level: number) => (level <= 1 ? 2 : level <= 2 ? 3 : 4);
const getNeededPerLevel = (level: number) => scaleNeeded(baseNeeded(level), getDifficulty());

type Round = { targetLetter: string; balloons: string[] };

const LetterPopBalloonsGame: React.FC = () => {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('letterPop', 'Alphabet Popper');

  const neededPerLevel = getNeededPerLevel(level);
  const targetLetter = round?.targetLetter ?? '';
  const balloons = round?.balloons ?? [];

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

  const speakLetter = (letter: string) => {
    if (!letter) return;
    try {
      Speech.stop();
      Speech.speak(`Pop the letter ${letter}`, { rate: 0.85, language: 'en' });
    } catch {}
  };

  const newRound = useCallback(() => {
    clearTimers();
    const target = LETTERS[Math.floor(Math.random() * LETTERS.length)];
    const others = shuffle(LETTERS.filter((l) => l !== target));
    const numBalloons = scaleChoices(6, 12, getDifficulty());
    // Shuffle the balloons so the target is NOT always first!
    const balloonList = shuffle([target, ...others.slice(0, numBalloons - 1)]);
    setRound({ targetLetter: target, balloons: balloonList });
    setFeedback(null);
    setIsLocked(false);

    const t = setTimeout(() => speakLetter(target), 500);
    timersRef.current.push(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const progress = await getGameProgress('letterPop');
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
      newRound();
      startBackgroundMusic();
    })();
    return () => {
      cancelled = true;
      clearTimers();
      stopBackgroundMusic();
    };
  }, [newRound]);

  const onPop = async (letter: string) => {
    if (!round || isLocked) return;

    if (letter === round.targetLetter) {
      setIsLocked(true);
      playSoundEffect('correct');
      recordAnswer(true);
      setFeedback(`Pop! That's the letter ${letter}! 🎈`);
      scoreRef.current += 15;
      setScore(scoreRef.current);
      const newCount = correctCount + 1;
      setCorrectCount(newCount);

      if (newCount >= neededPerLevel) {
        await playWinMusic();
        const newLevel = levelRef.current + 1;
        levelRef.current = newLevel;
        await updateGameProgress('letterPop', {
          level: newLevel,
          score: scoreRef.current,
          stars: Math.min(3, level),
          completed: 1,
        });
        await recordLevelComplete(newLevel);
        setShowReward(true);
        const t = setTimeout(() => {
          setShowReward(false);
          setLevel(newLevel);
          setCorrectCount(0);
          newRound();
        }, 2100);
        timersRef.current.push(t);
      } else {
        const t = setTimeout(() => newRound(), 950);
        timersRef.current.push(t);
      }
    } else {
      playSoundEffect('wrong');
      recordAnswer(false);
      setFeedback(`That was "${letter}". Find and pop "${round.targetLetter}"! 🎈`);
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerText}>
            Level {level} | Score: {score} | Popped: {correctCount}/{neededPerLevel}
          </Text>
          <TouchableOpacity
            style={styles.helpBtn}
            onPress={() => setShowGuide(true)}
            accessibilityRole="button"
            accessibilityLabel="How to play Letter Pop Balloons"
          >
            <Text style={styles.helpBtnText}>?</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.objectiveBox}>
        <Text style={styles.objectiveTitle}>🎈 Pop This Letter</Text>
        <View style={styles.findRow}>
          <View style={styles.targetLetterBox}>
            <Text style={styles.targetLetter}>{targetLetter || '?'}</Text>
          </View>
          <TouchableOpacity
            style={styles.replayVoice}
            onPress={() => targetLetter && speakLetter(targetLetter)}
            accessibilityRole="button"
          >
            <Text style={styles.replayVoiceText}>🔊 Hear Again</Text>
          </TouchableOpacity>
        </View>
        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.balloonsLabel}>Tap the matching balloon:</Text>
        <View style={styles.balloonsRow}>
          {balloons.map((letter, index) => (
            <TouchableOpacity
              key={`${letter}-${index}`}
              style={styles.balloon}
              onPress={() => onPop(letter)}
              activeOpacity={0.8}
              disabled={isLocked}
              accessibilityRole="button"
              accessibilityLabel={`Letter ${letter} balloon`}
            >
              <Text style={styles.balloonLetter}>{letter}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Letter Master!"
        rewardIcon="🔤"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Letter Pop Balloons"
        icon="🎈"
        steps={[
          { emoji: '🔊', text: 'Listen to the voice and look at the big letter at the top.' },
          { emoji: '👆', text: 'Tap the balloon showing that same letter to pop it!' },
          { emoji: '⭐', text: `Pop ${neededPerLevel} target letters to level up!` },
        ]}
        tips={['Tap 🔊 Hear Again anytime to repeat the letter aloud.']}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.blueLight },
  header: { backgroundColor: COLORS.blueDark, padding: 14 },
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
    backgroundColor: COLORS.blue,
    margin: 14,
    padding: 16,
    borderRadius: 18,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.blueDark,
  },
  objectiveTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 10 },
  findRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  targetLetterBox: {
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    paddingHorizontal: 26,
    borderRadius: 16,
    minWidth: 64,
    alignItems: 'center',
  },
  targetLetter: { fontSize: 36, fontWeight: 'bold', color: COLORS.blueDark },
  replayVoice: { paddingVertical: 11, paddingHorizontal: 16, backgroundColor: COLORS.surface, borderRadius: 20 },
  replayVoiceText: { fontSize: 14, fontWeight: 'bold', color: COLORS.blueDark },
  feedbackText: { fontSize: 15, color: '#FFFFFF', marginTop: 12, textAlign: 'center', fontWeight: '700' },
  scrollContent: { padding: 16, flexGrow: 1, justifyContent: 'center' },
  balloonsLabel: { fontSize: 15, fontWeight: '700', color: COLORS.blueDark, marginBottom: 14, textAlign: 'center' },
  balloonsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, maxWidth: 420, alignSelf: 'center' },
  balloon: {
    width: 82,
    height: 82,
    backgroundColor: COLORS.surface,
    borderRadius: 41,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.blueDark,
  },
  balloonLetter: { fontSize: 32, fontWeight: 'bold', color: COLORS.blueDark },
});

export default LetterPopBalloonsGame;
