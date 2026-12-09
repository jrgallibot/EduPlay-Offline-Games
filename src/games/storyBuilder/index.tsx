import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { shuffle } from '../../utils/math';
import {
  playSoundEffect,
  startBackgroundMusic,
  stopBackgroundMusic,
  playWinMusic,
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

interface StoryParts {
  subjects: string[];
  verbs: string[];
  objects: string[];
  places: string[];
}

const storyParts: StoryParts = {
  subjects: [
    'A brave knight',
    'A clever fox',
    'The princess',
    'A friendly dragon',
    'The wizard',
    'A curious astronaut',
    'A tiny robot',
  ],
  verbs: ['discovered', 'built', 'visited', 'created', 'found', 'rescued', 'painted'],
  objects: [
    'a magic wand',
    'a treasure chest',
    'a secret map',
    'a golden crown',
    'a flying carpet',
    'a glowing crystal',
    'a singing compass',
  ],
  places: [
    'in the castle',
    'under the sea',
    'in the forest',
    'on the moon',
    'in a cave',
    'above the clouds',
    'on a sunny island',
  ],
};

const StoryBuilderGame: React.FC = () => {
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedVerb, setSelectedVerb] = useState('');
  const [selectedObject, setSelectedObject] = useState('');
  const [selectedPlace, setSelectedPlace] = useState('');
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [storiesCreated, setStoriesCreated] = useState(0);
  const [showReward, setShowReward] = useState(false);
  const [createdStoryModal, setCreatedStoryModal] = useState<string | null>(null);
  const [inlineHint, setInlineHint] = useState<string | null>(null);
  const [shuffledParts, setShuffledParts] = useState<StoryParts>({
    subjects: [],
    verbs: [],
    objects: [],
    places: [],
  });
  const [showGuide, setShowGuide] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('story', 'Story Builder Author');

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
    shuffleWords();
    startBackgroundMusic();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      stopBackgroundMusic();
    };
  }, []);

  const loadProgress = async () => {
    const progress = await getGameProgress('story');
    if (progress) {
      setLevel(progress.level);
      setScore(progress.score);
    }
  };

  const shuffleWords = () => {
    setShuffledParts({
      subjects: shuffle(storyParts.subjects).slice(0, 5),
      verbs: shuffle(storyParts.verbs).slice(0, 5),
      objects: shuffle(storyParts.objects).slice(0, 5),
      places: shuffle(storyParts.places).slice(0, 5),
    });
  };

  const storiesNeeded = getDifficulty() === 'easy' ? 2 : getDifficulty() === 'hard' ? 4 : 3;

  const resetStory = () => {
    setSelectedSubject('');
    setSelectedVerb('');
    setSelectedObject('');
    setSelectedPlace('');
    setInlineHint(null);
    setCreatedStoryModal(null);
    shuffleWords();
  };

  const createStory = async () => {
    if (!selectedSubject || !selectedVerb || !selectedObject || !selectedPlace) {
      setInlineHint('Please pick one word from every section above first!');
      playSoundEffect('wrong');
      return;
    }

    setInlineHint(null);
    playSoundEffect('win');
    recordAnswer(true);

    const sentence = `${selectedSubject} ${selectedVerb} ${selectedObject} ${selectedPlace}.`;
    const newScore = score + 50;
    const newCount = storiesCreated + 1;

    setScore(newScore);
    setStoriesCreated(newCount);

    if (newCount % storiesNeeded === 0) {
      await playWinMusic();
      const newLevel = level + 1;
      await updateGameProgress('story', {
        level: newLevel,
        score: newScore,
        stars: Math.min(3, Math.max(1, Math.floor(newCount / storiesNeeded))),
        completed: 1,
      });
      await recordLevelComplete(newLevel);
      setLevel(newLevel);
      setShowReward(true);
      timerRef.current = setTimeout(() => {
        setShowReward(false);
        resetStory();
      }, 2400);
    } else {
      setCreatedStoryModal(sentence);
    }
  };

  const renderWordButton = (
    word: string,
    isSelected: boolean,
    onPress: () => void
  ) => (
    <TouchableOpacity
      key={word}
      style={[styles.wordButton, isSelected && styles.selectedWord]}
      onPress={() => {
        playSoundEffect('click');
        setInlineHint(null);
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
    >
      <Text style={[styles.wordText, isSelected && styles.selectedWordText]}>
        {word}
      </Text>
    </TouchableOpacity>
  );

  const canCreate = Boolean(
    selectedSubject && selectedVerb && selectedObject && selectedPlace
  );

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          Level {level} | Score: {score} | Stories: {storiesCreated}
        </Text>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => setShowGuide(true)}
          accessibilityRole="button"
          accessibilityLabel="How to play Story Builder"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={true}
      >
        <View style={styles.storyDisplay}>
          <Text style={styles.storyTitle}>Your story so far:</Text>
          <View style={styles.storyContainer}>
            <Text style={styles.storyText}>
              {selectedSubject || '[Who?]'}{' '}
              {selectedVerb || '[Did what?]'}{' '}
              {selectedObject || '[What?]'}{' '}
              {selectedPlace || '[Where?]'}.
            </Text>
          </View>
          {inlineHint ? <Text style={styles.hintError}>{inlineHint}</Text> : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1️⃣ Who? (Subject)</Text>
          <View style={styles.wordsContainer}>
            {shuffledParts.subjects.map((word) =>
              renderWordButton(word, selectedSubject === word, () => setSelectedSubject(word))
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2️⃣ Did what? (Verb)</Text>
          <View style={styles.wordsContainer}>
            {shuffledParts.verbs.map((word) =>
              renderWordButton(word, selectedVerb === word, () => setSelectedVerb(word))
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>3️⃣ What? (Object)</Text>
          <View style={styles.wordsContainer}>
            {shuffledParts.objects.map((word) =>
              renderWordButton(word, selectedObject === word, () => setSelectedObject(word))
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4️⃣ Where? (Place)</Text>
          <View style={styles.wordsContainer}>
            {shuffledParts.places.map((word) =>
              renderWordButton(word, selectedPlace === word, () => setSelectedPlace(word))
            )}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.createButton, !canCreate && styles.createButtonDimmed]}
          onPress={createStory}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Create Story"
        >
          <Text style={styles.createButtonText}>📖 Create Story!</Text>
          {!canCreate && (
            <Text style={styles.createButtonHint}>
              Pick one word from each section above ({storiesNeeded} stories per level)
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <Modal
        visible={Boolean(createdStoryModal)}
        transparent
        animationType="fade"
        onRequestClose={resetStory}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEmoji}>🎉</Text>
            <Text style={styles.modalTitle}>Story Created!</Text>
            <Text style={styles.modalStory}>{createdStoryModal}</Text>
            <TouchableOpacity
              style={styles.speakBtn}
              onPress={() => createdStoryModal && speak(createdStoryModal)}
              accessibilityRole="button"
            >
              <Text style={styles.speakBtnText}>🔊 Read Story Aloud</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.nextBtn} onPress={resetStory} accessibilityRole="button">
              <Text style={styles.nextBtnText}>✨ Create Another Story</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <RewardModal
        visible={showReward}
        rewardName="Story Master!"
        rewardIcon="📚"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Story Builder"
        icon="📖"
        steps={[
          { emoji: '👤', text: 'Pick one Who (subject) word' },
          { emoji: '🏃', text: 'Pick one Did what (verb) word' },
          { emoji: '🎁', text: 'Pick one What (object) word' },
          { emoji: '📍', text: 'Pick one Where (place) word' },
          { emoji: '✅', text: 'Tap Create Story! and listen to it read aloud!' },
        ]}
        tips={[
          'There are no wrong answers — make silly or heroic stories!',
          `Create ${storiesNeeded} stories to level up.`,
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F0E6' },
  header: {
    backgroundColor: '#6D3710',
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
  scrollContent: { padding: 16, paddingBottom: 24 },
  storyDisplay: {
    padding: 16,
    backgroundColor: COLORS.surface,
    marginBottom: 16,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#6D3710',
  },
  storyTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.textPrimary, marginBottom: 8 },
  storyContainer: { padding: 14, backgroundColor: '#FFF8E7', borderRadius: 10 },
  storyText: { fontSize: 18, color: COLORS.textPrimary, lineHeight: 28 },
  hintError: { marginTop: 10, color: COLORS.danger, fontSize: 14, fontWeight: '700' },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#4E342E', marginBottom: 10 },
  wordsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  wordButton: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BCAAA4',
    minHeight: 44,
    justifyContent: 'center',
  },
  selectedWord: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  wordText: { fontSize: 15, color: COLORS.textPrimary, fontWeight: '500' },
  selectedWordText: { color: COLORS.surface, fontWeight: 'bold' },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F5F0E6',
    borderTopWidth: 2,
    borderTopColor: '#8D6E63',
  },
  createButton: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    minHeight: 54,
    justifyContent: 'center',
  },
  createButtonDimmed: { backgroundColor: '#4E6E52' },
  createButtonText: { color: COLORS.surface, fontSize: 19, fontWeight: 'bold' },
  createButtonHint: { color: COLORS.surface, fontSize: 12, marginTop: 4 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
  },
  modalEmoji: { fontSize: 48, marginBottom: 8 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 12 },
  modalStory: {
    fontSize: 18,
    color: COLORS.textPrimary,
    textAlign: 'center',
    lineHeight: 28,
    backgroundColor: '#FFF8E7',
    padding: 16,
    borderRadius: 12,
    width: '100%',
    marginBottom: 16,
  },
  speakBtn: {
    width: '100%',
    backgroundColor: COLORS.blue,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  speakBtnText: { color: COLORS.surface, fontSize: 16, fontWeight: 'bold' },
  nextBtn: {
    width: '100%',
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  nextBtnText: { color: COLORS.surface, fontSize: 16, fontWeight: 'bold' },
});

export default StoryBuilderGame;
