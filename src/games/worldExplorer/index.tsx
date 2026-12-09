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
import { shuffle } from '../../utils/math';
import {
  playSoundEffect,
  startBackgroundMusic,
  stopBackgroundMusic,
  playWinMusic,
  playLoseMusic,
  cleanupAudio,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

interface QuizItem {
  question: string;
  options: string[];
  answer: string;
}

interface Country {
  code: string;
  name: string;
  flag: string;
  fact: string;
  capital: string;
  quizzes: QuizItem[];
}

const countries: Country[] = [
  {
    code: 'ph',
    name: 'Philippines',
    flag: '🇵🇭',
    fact: 'Has over 7,641 tropical islands!',
    capital: 'Manila',
    quizzes: [
      { question: 'What is the capital of the Philippines?', options: ['Manila', 'Cebu', 'Davao', 'Baguio'], answer: 'Manila' },
      { question: 'About how many islands does the Philippines have?', options: ['Over 7,000', 'About 100', 'About 50', 'Exactly 12'], answer: 'Over 7,000' },
      { question: 'What sweet fruit is the Philippines famous for?', options: ['Mango', 'Cranberry', 'Pear', 'Olive'], answer: 'Mango' },
    ],
  },
  {
    code: 'us',
    name: 'United States',
    flag: '🇺🇸',
    fact: 'Home to the Grand Canyon and 50 states!',
    capital: 'Washington D.C.',
    quizzes: [
      { question: 'What giant canyon is in the USA?', options: ['Grand Canyon', 'Eiffel Tower', 'Big Ben', 'Taj Mahal'], answer: 'Grand Canyon' },
      { question: 'What is the capital of the United States?', options: ['Washington D.C.', 'New York', 'Los Angeles', 'Chicago'], answer: 'Washington D.C.' },
      { question: 'How many states does the USA have?', options: ['50', '48', '52', '45'], answer: '50' },
    ],
  },
  {
    code: 'jp',
    name: 'Japan',
    flag: '🇯🇵',
    fact: 'Known as the Land of the Rising Sun and home to Mount Fuji!',
    capital: 'Tokyo',
    quizzes: [
      { question: 'What is Japan sometimes called?', options: ['Land of the Rising Sun', 'Land of Dragons', 'Land of Ice', 'Land of Deserts'], answer: 'Land of the Rising Sun' },
      { question: 'What is the capital of Japan?', options: ['Tokyo', 'Osaka', 'Kyoto', 'Sapporo'], answer: 'Tokyo' },
      { question: 'What famous mountain is in Japan?', options: ['Mount Fuji', 'Mount Everest', 'K2', 'Kilimanjaro'], answer: 'Mount Fuji' },
    ],
  },
  {
    code: 'fr',
    name: 'France',
    flag: '🇫🇷',
    fact: 'Famous for the Eiffel Tower and the Louvre Museum!',
    capital: 'Paris',
    quizzes: [
      { question: 'What tall iron tower is in France?', options: ['Eiffel Tower', 'Big Ben', 'Colosseum', 'Statue of Liberty'], answer: 'Eiffel Tower' },
      { question: 'What is the capital of France?', options: ['Paris', 'Lyon', 'Nice', 'Marseille'], answer: 'Paris' },
      { question: 'What famous art museum is in Paris?', options: ['The Louvre', 'The Met', 'British Museum', 'Prado'], answer: 'The Louvre' },
    ],
  },
  {
    code: 'eg',
    name: 'Egypt',
    flag: '🇪🇬',
    fact: 'Home to the ancient Pyramids and the Nile River!',
    capital: 'Cairo',
    quizzes: [
      { question: 'What giant ancient tombs are in Egypt?', options: ['Pyramids', 'Great Wall', 'Taj Mahal', 'Colosseum'], answer: 'Pyramids' },
      { question: 'What is the capital of Egypt?', options: ['Cairo', 'Alexandria', 'Luxor', 'Aswan'], answer: 'Cairo' },
      { question: 'What long river flows through Egypt?', options: ['Nile', 'Amazon', 'Mississippi', 'Thames'], answer: 'Nile' },
    ],
  },
  {
    code: 'br',
    name: 'Brazil',
    flag: '🇧🇷',
    fact: 'Home to the Amazon Rainforest — the largest rainforest on Earth!',
    capital: 'Brasília',
    quizzes: [
      { question: 'What huge rainforest is mostly in Brazil?', options: ['Amazon Rainforest', 'Sahara', 'Gobi', 'Tundra'], answer: 'Amazon Rainforest' },
      { question: 'What is the capital of Brazil?', options: ['Brasília', 'Rio de Janeiro', 'São Paulo', 'Salvador'], answer: 'Brasília' },
    ],
  },
  {
    code: 'au',
    name: 'Australia',
    flag: '🇦🇺',
    fact: 'Famous for kangaroos, koalas, and the Great Barrier Reef!',
    capital: 'Canberra',
    quizzes: [
      { question: 'Which hopping animal is famous in Australia?', options: ['Kangaroo', 'Polar Bear', 'Penguin', 'Moose'], answer: 'Kangaroo' },
      { question: 'What is the capital of Australia?', options: ['Canberra', 'Sydney', 'Melbourne', 'Perth'], answer: 'Canberra' },
    ],
  },
  {
    code: 'ke',
    name: 'Kenya',
    flag: '🇰🇪',
    fact: 'Known for wildlife safaris with lions, elephants, and giraffes!',
    capital: 'Nairobi',
    quizzes: [
      { question: 'What is the capital of Kenya?', options: ['Nairobi', 'Mombasa', 'Lagos', 'Accra'], answer: 'Nairobi' },
      { question: 'What is Kenya especially famous for?', options: ['Wildlife safaris', 'Snow glaciers', 'Submarines', 'Volcano skiing'], answer: 'Wildlife safaris' },
    ],
  },
];

const WorldExplorerGame: React.FC = () => {
  const [visitedCountries, setVisitedCountries] = useState<string[]>([]);
  const [currentCountry, setCurrentCountry] = useState<Country | null>(null);
  const [currentQuiz, setCurrentQuiz] = useState<QuizItem | null>(null);
  const [shuffledOptions, setShuffledOptions] = useState<string[]>([]);
  const [showQuiz, setShowQuiz] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('world', 'World Explorer');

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
    const progress = await getGameProgress('world');
    if (progress) {
      setLevel(progress.level);
      setScore(progress.score);
    }
  };

  const countriesNeeded = getDifficulty() === 'easy' ? 3 : getDifficulty() === 'hard' ? countries.length : 5;

  const visitCountry = (country: Country) => {
    setCurrentCountry(country);
    setCurrentQuiz(null);
    setShuffledOptions([]);
    setShowQuiz(false);
    setFeedback(null);
    playSoundEffect('click');
  };

  const startQuiz = () => {
    if (!currentCountry) return;
    const quizzes = currentCountry.quizzes;
    const quizIndex = (level - 1) % quizzes.length;
    const quiz = quizzes[quizIndex];
    const diff = getDifficulty();
    let opts = [...quiz.options];
    if (diff === 'easy') {
      const wrong = shuffle(opts.filter((o) => o !== quiz.answer)).slice(0, 1);
      opts = [quiz.answer, ...wrong];
    }
    setCurrentQuiz(quiz);
    setShuffledOptions(shuffle(opts));
    setShowQuiz(true);
    setFeedback(null);
  };

  const handleQuizAnswer = async (answer: string) => {
    if (!currentCountry || !currentQuiz) return;

    if (answer === currentQuiz.answer) {
      playSoundEffect('correct');
      recordAnswer(true);
      const newScore = score + 20;
      setScore(newScore);
      setFeedback({ text: `Correct! You earned the ${currentCountry.name} stamp! 🎉`, ok: true });

      if (!visitedCountries.includes(currentCountry.code)) {
        const newVisited = [...visitedCountries, currentCountry.code];
        setVisitedCountries(newVisited);

        if (newVisited.length >= countriesNeeded) {
          await playWinMusic();
          const newLevel = level + 1;
          await updateGameProgress('world', {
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
            setVisitedCountries([]);
          }, 2400);
          timersRef.current.push(t1);
        }
      }

      const t2 = setTimeout(() => {
        setCurrentCountry(null);
        setCurrentQuiz(null);
        setShowQuiz(false);
        setFeedback(null);
      }, 1000);
      timersRef.current.push(t2);
    } else {
      recordAnswer(false);
      await playLoseMusic();
      playSoundEffect('wrong');
      setFeedback({ text: 'Not quite! Read the fun fact above and try another answer.', ok: false });
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerText}>
            Level {level} | Score: {score} | Stamps: {visitedCountries.length}/{countriesNeeded}
          </Text>
          <TouchableOpacity
            style={styles.helpBtn}
            onPress={() => setShowGuide(true)}
            accessibilityRole="button"
            accessibilityLabel="How to play World Explorer"
          >
            <Text style={styles.helpBtnText}>?</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.headerSubtext}>
          Collect {countriesNeeded} country stamps to level up!
        </Text>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {!currentCountry ? (
          <View style={styles.mapContainer}>
            <Text style={styles.mapTitle}>🌍 Explore the World!</Text>
            <Text style={styles.mapSubtitle}>Tap any country to read a fun fact & earn a stamp</Text>

            <View style={styles.countriesGrid}>
              {countries.map((country) => {
                const isVisited = visitedCountries.includes(country.code);
                return (
                  <TouchableOpacity
                    key={country.code}
                    style={[styles.countryCard, isVisited && styles.visitedCard]}
                    onPress={() => visitCountry(country)}
                    accessibilityRole="button"
                    accessibilityLabel={`${country.name}${isVisited ? ', stamp earned' : ''}`}
                  >
                    <Text style={styles.flag}>{country.flag}</Text>
                    <Text style={styles.countryName}>{country.name}</Text>
                    {isVisited && <Text style={styles.stamp}>✅</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : (
          <View style={styles.countryDetail}>
            <Text style={styles.detailFlag}>{currentCountry.flag}</Text>
            <Text style={styles.detailName}>{currentCountry.name}</Text>
            <View style={styles.factBox}>
              <Text style={styles.factLabel}>Did you know?</Text>
              <Text style={styles.factText}>{currentCountry.fact}</Text>
              <Text style={styles.capitalText}>Capital: {currentCountry.capital}</Text>
            </View>

            {feedback ? (
              <View style={[styles.feedbackBox, feedback.ok ? styles.feedbackOk : styles.feedbackBad]}>
                <Text style={styles.feedbackText}>{feedback.text}</Text>
              </View>
            ) : null}

            {!showQuiz ? (
              <View>
                <TouchableOpacity style={styles.quizButton} onPress={startQuiz} accessibilityRole="button">
                  <Text style={styles.quizButtonText}>Take Quiz to Earn Stamp! 🏆</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => setCurrentCountry(null)}
                  accessibilityRole="button"
                >
                  <Text style={styles.backButtonText}>← Back to World Map</Text>
                </TouchableOpacity>
              </View>
            ) : currentQuiz ? (
              <View style={styles.quizContainer}>
                <Text style={styles.quizQuestion}>{currentQuiz.question}</Text>
                {shuffledOptions.map((option) => (
                  <TouchableOpacity
                    key={option}
                    style={styles.quizOption}
                    onPress={() => handleQuizAnswer(option)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.quizOptionText}>{option}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => setCurrentCountry(null)}
                  accessibilityRole="button"
                >
                  <Text style={styles.backButtonText}>← Back to World Map</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="World Explorer!"
        rewardIcon="🌍"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="World Explorer"
        icon="🌍"
        steps={[
          { emoji: '🗺️', text: 'Tap any of the 8 countries to visit it' },
          { emoji: '📖', text: 'Read the fun fact and capital city' },
          { emoji: '❓', text: 'Take the quick quiz to earn your passport stamp' },
          { emoji: '🎯', text: `Earn ${countriesNeeded} stamps to level up!` },
        ]}
        tips={[
          'Read the fun fact carefully — it often contains the answer!',
          'New quiz questions appear as you level up.',
        ]}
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
  headerSubtext: { color: '#E3F2FD', fontSize: 12, marginTop: 4, textAlign: 'center' },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  mapContainer: { padding: 18 },
  mapTitle: { fontSize: 26, fontWeight: 'bold', color: COLORS.blueDark, textAlign: 'center', marginBottom: 4 },
  mapSubtitle: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 18 },
  countriesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  countryCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.blueBorder,
  },
  visitedCard: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  flag: { fontSize: 48, marginBottom: 8 },
  countryName: { fontSize: 16, fontWeight: 'bold', color: COLORS.textPrimary, textAlign: 'center' },
  stamp: { fontSize: 24, marginTop: 6 },
  countryDetail: { padding: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  detailFlag: { fontSize: 88, textAlign: 'center', marginBottom: 8 },
  detailName: { fontSize: 30, fontWeight: 'bold', color: COLORS.blueDark, textAlign: 'center', marginBottom: 16 },
  factBox: {
    backgroundColor: COLORS.surface,
    padding: 18,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: COLORS.blueBorder,
  },
  factLabel: { fontSize: 17, fontWeight: 'bold', color: COLORS.blueDark, marginBottom: 6 },
  factText: { fontSize: 16, color: COLORS.textPrimary, marginBottom: 8, lineHeight: 23 },
  capitalText: { fontSize: 15, color: COLORS.textSecondary, fontWeight: '600' },
  feedbackBox: { padding: 12, borderRadius: 12, marginBottom: 14 },
  feedbackOk: { backgroundColor: COLORS.primaryLight },
  feedbackBad: { backgroundColor: COLORS.dangerBg },
  feedbackText: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  quizButton: {
    backgroundColor: COLORS.primaryDark,
    padding: 18,
    borderRadius: 14,
    marginBottom: 10,
  },
  quizButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: 'bold', textAlign: 'center' },
  backButton: { backgroundColor: COLORS.textSecondary, padding: 14, borderRadius: 14, marginTop: 4 },
  backButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', textAlign: 'center' },
  quizContainer: { marginTop: 8 },
  quizQuestion: {
    fontSize: 19,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 16,
    textAlign: 'center',
  },
  quizOption: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: COLORS.blue,
  },
  quizOptionText: { fontSize: 16, fontWeight: '600', color: COLORS.textPrimary, textAlign: 'center' },
});

export default WorldExplorerGame;
