import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  TouchableOpacity,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { GameCard } from '../components/GameCard';
import { ParentGateModal } from '../components/ParentGateModal';
import { useProgressStore, Reward } from '../store/progressStore';
import { getAllProgress, getRewards } from '../database/db';
import { COLORS } from '../theme/colors';

type GameSelectScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  'GameSelect'
>;

interface Props {
  navigation: GameSelectScreenNavigationProp;
}

type Category = 'All' | 'Math & Logic' | 'Language' | 'Science & World' | 'Early Learning';

const CATEGORIES: Category[] = [
  'All',
  'Math & Logic',
  'Language',
  'Science & World',
  'Early Learning',
];

const GAMES: Array<{
  key: string;
  title: string;
  icon: string;
  screen: keyof RootStackParamList;
  category: Exclude<Category, 'All'>;
}> = [
  { key: 'math', title: 'Math Monsters', icon: '👾', screen: 'MathMonsters', category: 'Math & Logic' },
  { key: 'chef', title: 'Chef Fractions', icon: '🍕', screen: 'ChefFractions', category: 'Math & Logic' },
  { key: 'code', title: 'Code Blocks', icon: '🚀', screen: 'CodeBlocks', category: 'Math & Logic' },
  { key: 'logic', title: 'Logic Town', icon: '🧩', screen: 'LogicTown', category: 'Math & Logic' },
  { key: 'story', title: 'Story Builder', icon: '📚', screen: 'StoryBuilder', category: 'Language' },
  { key: 'fruit', title: 'Fruit Finder', icon: '🍎', screen: 'FruitFinder', category: 'Language' },
  { key: 'letterPop', title: 'Letter Pop Balloons', icon: '🎈', screen: 'LetterPopBalloons', category: 'Language' },
  { key: 'world', title: 'World Explorer', icon: '🌍', screen: 'WorldExplorer', category: 'Science & World' },
  { key: 'science', title: 'Science Lab', icon: '🧪', screen: 'ScienceLab', category: 'Science & World' },
  { key: 'eco', title: 'Eco Guardians', icon: '🌱', screen: 'EcoGuardians', category: 'Science & World' },
  { key: 'art', title: 'Art Detective', icon: '🎨', screen: 'ArtDetective', category: 'Early Learning' },
  { key: 'music', title: 'Music Rhythm', icon: '🎵', screen: 'MusicRhythm', category: 'Early Learning' },
  { key: 'colorMatch', title: 'Color Match Parade', icon: '🌈', screen: 'ColorMatchParade', category: 'Early Learning' },
  { key: 'numberHop', title: 'Number Hop', icon: '🐸', screen: 'NumberHop', category: 'Early Learning' },
  { key: 'animalSound', title: 'Animal Sound Match', icon: '🐾', screen: 'AnimalSoundMatch', category: 'Early Learning' },
  { key: 'memoryMatch', title: 'Memory Match', icon: '🃏', screen: 'MemoryMatch', category: 'Early Learning' },
  { key: 'spellingBee', title: 'Spelling Bee', icon: '🐝', screen: 'SpellingBee', category: 'Language' },
  { key: 'clockTime', title: 'Clock Time Master', icon: '⏰', screen: 'ClockTime', category: 'Math & Logic' },
];

