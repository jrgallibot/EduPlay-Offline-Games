import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
  Image,
  Platform,
  Modal,
  useWindowDimensions,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useUserStore } from '../store/userStore';
import {
  getUser,
  createUser,
  getAllProgress,
  getRewards,
  getDailyPlaytimeSeconds,
  getSetting,
} from '../database/db';
import { GameProgress } from '../store/progressStore';
import { validateChildProfile } from '../utils/security';
import { getDifficulty, getDifficultyLabel } from '../utils/difficulty';
import { ParentGateModal } from '../components/ParentGateModal';
import { ApkQrCode } from '../components/ApkQrCode';
import { APK_RELEASE, ApkReleaseInfo } from '../config/release';
import { PwaState, getPwaState, subscribePwaState, triggerPwaInstall } from '../utils/pwa';
import { COLORS } from '../theme/colors';

const APP_LOGO = require('../../assets/logo-sm.png');
const AVATARS = ['🦊', '🐼', '🦁', '🐸', '🦄', '🤖'];

type HomeScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Home'>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

type Category = 'All' | 'Math & Logic' | 'Language' | 'Science & World' | 'Early Learning';

const CATEGORIES: Category[] = [
  'All',
  'Math & Logic',
  'Language',
  'Science & World',
  'Early Learning',
];

interface ShowcaseGame {
  key: string;
  title: string;
  icon: string;
  screen: keyof RootStackParamList;
  category: Exclude<Category, 'All'>;
  ages: string;
  tagline: string;
  accent: string;
  tint: string;
}

const SHOWCASE_GAMES: ShowcaseGame[] = [
  {
    key: 'math',
    title: 'Math Monsters',
    icon: '👾',
    screen: 'MathMonsters',
    category: 'Math & Logic',
    ages: 'Ages 5–12',
    tagline: 'Battle friendly monsters with addition, subtraction & multiplication.',
    accent: '#283593',
    tint: '#E8EAF6',
  },
  {
    key: 'code',
    title: 'Code Blocks',
    icon: '🚀',
    screen: 'CodeBlocks',
    category: 'Math & Logic',
    ages: 'Ages 6–12',
    tagline: 'Program a robot through 6 coding mazes with MOVE & TURN blocks.',
    accent: '#006978',
    tint: '#E0F7FA',
  },
  {
    key: 'chef',
    title: 'Chef Fractions',
    icon: '🍕',
    screen: 'ChefFractions',
    category: 'Math & Logic',
    ages: 'Ages 6–11',
    tagline: 'Serve exact pizza & cake fractions to hungry customers.',
    accent: '#BF360C',
    tint: '#FBE9E7',
  },
  {
    key: 'logic',
    title: 'Logic Town',
    icon: '🧩',
    screen: 'LogicTown',
    category: 'Math & Logic',
    ages: 'Ages 5–11',
    tagline: 'Build stable towns using support & structural logic rules.',
    accent: '#3949AB',
    tint: '#E8EAF6',
  },
  {
    key: 'story',
    title: 'Story Builder',
    icon: '📚',
    screen: 'StoryBuilder',
    category: 'Language',
    ages: 'Ages 4–10',
    tagline: 'Mix heroes, actions & places — then hear your story read aloud!',
    accent: '#6D3710',
    tint: '#EFEBE9',
  },
  {
    key: 'fruit',
    title: 'Fruit Finder',
    icon: '🍎',
    screen: 'FruitFinder',
    category: 'Language',
    ages: 'Ages 4–9',
    tagline: 'Build spelling & fruit vocabulary with audio clues and hints.',
    accent: '#C64B00',
    tint: '#FFF3E0',
  },
  {
    key: 'letterPop',
    title: 'Letter Pop Balloons',
    icon: '🎈',
    screen: 'LetterPopBalloons',
    category: 'Language',
    ages: 'Ages 3–6',
    tagline: 'Listen to spoken letters and pop the matching alphabet balloons.',
    accent: '#0D47A1',
    tint: '#E3F2FD',
  },
  {
    key: 'world',
    title: 'World Explorer',
    icon: '🌍',
    screen: 'WorldExplorer',
    category: 'Science & World',
    ages: 'Ages 6–12',
    tagline: 'Explore 8 countries, capitals & fun facts to collect stamps.',
    accent: '#1565C0',
    tint: '#E3F2FD',
  },
  {
    key: 'science',
    title: 'Science Tap Lab',
    icon: '🧪',
    screen: 'ScienceLab',
    category: 'Science & World',
    ages: 'Ages 5–12',
    tagline: 'Mix safe ingredients across 6 fun hands-on science experiments.',
    accent: '#1B5E20',
    tint: '#E8F5E9',
  },
  {
    key: 'eco',
    title: 'Eco Guardians',
    icon: '🌱',
    screen: 'EcoGuardians',
    category: 'Science & World',
    ages: 'Ages 4–10',
    tagline: 'Clean oceans, plant trees, rescue wildlife & sort recycling.',
    accent: '#2E7D32',
    tint: '#E8F5E9',
  },
  {
    key: 'art',
    title: 'Art Detective',
    icon: '🎨',
    screen: 'ArtDetective',
    category: 'Early Learning',
    ages: 'Ages 3–8',
    tagline: 'Train sharp eyes by spotting matching shapes and patterns.',
    accent: '#BF360C',
    tint: '#FFF3E0',
  },
  {
    key: 'music',
    title: 'Music Rhythm',
    icon: '🎵',
    screen: 'MusicRhythm',
    category: 'Early Learning',
    ages: 'Ages 4–10',
    tagline: 'Tap glowing tiles on the beat with live musical scale notes.',
    accent: '#6A1B9A',
    tint: '#F3E5F5',
  },
  {
    key: 'colorMatch',
    title: 'Color Match Parade',
    icon: '🌈',
    screen: 'ColorMatchParade',
    category: 'Early Learning',
    ages: 'Ages 3–6',
    tagline: 'Match cheerful parade animals to the target color box.',
    accent: '#C64B00',
    tint: '#FFF8E1',
  },
  {
    key: 'numberHop',
    title: 'Number Hop',
    icon: '🐸',
    screen: 'NumberHop',
    category: 'Early Learning',
    ages: 'Ages 3–7',
    tagline: 'Help the frog hop across shuffled lily pads in counting order.',
    accent: '#1B5E20',
    tint: '#E8F5E9',
  },
  {
    key: 'animalSound',
    title: 'Animal Sound Match',
    icon: '🐾',
    screen: 'AnimalSoundMatch',
    category: 'Early Learning',
    ages: 'Ages 3–7',
    tagline: 'Listen to real animal sounds and match them to the right friend.',
    accent: '#BF360C',
    tint: '#FFF3E0',
  },
  {
    key: 'memoryMatch',
    title: 'Memory Match',
    icon: '🃏',
    screen: 'MemoryMatch',
    category: 'Early Learning',
    ages: 'Ages 3–10',
    tagline: 'Flip themed cards across Animals, Space & Ocean to find matching pairs.',
    accent: '#6A1B9A',
    tint: '#F3E5F5',
  },
  {
    key: 'spellingBee',
    title: 'Spelling Bee',
    icon: '🐝',
    screen: 'SpellingBee',
    category: 'Language',
    ages: 'Ages 4–11',
    tagline: 'Hear words aloud and tap scrambled letter tiles to spell them out.',
    accent: '#C64B00',
    tint: '#FFF8E1',
  },
  {
    key: 'clockTime',
    title: 'Clock Time Master',
    icon: '⏰',
    screen: 'ClockTime',
    category: 'Math & Logic',
    ages: 'Ages 5–12',
    tagline: 'Read an interactive analog clock and match hours & minutes accurately.',
    accent: '#0D47A1',
    tint: '#E3F2FD',
  },
];

const FEATURES = [
  {
    icon: '📡',
    title: '100% Offline Ready',
    desc: 'Works on flights, road trips, and classrooms with zero Wi-Fi needed.',
  },
  {
    icon: '🛡️',
    title: 'Kid-Safe & Ad-Free',
    desc: 'Zero ads, zero in-app purchases, and zero external tracking SDKs.',
  },
  {
    icon: '👨‍👩‍👧',
    title: 'Parent Controls',
    desc: 'Parent PIN lock, daily screen-time limits, difficulty modes & local analytics.',
  },
  {
    icon: '🏆',
    title: 'Trophies & Levels',
    desc: 'Kids earn stars, unlock badges in the Trophy Room & build learning streaks.',
  },
];

const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { user, setUser } = useUserStore();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = width >= 860;
  const isTablet = width >= 620;
  const isCompactPhone = width < 440;

  const scrollRef = useRef<ScrollView | null>(null);
  const downloadSectionY = useRef<number>(0);
  const gamesSectionY = useRef<number>(0);

  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [progressMap, setProgressMap] = useState<Record<string, GameProgress>>({});
  const [stats, setStats] = useState({
    totalStars: 0,
    trophies: 0,
    dailyRemainingMin: 60,
    limitMin: 60,
    soundOn: true,
    difficultyLabel: '⭐ Normal',
  });
  const [release, setRelease] = useState<ApkReleaseInfo>(APK_RELEASE);

  // Modals
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<keyof RootStackParamList>('GameSelect');
  const [showParentGate, setShowParentGate] = useState(false);
  const [parentGateTarget, setParentGateTarget] = useState<'ParentDashboard' | 'VideoStudio'>('ParentDashboard');
  const [showApkGuideModal, setShowApkGuideModal] = useState(false);
  const [showPwaGuideModal, setShowPwaGuideModal] = useState(false);
  const [downloadToast, setDownloadToast] = useState<string | null>(null);
  const [pwa, setPwa] = useState<PwaState>(() => getPwaState());

  // Setup form state
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [avatar, setAvatar] = useState('🦊');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; age?: string }>({});

  const loadUserAndStats = useCallback(async () => {
    const [existingUser, allProgress, unlockedRewards] = await Promise.all([
      getUser(),
      getAllProgress(),
      getRewards(),
    ]);
    if (existingUser) setUser(existingUser);

    const pMap: Record<string, GameProgress> = {};
    let totalStars = 0;
    for (const item of allProgress as GameProgress[]) {
      pMap[item.game_key] = item;
      totalStars += item.stars || 0;
    }
    setProgressMap(pMap);

    const limitMin = parseInt(getSetting('screen_time_limit') || '60', 10) || 60;
    const usedMin = Math.floor(getDailyPlaytimeSeconds() / 60);
    const soundOn = getSetting('sound_enabled') !== '0';
    const difficultyLabel = getDifficultyLabel(getDifficulty());
    setStats({
      totalStars,
      trophies: unlockedRewards.length,
      dailyRemainingMin: Math.max(0, limitMin - usedMin),
      limitMin,
      soundOn,
      difficultyLabel,
    });
  }, [setUser]);

  useEffect(() => {
    loadUserAndStats();
  }, [loadUserAndStats]);

  useFocusEffect(
    useCallback(() => {
      loadUserAndStats();
    }, [loadUserAndStats])
  );

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    return subscribePwaState(setPwa);
  }, []);

  // Fetch latest APK manifest on web so newly published APKs appear immediately
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof fetch === 'undefined') return;
    let cancelled = false;
    fetch('/downloads/latest.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<ApkReleaseInfo> | null) => {
        if (!cancelled && data && data.version) {
          setRelease((prev) => ({ ...prev, ...data }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredGames = useMemo(() => {
    if (selectedCategory === 'All') return SHOWCASE_GAMES;
    return SHOWCASE_GAMES.filter((g) => g.category === selectedCategory);
  }, [selectedCategory]);

  const cardWidth: `${number}%` = isWide ? '31.8%' : isTablet ? '48.5%' : '100%';
  const featureWidth: `${number}%` = isWide ? '23.5%' : isTablet ? '48.5%' : '100%';

  const handleLaunchRoute = (route: keyof RootStackParamList) => {
    if (!user) {
      setPendingRoute(route);
      setShowSetupModal(true);
      return;
    }
    navigation.navigate(route);
  };

  const handleCreateUser = async () => {
    const result = validateChildProfile(name, age);
    if (!result.valid || !result.name || !result.age) {
      setFieldErrors(result.errors);
      return;
    }
    setFieldErrors({});
    await createUser(result.name, result.age, avatar);
    const newUser = await getUser();
    setUser(newUser);
    setShowSetupModal(false);
    navigation.navigate(pendingRoute);
  };

  const handleQuickGuest = async () => {
    await createUser('Explorer', 6, '🦊');
    const guest = await getUser();
    setUser(guest);
    setShowSetupModal(false);
    navigation.navigate(pendingRoute);
  };

  const scrollToSection = (y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
  };

  const handleInstallPwa = async () => {
    if (pwa.canInstall) {
      const outcome = await triggerPwaInstall();
      if (outcome === 'accepted') {
        setDownloadToast('EduPlay Offline installed to your Home Screen! Works 100% offline.');
        setTimeout(() => setDownloadToast(null), 5000);
        return;
      }
    }
    setShowPwaGuideModal(true);
  };

  const handleDownloadApk = async () => {
    if (!release.apkReady) {
      setShowApkGuideModal(true);
      return;
    }

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const a = document.createElement('a');
        a.href = release.apkUrl;
        a.download = release.apkFileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setDownloadToast(
          `Downloading ${release.apkFileName} (${release.fileSizeLabel})... Check your browser downloads!`
        );
        setTimeout(() => setDownloadToast(null), 5000);
        return;
      } catch {
        setShowApkGuideModal(true);
        return;
      }
    }

    // Native fallback: open release URL if configured as full https URL
    if (/^https:\/\//i.test(release.apkUrl)) {
      Linking.openURL(release.apkUrl).catch(() => setShowApkGuideModal(true));
    } else {
      setShowApkGuideModal(true);
    }
  };

  return (
    <SafeAreaView
      edges={['left', 'right']}
      style={[styles.container, Platform.OS === 'web' && styles.containerWeb]}
    >
      <View style={[styles.scrollWrapper, Platform.OS === 'web' && styles.scrollWrapperWeb]}>
        <ScrollView
          ref={scrollRef}
          style={Platform.OS === 'web' ? styles.scrollViewWeb : undefined}
          contentContainerStyle={[
            styles.scrollContent,
            Platform.OS !== 'web' && { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          showsVerticalScrollIndicator={true}
          keyboardShouldPersistTaps="handled"
        >
          {/* HERO SECTION */}
          <View
            style={[
              styles.heroOuter,
              {
                paddingTop:
                  Platform.OS === 'web' ? 14 : Math.max(insets.top, 28) + 12,
              },
            ]}
          >
            <View style={styles.heroInner}>
              {/* Top Navigation Bar */}
              <View style={[styles.navbar, isCompactPhone && styles.navbarCompact]}>
                <View style={styles.navBrand}>
                  <Image
                    source={APP_LOGO}
                    style={styles.navLogo}
                    resizeMode="cover"
                    accessible={true}
                    accessibilityLabel="EduPlay Offline mascot icon"
                    alt="EduPlay Offline mascot icon"
                  />
                  <View>
                    <Text style={styles.navBrandTitle}>EduPlay Offline</Text>
                    <Text style={styles.navBrandVersion}>v{release.version} • Kid-Safe</Text>
                  </View>
                </View>

                <View style={[styles.navActions, isCompactPhone && styles.navActionsCompact]}>
                  <TouchableOpacity
                    style={[styles.navLinkBtn, isCompactPhone && styles.navBtnCompact]}
                    onPress={() => scrollToSection(gamesSectionY.current)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                  >
                    <Text style={styles.navLinkText}>🎮 Games</Text>
                  </TouchableOpacity>
                  {Platform.OS === 'web' && (
                    <TouchableOpacity
                      style={[styles.navApkBtn, isCompactPhone && styles.navBtnCompact]}
                      onPress={() => scrollToSection(downloadSectionY.current)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                    >
                      <Text style={styles.navApkText}>📱 Scan / Download APK</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.navSettingsBtn, isCompactPhone && styles.navBtnCompact]}
                    onPress={() => setShowParentGate(true)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Open Control Settings and Parent Dashboard"
                  >
                    <Text style={styles.navSettingsText}>⚙️ Control Settings</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Hero Main Stage */}
              <View style={[styles.heroStage, isWide && styles.heroStageWide]}>
                <View style={[styles.heroCopy, isWide && styles.heroCopyWide]}>
                  <View style={styles.heroPill}>
                    <Text style={styles.heroPillText}>✨ 18 Infinite Learning Games • Ages 3–12 • 100% Offline</Text>
                  </View>

                  <Text style={styles.heroTitle}>
                    Play, Learn & Level Up — Anywhere, Without Internet!
                  </Text>
                  <Text style={styles.heroSubtitle}>
                    Math battles, robot coding, science experiments, world geography, story
                    building, music rhythm, and early phonics in one joyful, ad-free app.
                  </Text>

                  {user ? (
                    <View style={styles.playerStrip}>
                      <Text style={styles.playerStripName}>
                        {user.avatar || '🦊'} {user.name}
                      </Text>
                      <Text style={styles.playerStripMeta}>
                        ⭐ {stats.totalStars} Stars • 🏆 {stats.trophies} Trophies • ⏱{' '}
                        {stats.dailyRemainingMin}m left
                      </Text>
                    </View>
                  ) : null}

                  {/* Single Focused Primary CTA */}
                  <TouchableOpacity
                    style={styles.primaryCta}
                    onPress={() => handleLaunchRoute('GameSelect')}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel="Play All 18 Learning Games Now"
                  >
                    <Text style={styles.primaryCtaText}>🎯 Play All 18 Games Now</Text>
                    <Text style={styles.primaryCtaSub}>
                      Infinite levels • Easy Mode for kids • Progress saved locally
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Mascot & Floating Game Icons Visual */}
                <View style={styles.heroVisual}>
                  <View style={styles.mascotShowcaseCard}>
                    <View style={styles.floatingRow}>
                      <Text style={styles.floatBadge}>👾 Math</Text>
                      <Text style={styles.floatBadge}>🚀 Code</Text>
                      <Text style={styles.floatBadge}>🧪 Science</Text>
                    </View>
                    <View style={styles.heroLogoFrame}>
                      <Image
                        source={APP_LOGO}
                        style={styles.heroLogoImage}
                        resizeMode="cover"
                        accessible={true}
                        accessibilityLabel="EduPlay Offline smiling blue monster mascot reading a glowing orange book in front of a game controller"
                        alt="EduPlay Offline smiling blue monster mascot reading a glowing orange book in front of a game controller"
                      />
                    </View>
                    <View style={styles.floatingRow}>
                      <Text style={styles.floatBadge}>🌍 World</Text>
                      <Text style={styles.floatBadge}>🎵 Music</Text>
                      <Text style={styles.floatBadge}>📚 Stories</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* CONTROL SETTINGS QUICK BAR (Web & Mobile) */}
          <View style={styles.controlBarWrap}>
            <View style={styles.controlBarCard}>
              <View style={styles.controlBarLeft}>
                <Text style={styles.controlBarTitle}>⚙️ Control Settings</Text>
                <Text style={styles.controlBarStatus}>
                  Difficulty: {stats.difficultyLabel} • Sound: {stats.soundOn ? '🔊 On' : '🔇 Off'} •
                  Daily Limit: ⏱ {stats.limitMin}m
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.controlBarBtn, isCompactPhone && styles.controlBarBtnFull]}
                onPress={() => setShowParentGate(true)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Manage Control Settings"
              >
                <Text style={styles.controlBarBtnText}>⚙️ Manage Control Settings →</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 15-GAME ARCADE SHOWCASE */}
          <View
            style={styles.sectionWrap}
            onLayout={(e) => {
              gamesSectionY.current = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionEyebrow}>ARCADE LIBRARY</Text>
              <Text style={styles.sectionTitle}>Explore All 18 Educational Games</Text>
              <Text style={styles.sectionSubtitle}>
                Tap any game card to launch immediately — works offline on Android, iOS & Web.
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryRow}
            >
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catPill, active && styles.catPillActive]}
                    onPress={() => setSelectedCategory(cat)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.catPillText, active && styles.catPillTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.gamesGrid}>
              {filteredGames.map((game) => {
                const prog = progressMap[game.key];
                const lvl = prog?.level ?? 1;
                const stars = Math.min(3, prog?.stars ?? 0);
                return (
                  <TouchableOpacity
                    key={game.key}
                    style={[
                      styles.showcaseCard,
                      { width: cardWidth, borderColor: game.accent },
                    ]}
                    onPress={() => handleLaunchRoute(game.screen)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Play ${game.title}, ${game.ages}`}
                  >
                    <View style={styles.showcaseTop}>
                      <View style={[styles.showcaseIconWrap, { backgroundColor: game.tint }]}>
                        <Text style={styles.showcaseIcon}>{game.icon}</Text>
                      </View>
                      <View style={styles.showcaseBadges}>
                        <Text style={[styles.ageBadge, { color: game.accent, backgroundColor: game.tint }]}>
                          {game.ages}
                        </Text>
                        <Text style={styles.cardStars}>
                          {stars > 0 ? '⭐'.repeat(stars) : `Lvl ${lvl}`}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.showcaseTitle}>{game.title}</Text>
                    <Text style={styles.showcaseTagline}>{game.tagline}</Text>
                    <View style={[styles.playChip, { backgroundColor: game.accent }]}>
                      <Text style={styles.playChipText}>Play {game.title} →</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* WHY FAMILIES LOVE EDUPLAY */}
          <View style={styles.featuresBand}>
            <View style={styles.sectionWrap}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionEyebrow}>BUILT FOR FAMILIES & CLASSROOMS</Text>
                <Text style={styles.sectionTitle}>Safe, Fast & Completely Offline</Text>
              </View>
              <View style={styles.featuresGrid}>
                {FEATURES.map((feat) => (
                  <View key={feat.title} style={[styles.featureCard, { width: featureWidth }]}>
                    <Text style={styles.featureIcon}>{feat.icon}</Text>
                    <Text style={styles.featureTitle}>{feat.title}</Text>
                    <Text style={styles.featureDesc}>{feat.desc}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* UPDATED ANDROID APK DOWNLOAD SECTION (Web only — native app shows clean installed badge) */}
          {Platform.OS === 'web' ? (
            <View
              style={styles.sectionWrap}
              onLayout={(e) => {
                downloadSectionY.current = e.nativeEvent.layout.y;
              }}
            >
              <View style={styles.apkCard}>
              <View style={styles.apkHeaderRow}>
                <View style={styles.apkBadge}>
                  <Text style={styles.apkBadgeText}>
                    🤖 OFFICIAL ANDROID RELEASE • UPDATED v{release.version}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    release.apkReady ? styles.statusReady : styles.statusPending,
                  ]}
                >
                  <Text style={styles.statusPillText}>
                    {release.apkReady ? '● Direct APK Ready' : '● Ready to Publish Build'}
                  </Text>
                </View>
              </View>

              <View style={[styles.apkBody, isWide && styles.apkBodyWide]}>
                <View style={styles.apkInfoCol}>
                  <View style={styles.apkTitleRow}>
                    <Image
                      source={APP_LOGO}
                      style={styles.apkIcon}
                      resizeMode="cover"
                      accessible={true}
                      accessibilityLabel="EduPlay Offline Android APK app icon"
                      alt="EduPlay Offline Android APK app icon"
                    />
                    <View style={styles.apkMetaText}>
                      <Text style={styles.apkTitle}>Download EduPlay Offline APK</Text>
                      <Text style={styles.apkSub}>
                        Version {release.version} (Build {release.versionCode}) •{' '}
                        {release.releaseDate}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.specChips}>
                    <Text style={styles.specChip}>📱 {release.minAndroid}</Text>
                    <Text style={styles.specChip}>📦 {release.fileSizeLabel}</Text>
                    <Text style={styles.specChip}>🔒 Target SDK {release.targetSdk}</Text>
                    <Text style={styles.specChip}>🚫 No Ads / No Internet</Text>
                  </View>

                  <Text style={styles.changelogHeading}>What’s New in v{release.version}:</Text>
                  {release.changelog.map((item, idx) => (
                    <Text key={idx} style={styles.changelogItem}>
                      ✓ {item}
                    </Text>
                  ))}

                  {release.apkReady && release.sha256 ? (
                    <Text style={styles.shaText} numberOfLines={1}>
                      SHA-256: {release.sha256}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.apkActionCol}>
                  <TouchableOpacity
                    style={styles.downloadBtn}
                    onPress={handleDownloadApk}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Download EduPlay Offline Android APK version ${release.version}`}
                  >
                    <Text style={styles.downloadBtnText}>
                      ⬇️ Download APK (v{release.version})
                    </Text>
                    <Text style={styles.downloadBtnSub}>
                      {release.apkFileName} • {release.fileSizeLabel}
                    </Text>
                  </TouchableOpacity>

                  {Platform.OS === 'web' && (
                    <TouchableOpacity
                      style={styles.pwaInstallBtn}
                      onPress={handleInstallPwa}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Install Mobile Web App PWA for offline play"
                    >
                      <Text style={styles.pwaInstallBtnText}>
                        {pwa.isStandalone
                          ? '✅ Installed as Offline Mobile App'
                          : '📲 Install Mobile PWA (Android & iOS)'}
                      </Text>
                      <Text style={styles.pwaInstallBtnSub}>
                        {pwa.swReady
                          ? '✓ Offline cache active — plays without internet!'
                          : 'Add to Home Screen for full-screen offline play'}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {downloadToast ? (
                    <View style={styles.downloadToast}>
                      <Text style={styles.downloadToastText}>{downloadToast}</Text>
                    </View>
                  ) : null}

                  <ApkQrCode release={release} size={172} />

                  <View style={styles.installStepsBox}>
                    <Text style={styles.installStepsTitle}>Quick Android Install Guide:</Text>
                    <Text style={styles.installStep}>1. Scan the QR code with your Android camera or tap “Download APK”.</Text>
                    <Text style={styles.installStep}>2. Open the downloaded `.apk` file and allow “Install unknown apps” if prompted.</Text>
                    <Text style={styles.installStep}>3. Tap Install and enjoy all 18 games 100% offline!</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
          ) : (
            <View style={styles.sectionWrap}>
              <View style={styles.installedBadgeCard}>
                <Text style={styles.installedBadgeTitle}>
                  ✅ EduPlay Offline v{release.version} Installed
                </Text>
                <Text style={styles.installedBadgeSub}>
                  All 18 infinite-leveling games, audio, trophies, and parent controls run 100%
                  offline right on this device.
                </Text>
              </View>
            </View>
          )}

          {/* FOOTER */}
          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, 24) + 24 },
            ]}
          >
            <View style={styles.footerBadges}>
              <Text style={styles.footerBadge}>✔ 18 Infinite Games</Text>
              <Text style={styles.footerBadge}>✔ 100% Offline</Text>
              <Text style={styles.footerBadge}>✔ Zero Ads</Text>
              <Text style={styles.footerBadge}>✔ COPPA-Friendly</Text>
            </View>

            <View style={styles.legalLinksRow}>
              <TouchableOpacity
                onPress={() => navigation.navigate('PrivacyPolicy')}
                accessibilityRole="link"
                style={styles.legalLinkTouch}
              >
                <Text style={styles.legalLinkText}>Privacy Policy</Text>
              </TouchableOpacity>
              <Text style={styles.legalDot}>•</Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Terms')}
                accessibilityRole="link"
                style={styles.legalLinkTouch}
              >
                <Text style={styles.legalLinkText}>Terms of Service</Text>
              </TouchableOpacity>
              <Text style={styles.legalDot}>•</Text>
              <TouchableOpacity
                onPress={() => {
                  setParentGateTarget('ParentDashboard');
                  setShowParentGate(true);
                }}
                accessibilityRole="button"
                style={styles.legalLinkTouch}
              >
                <Text style={styles.legalLinkText}>Parent Dashboard</Text>
              </TouchableOpacity>
              <Text style={styles.legalDot}>•</Text>
              <TouchableOpacity
                onPress={() => {
                  setParentGateTarget('VideoStudio');
                  setShowParentGate(true);
                }}
                accessibilityRole="button"
                style={styles.legalLinkTouch}
              >
                <Text style={styles.legalLinkText}>🎬 AI Video Studio</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.footerCredit}>
              <Text style={styles.footerCreditLabel}>
                EduPlay Offline v{release.version} • Developed by
              </Text>
              <Text style={styles.footerCreditName}>Russel Gallibot</Text>
            </View>
          </View>
        </ScrollView>
      </View>

      {/* QUICK PROFILE SETUP MODAL (on first play) */}
      <Modal
        visible={showSetupModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSetupModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>🎒 Create Player Profile</Text>
            <Text style={styles.modalSub}>
              Saved 100% locally on your device to track stars & trophies.
            </Text>

            <Text style={styles.fieldLabel}>Pick an avatar:</Text>
            <View style={styles.avatarRow}>
              {AVATARS.map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[styles.avatarChoice, avatar === item && styles.avatarSelected]}
                  onPress={() => setAvatar(item)}
                  accessibilityRole="button"
                >
                  <Text style={styles.avatarEmoji}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Player Name</Text>
            <TextInput
              style={[styles.input, fieldErrors.name && styles.inputError]}
              value={name}
              onChangeText={(t) => {
                setName(t);
                setFieldErrors((p) => ({ ...p, name: undefined }));
              }}
              placeholder="e.g., Maya"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="words"
              maxLength={30}
            />
            {fieldErrors.name ? <Text style={styles.errorText}>{fieldErrors.name}</Text> : null}

            <Text style={styles.fieldLabel}>Age (3–12)</Text>
            <TextInput
              style={[styles.input, fieldErrors.age && styles.inputError]}
              value={age}
              onChangeText={(t) => {
                setAge(t.replace(/[^0-9]/g, ''));
                setFieldErrors((p) => ({ ...p, age: undefined }));
              }}
              placeholder="3 to 12"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
              maxLength={2}
              onSubmitEditing={handleCreateUser}
            />
            {fieldErrors.age ? <Text style={styles.errorText}>{fieldErrors.age}</Text> : null}

            <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleCreateUser}>
              <Text style={styles.modalPrimaryBtnText}>🚀 Save & Start Playing</Text>
            </TouchableOpacity>

            <View style={styles.modalFooterActions}>
              <TouchableOpacity onPress={handleQuickGuest}>
                <Text style={styles.guestLink}>Play as Guest Explorer</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowSetupModal(false)}>
                <Text style={styles.cancelLink}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* APK BUILD / PUBLISH INFO MODAL (when APK binary hasn't been uploaded to public/downloads yet) */}
      <Modal
        visible={showApkGuideModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowApkGuideModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEmoji}>📦</Text>
            <Text style={styles.modalTitle}>Android APK v{release.version}</Text>
            <Text style={styles.modalSub}>
              The updated v{release.version} release is ready to be attached! To publish the
              signed Android APK for direct 1-click download on this frontpage, run:
            </Text>

            <View style={styles.codeBox}>
              <Text selectable style={styles.codeLine}>1. npm run build:apk</Text>
              <Text selectable style={styles.codeLine}>2. npm run publish-apk -- ./your-build.apk</Text>
              <Text selectable style={styles.codeLine}>3. npm run build:web</Text>
            </View>

            <Text style={styles.modalHint}>
              Once published, this button automatically downloads{' '}
              {release.apkFileName} with verified SHA-256 checksum!
            </Text>

            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={() => {
                setShowApkGuideModal(false);
                handleLaunchRoute('GameSelect');
              }}
            >
              <Text style={styles.modalPrimaryBtnText}>🎮 Play All 18 Games in Browser Now</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowApkGuideModal(false)}
            >
              <Text style={styles.cancelLink}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MOBILE PWA OFFLINE INSTALL GUIDE MODAL */}
      <Modal
        visible={showPwaGuideModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPwaGuideModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEmoji}>📲</Text>
            <Text style={styles.modalTitle}>Install EduPlay as Offline App</Text>
            <Text style={styles.modalSub}>
              Install EduPlay Offline right from your mobile browser — all 18 games, audio &
              progress work even in Airplane Mode!
            </Text>

            <View style={styles.pwaStepsCard}>
              <Text style={styles.pwaPlatformTitle}>🤖 Android (Chrome / Edge)</Text>
              <Text style={styles.pwaStepLine}>1. Tap the browser menu (⋮) in the top right.</Text>
              <Text style={styles.pwaStepLine}>2. Tap “Install app” or “Add to Home screen”.</Text>
              <Text style={styles.pwaStepLine}>3. Open EduPlay Offline anytime — zero internet needed!</Text>
            </View>

            <View style={styles.pwaStepsCard}>
              <Text style={styles.pwaPlatformTitle}>🍎 iPhone / iPad (Safari)</Text>
              <Text style={styles.pwaStepLine}>1. Tap the Share button (⬆️) at the bottom.</Text>
              <Text style={styles.pwaStepLine}>2. Scroll down and tap “Add to Home Screen”.</Text>
              <Text style={styles.pwaStepLine}>3. Launch full-screen offline from your Home Screen!</Text>
            </View>

            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={() => setShowPwaGuideModal(false)}
            >
              <Text style={styles.modalPrimaryBtnText}>Got It!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ParentGateModal
        visible={showParentGate}
        title={
          parentGateTarget === 'VideoStudio'
            ? 'AI Video Studio Access'
            : 'Parent Dashboard Access'
        }
        onSuccess={() => {
          setShowParentGate(false);
          if (parentGateTarget === 'VideoStudio') {
            navigation.navigate('VideoStudio', { verified: true });
          } else {
            navigation.navigate('ParentDashboard');
          }
          setParentGateTarget('ParentDashboard');
        }}
        onCancel={() => {
          setShowParentGate(false);
          setParentGateTarget('ParentDashboard');
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  containerWeb: { minHeight: 0 },
  scrollWrapper: { flex: 1 },
  scrollWrapperWeb: { minHeight: 0, overflow: 'hidden' },
  scrollViewWeb: { flex: 1 },
  scrollContent: { flexGrow: 1 },

  // Hero & Navbar
  heroOuter: {
    backgroundColor: COLORS.primaryDark,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    paddingBottom: 34,
    paddingTop: 14,
    paddingHorizontal: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 8,
  },
  heroInner: { width: '100%', maxWidth: 1080, alignSelf: 'center' },
  navbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.16)',
    marginBottom: 22,
  },
  navbarCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
  },
  navBrand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  navLogo: { width: 42, height: 42, borderRadius: 12, backgroundColor: COLORS.surface },
  navBrandTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
  navBrandVersion: { color: COLORS.primarySoft, fontSize: 12, fontWeight: '600' },
  navActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  navActionsCompact: { width: '100%', justifyContent: 'space-between' },
  navBtnCompact: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  navLinkBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
    minHeight: 42,
    justifyContent: 'center',
  },
  navLinkText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  navApkBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: COLORS.gold,
    minHeight: 42,
    justifyContent: 'center',
  },
  navApkText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: 'bold' },
  navSettingsBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    minHeight: 42,
    justifyContent: 'center',
  },
  navSettingsText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: 'bold' },

  controlBarWrap: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  controlBarCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 2,
    borderColor: COLORS.blueBorder,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  controlBarLeft: { flex: 1, minWidth: 210 },
  controlBarTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.blueDark, marginBottom: 3 },
  controlBarStatus: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600', lineHeight: 19 },
  controlBarBtn: {
    backgroundColor: COLORS.blueDark,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlBarBtnFull: { width: '100%' },
  controlBarBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  installedBadgeCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 20,
    padding: 20,
    borderWidth: 2,
    borderColor: COLORS.gold,
    alignItems: 'center',
  },
  installedBadgeTitle: { color: COLORS.gold, fontSize: 18, fontWeight: 'bold', marginBottom: 6, textAlign: 'center' },
  installedBadgeSub: { color: '#E8F5E9', fontSize: 14, textAlign: 'center', lineHeight: 21 },

  heroStage: { alignItems: 'center', gap: 26 },
  heroStageWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroCopy: { alignItems: 'center', width: '100%' },
  heroCopyWide: { flex: 1.25, alignItems: 'flex-start', paddingRight: 20 },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    marginBottom: 14,
  },
  heroPillText: { color: COLORS.gold, fontSize: 13, fontWeight: 'bold' },
  heroTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    lineHeight: 40,
    marginBottom: 12,
  },
  heroSubtitle: {
    fontSize: 16,
    color: COLORS.primarySoft,
    lineHeight: 24,
    marginBottom: 18,
  },
  playerStrip: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  playerStripName: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', marginBottom: 2 },
  playerStripMeta: { color: COLORS.primarySoft, fontSize: 13, fontWeight: '600' },
  primaryCta: {
    backgroundColor: COLORS.gold,
    paddingVertical: 18,
    paddingHorizontal: 28,
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  primaryCtaText: { color: COLORS.primaryDark, fontSize: 21, fontWeight: 'bold' },
  primaryCtaSub: { color: COLORS.primaryDark, fontSize: 12, fontWeight: '700', marginTop: 3 },
  apkJumpLink: { marginTop: 14, paddingVertical: 6 },
  apkJumpLinkText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },

  heroVisual: { alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth: 360 },
  mascotShowcaseCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 28,
    padding: 18,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  floatingRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginVertical: 6 },
  floatBadge: {
    backgroundColor: COLORS.surface,
    color: COLORS.primaryDark,
    fontWeight: 'bold',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  heroLogoFrame: {
    width: 168,
    height: 168,
    borderRadius: 34,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
    marginVertical: 10,
    borderWidth: 4,
    borderColor: COLORS.gold,
  },
  heroLogoImage: { width: '100%', height: '100%' },

  // Sections
  sectionWrap: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 30,
  },
  sectionHeader: { alignItems: 'center', marginBottom: 20 },
  sectionEyebrow: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.primary,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    textAlign: 'center',
    marginBottom: 6,
  },
  sectionSubtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    maxWidth: 560,
    lineHeight: 22,
  },

  // Categories & 15 Game Showcase Grid
  categoryRow: { gap: 8, paddingBottom: 18, justifyContent: 'center' },
  catPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.primarySoft,
  },
  catPillActive: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  catPillText: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark },
  catPillTextActive: { color: '#FFFFFF' },
  gamesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14 },
  showcaseCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
    justifyContent: 'space-between',
  },
  showcaseTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  showcaseIconWrap: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  showcaseIcon: { fontSize: 32 },
  showcaseBadges: { alignItems: 'flex-end', gap: 4 },
  ageBadge: { fontSize: 11, fontWeight: 'bold', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  cardStars: { fontSize: 12, fontWeight: '700', color: COLORS.orangeDark },
  showcaseTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.textPrimary, marginBottom: 5 },
  showcaseTagline: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19, marginBottom: 14, flex: 1 },
  playChip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center' },
  playChipText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },

  // Features Band
  featuresBand: { backgroundColor: COLORS.primaryLight, borderTopWidth: 2, borderBottomWidth: 2, borderColor: COLORS.primarySoft },
  featuresGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14 },
  featureCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
  },
  featureIcon: { fontSize: 32, marginBottom: 8 },
  featureTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 5 },
  featureDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 20 },

  // APK Download Card
  apkCard: {
    backgroundColor: '#0F2E1A',
    borderRadius: 26,
    padding: 24,
    borderWidth: 3,
    borderColor: COLORS.gold,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  apkHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
  },
  apkBadge: {
    backgroundColor: COLORS.gold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  apkBadgeText: { color: COLORS.primaryDark, fontSize: 12, fontWeight: 'bold' },
  statusPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  statusReady: { backgroundColor: '#1B5E20' },
  statusPending: { backgroundColor: '#37474F' },
  statusPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' },
  apkBody: { gap: 22 },
  apkBodyWide: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  apkInfoCol: { flex: 1.25 },
  apkTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  apkIcon: { width: 64, height: 64, borderRadius: 16, backgroundColor: COLORS.surface },
  apkMetaText: { flex: 1 },
  apkTitle: { fontSize: 23, fontWeight: 'bold', color: '#FFFFFF' },
  apkSub: { fontSize: 13, color: COLORS.primarySoft, marginTop: 3 },
  specChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  specChip: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: 'hidden',
  },
  changelogHeading: { color: COLORS.gold, fontSize: 14, fontWeight: 'bold', marginBottom: 8 },
  changelogItem: { color: '#E8F5E9', fontSize: 13, lineHeight: 20, marginBottom: 4 },
  shaText: { color: '#A5D6A7', fontSize: 11, marginTop: 10, fontFamily: Platform.OS === 'web' ? 'monospace' : undefined },

  apkActionCol: { flex: 0.9, width: '100%' },
  downloadBtn: {
    backgroundColor: COLORS.gold,
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderRadius: 18,
    alignItems: 'center',
    marginBottom: 14,
  },
  downloadBtnText: { color: COLORS.primaryDark, fontSize: 18, fontWeight: 'bold' },
  downloadBtnSub: { color: COLORS.primaryDark, fontSize: 12, fontWeight: '700', marginTop: 3 },
  pwaInstallBtn: {
    backgroundColor: '#1565C0',
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#90CAF9',
  },
  pwaInstallBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold', textAlign: 'center' },
  pwaInstallBtnSub: { color: '#E3F2FD', fontSize: 12, fontWeight: '600', marginTop: 3, textAlign: 'center' },
  pwaStepsCard: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
  },
  pwaPlatformTitle: { fontSize: 14, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 4 },
  pwaStepLine: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 20 },
  downloadToast: {
    backgroundColor: '#1B5E20',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#81C784',
  },
  downloadToastText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  installStepsBox: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  installStepsTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold', marginBottom: 6 },
  installStep: { color: '#C8E6C9', fontSize: 12, lineHeight: 19, marginBottom: 3 },

  // Footer
  footer: {
    paddingVertical: 22,
    paddingHorizontal: 18,
    backgroundColor: COLORS.primarySoft,
    borderTopWidth: 2,
    borderTopColor: COLORS.primaryBorder,
    alignItems: 'center',
  },
  footerBadges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, marginBottom: 12 },
  footerBadge: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark },
  legalLinksRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 12 },
  legalLinkTouch: { paddingVertical: 10, paddingHorizontal: 10, minHeight: 44, justifyContent: 'center' },
  legalLinkText: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark, textDecorationLine: 'underline' },
  legalDot: { color: COLORS.primaryDark, fontWeight: 'bold' },
  footerCredit: { alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(27,94,32,0.22)', width: '100%' },
  footerCreditLabel: { fontSize: 12, color: COLORS.primaryDark },
  footerCreditName: { fontSize: 15, fontWeight: 'bold', color: COLORS.primaryDark, marginTop: 2 },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 24,
  },
  modalEmoji: { fontSize: 44, textAlign: 'center', marginBottom: 6 },
  modalTitle: { fontSize: 21, fontWeight: 'bold', color: COLORS.primaryDark, textAlign: 'center', marginBottom: 6 },
  modalSub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 14 },
  fieldLabel: { fontSize: 14, fontWeight: 'bold', color: COLORS.primaryDark, marginTop: 10, marginBottom: 6 },
  avatarRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  avatarChoice: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.primarySoft,
  },
  avatarSelected: { borderColor: COLORS.primaryDark, backgroundColor: COLORS.primarySoft, borderWidth: 3 },
  avatarEmoji: { fontSize: 25 },
  input: {
    width: '100%',
    height: 48,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    borderWidth: 2,
    borderColor: COLORS.primaryBorder,
    color: COLORS.textPrimary,
  },
  inputError: { borderColor: COLORS.danger },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '700', marginTop: 4 },
  modalPrimaryBtn: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  modalPrimaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  modalFooterActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  guestLink: { color: COLORS.blueDark, fontWeight: '700', fontSize: 14 },
  cancelLink: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 14 },
  codeBox: {
    backgroundColor: '#161C24',
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
  },
  codeLine: {
    color: '#A5D6A7',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 22,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  modalHint: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 19 },
  modalCloseBtn: { alignItems: 'center', marginTop: 12, paddingVertical: 6 },
});

export default HomeScreen;