const GameSelectScreen: React.FC<Props> = ({ navigation }) => {
  const { progress, rewards, loadProgress, loadRewards } = useProgressStore();
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [showTrophies, setShowTrophies] = useState(false);
  const [showParentGate, setShowParentGate] = useState(false);
  const { width } = useWindowDimensions();

  // Responsive card width for mobile (2 cols), tablet (3 cols), desktop (4 cols)
  const cardWidth: `${number}%` =
    width >= 960 ? '23.5%' : width >= 640 ? '31.8%' : '48%';

  // Refresh progress & trophies EVERY time screen gains focus!
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const [allProgress, allRewards] = await Promise.all([
          getAllProgress(),
          getRewards(),
        ]);
        if (!active) return;
        loadProgress(allProgress);
        loadRewards(allRewards as Reward[]);
      })();
      return () => {
        active = false;
      };
    }, [loadProgress, loadRewards])
  );

  const filteredGames = useMemo(() => {
    if (selectedCategory === 'All') return GAMES;
    return GAMES.filter((g) => g.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.container, Platform.OS === 'web' && styles.containerWeb]}
    >
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View>
            <Text style={styles.headerTitle}>🎮 Choose Your Game!</Text>
            <Text style={styles.headerSubtitle}>
              {filteredGames.length} of {GAMES.length} offline games
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.trophyButton}
              onPress={() => setShowTrophies(true)}
              accessibilityRole="button"
              accessibilityLabel={`Open Trophy Room, ${rewards.length} unlocked`}
            >
              <Text style={styles.trophyButtonText}>🏆 {rewards.length}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.settingsButton}
              onPress={() => setShowParentGate(true)}
              accessibilityRole="button"
              accessibilityLabel="Open Control Settings"
            >
              <Text style={styles.settingsButtonText}>⚙️ Settings</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setSelectedCategory(cat)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={[styles.scrollWrapper, Platform.OS === 'web' && styles.scrollWrapperWeb]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={true}
        >
          <View style={styles.gamesGrid}>
            {filteredGames.map((game) => {
              const gameProgress = progress[game.key] || { level: 1, stars: 0 };
              return (
                <GameCard
                  key={game.key}
                  title={game.title}
                  icon={game.icon}
                  level={gameProgress.level}
                  stars={gameProgress.stars}
                  category={game.category}
                  cardWidth={cardWidth}
                  onPress={() => navigation.navigate(game.screen)}
                />
              );
            })}
          </View>
        </ScrollView>
      </View>

      {/* Trophy Room Modal (continuing the previously unfinished rewards module!) */}
      <Modal
        visible={showTrophies}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTrophies(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>🏆 Trophy Room</Text>
            <Text style={styles.modalSub}>
              Complete levels across the 18 infinite games to unlock all trophies!
            </Text>
            <ScrollView style={styles.trophyList}>
              {rewards.length === 0 ? (
                <Text style={styles.emptyTrophy}>
                  No trophies unlocked yet — beat your first level in any game! 🌟
                </Text>
              ) : (
                rewards.map((r) => (
                  <View key={r.reward_key} style={styles.trophyRow}>
                    <Text style={styles.trophyIcon}>🏅</Text>
                    <View style={styles.trophyInfo}>
                      <Text style={styles.trophyName}>{r.reward_name}</Text>
                      {r.unlocked_at ? (
                        <Text style={styles.trophyDate}>
                          Unlocked {new Date(r.unlocked_at).toLocaleDateString()}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setShowTrophies(false)}
              accessibilityRole="button"
            >
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <ParentGateModal
        visible={showParentGate}
        title="Control Settings Access"
        onSuccess={() => {
          setShowParentGate(false);
          navigation.navigate('ParentDashboard');
        }}
        onCancel={() => setShowParentGate(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  containerWeb: { minHeight: 0 },
  scrollWrapper: { flex: 1 },
  scrollWrapperWeb: { minHeight: 0, overflow: 'hidden' },
  scrollView: { flex: 1 },
  header: {
    paddingTop: 14,
    paddingBottom: 14,
    paddingHorizontal: 16,
    backgroundColor: COLORS.primaryDark,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#FFFFFF' },
  headerSubtitle: { fontSize: 13, color: COLORS.primarySoft, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trophyButton: {
    backgroundColor: COLORS.gold,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    minHeight: 40,
    justifyContent: 'center',
  },
  trophyButtonText: { color: COLORS.primaryDark, fontWeight: 'bold', fontSize: 14 },
  settingsButton: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    minHeight: 40,
    justifyContent: 'center',
  },
  settingsButtonText: { color: COLORS.primaryDark, fontWeight: 'bold', fontSize: 14 },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  filterPillActive: { backgroundColor: COLORS.surface },
  filterText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  filterTextActive: { color: COLORS.primaryDark },
  scrollContent: {
    paddingVertical: 18,
    paddingHorizontal: 14,
    paddingBottom: 48,
    maxWidth: 1080,
    width: '100%',
    alignSelf: 'center',
  },
  gamesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '78%',
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 22,
  },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: COLORS.primaryDark, textAlign: 'center', marginBottom: 4 },
  modalSub: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 14 },
  trophyList: { maxHeight: 300, marginBottom: 14 },
  emptyTrophy: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', paddingVertical: 24, lineHeight: 22 },
  trophyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
  },
  trophyIcon: { fontSize: 28, marginRight: 12 },
  trophyInfo: { flex: 1 },
  trophyName: { fontSize: 15, fontWeight: 'bold', color: COLORS.textPrimary },
  trophyDate: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  closeBtn: { backgroundColor: COLORS.primaryDark, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  closeBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 16 },
});

export default GameSelectScreen;
