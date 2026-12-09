import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { ProgressBar } from '../components/ProgressBar';
import { useUserStore } from '../store/userStore';
import {
  getAllProgress,
  getSetting,
  setSetting,
  getDailyPlaytimeSeconds,
  resetAllGameProgress,
  updateUser,
  getUser,
  saveFeedbackSubmission,
  getFeedbackSubmissions,
  FeedbackSubmission,
} from '../database/db';
import { GameProgress } from '../store/progressStore';
import { setMusicEnabled } from '../utils/sound';
import {
  validateChildProfile,
  validateScreenTime,
  validateFeedbackForm,
  hashPin,
} from '../utils/security';
import { getAnalyticsSummary, resetAnalytics } from '../utils/analytics';
import { COLORS } from '../theme/colors';

type ParentNavProp = StackNavigationProp<RootStackParamList, 'ParentDashboard'>;

interface Props {
  navigation: ParentNavProp;
}

const GAME_NAMES: Record<string, string> = {
  math: 'Math Monsters',
  story: 'Story Builder',
  world: 'World Explorer',
  art: 'Art Detective',
  science: 'Science Lab',
  chef: 'Chef Fractions',
  code: 'Code Blocks',
  eco: 'Eco Guardians',
  music: 'Music Rhythm',
  logic: 'Logic Town',
  fruit: 'Fruit Finder',
  colorMatch: 'Color Match Parade',
  letterPop: 'Letter Pop Balloons',
  numberHop: 'Number Hop',
  animalSound: 'Animal Sound Match',
  memoryMatch: 'Memory Match',
  spellingBee: 'Spelling Bee',
  clockTime: 'Clock Time Master',
};

const AVATARS = ['🦊', '🐼', '🦁', '🐸', '🦄', '🤖'];

const ParentDashboard: React.FC<Props> = ({ navigation }) => {
  const { user, setUser } = useUserStore();
  const [progressData, setProgressData] = useState<GameProgress[]>([]);
  const [totalPlaytime, setTotalPlaytime] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [dailyUsedSeconds, setDailyUsedSeconds] = useState(0);
  const [analytics, setAnalytics] = useState(() => getAnalyticsSummary());

  // Settings state
  const [screenTimeLimit, setScreenTimeLimit] = useState(60);
  const [screenTimeDraft, setScreenTimeDraft] = useState('60');
  const [screenTimeError, setScreenTimeError] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState('normal');
  const [soundOn, setSoundOn] = useState(true);
  const [hasParentPin, setHasParentPin] = useState(false);

  // Modals & notifications
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showScreenTimeModal, setShowScreenTimeModal] = useState(false);
  const [showDifficultyModal, setShowDifficultyModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [reportText, setReportText] = useState('');

  // Profile editor state
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editAvatar, setEditAvatar] = useState('🦊');
  const [profileErrors, setProfileErrors] = useState<{ name?: string; age?: string }>({});

  // PIN modal state
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Feedback form with validation + spam protection
  const [fbName, setFbName] = useState('');
  const [fbEmail, setFbEmail] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [fbHoneypot, setFbHoneypot] = useState(''); // hidden anti-bot honeypot
  const [fbErrors, setFbErrors] = useState<{
    name?: string;
    email?: string;
    message?: string;
    form?: string;
  }>({});
  const [fbSuccess, setFbSuccess] = useState<string | null>(null);
  const [savedNotes, setSavedNotes] = useState<FeedbackSubmission[]>([]);
  const formLoadedAtRef = useRef<number>(Date.now());
  const lastFeedbackAtRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  useEffect(() => {
    loadData();
    const savedSound = getSetting('sound_enabled');
    setSoundOn(savedSound !== '0');
    const savedDiff = getSetting('difficulty');
    if (savedDiff === 'easy' || savedDiff === 'normal' || savedDiff === 'hard') {
      setDifficulty(savedDiff);
    }
    const savedLimit = parseInt(getSetting('screen_time_limit') || '60', 10);
    if (Number.isFinite(savedLimit) && savedLimit >= 15 && savedLimit <= 180) {
      setScreenTimeLimit(savedLimit);
      setScreenTimeDraft(String(savedLimit));
    }
    setHasParentPin(Boolean(getSetting('parent_pin_hash')));
    formLoadedAtRef.current = Date.now();
  }, []);

  const loadData = async () => {
    const data = (await getAllProgress()) as GameProgress[];
    const uniqueData = data.reduce((acc: GameProgress[], game: GameProgress) => {
      if (!acc.some((g) => g.game_key === game.game_key)) {
        acc.push(game);
      }
      return acc;
    }, []);

    setProgressData(uniqueData);
    setTotalPlaytime(
      uniqueData.reduce((sum: number, game: GameProgress) => sum + (game.playtime || 0), 0)
    );
    setTotalScore(
      uniqueData.reduce((sum: number, game: GameProgress) => sum + (game.score || 0), 0)
    );
    setDailyUsedSeconds(getDailyPlaytimeSeconds());
    setAnalytics(getAnalyticsSummary());
    setSavedNotes(await getFeedbackSubmissions());
  };

  const formatPlaytime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m`;
    return `${seconds}s`;
  };

  const handleSaveScreenTime = () => {
    const check = validateScreenTime(screenTimeDraft);
    if (!check.valid || !check.minutes) {
      setScreenTimeError(check.error || 'Invalid time');
      return;
    }
    setScreenTimeLimit(check.minutes);
    setSetting('screen_time_limit', String(check.minutes));
    setScreenTimeError(null);
    setShowScreenTimeModal(false);
    showToast(`Daily screen time limit set to ${check.minutes} minutes.`);
  };

  const handleSaveDifficulty = () => {
    setSetting('difficulty', difficulty);
    setShowDifficultyModal(false);
    showToast(`Game difficulty updated to ${difficulty}.`);
  };

  const openProfileEditor = () => {
    setEditName(user?.name || '');
    setEditAge(user?.age ? String(user.age) : '');
    setEditAvatar(user?.avatar || '🦊');
    setProfileErrors({});
    setShowProfileModal(true);
  };

  const handleSaveProfile = async () => {
    const res = validateChildProfile(editName, editAge);
    if (!res.valid || !res.name || !res.age) {
      setProfileErrors(res.errors);
      return;
    }
    await updateUser(res.name, res.age, editAvatar);
    const updated = await getUser();
    setUser(updated);
    setShowProfileModal(false);
    showToast('Child profile updated!');
  };

  const handleSavePin = () => {
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError('Please enter exactly 4 digits.');
      return;
    }
    setSetting('parent_pin_hash', hashPin(pinInput));
    setHasParentPin(true);
    setPinInput('');
    setPinError(null);
    setShowPinModal(false);
    showToast('4-digit Parent PIN enabled!');
  };

  const handleClearPin = () => {
    setSetting('parent_pin_hash', '');
    setHasParentPin(false);
    setPinInput('');
    setPinError(null);
    setShowPinModal(false);
    showToast('Parent PIN removed (math verification active).');
  };

  const handleOpenReport = () => {
    const completedCount = progressData.filter((g) => g.completed).length;
    const report = [
      'EduPlay Offline - Progress Report',
      `Generated: ${new Date().toLocaleString()}`,
      `Player: ${user?.name || 'Unknown'} (Age ${user?.age || '-'})`,
      `Total Score: ${totalScore}`,
      `Total Playtime: ${formatPlaytime(totalPlaytime)}`,
      `Today's Playtime: ${formatPlaytime(dailyUsedSeconds)} / ${screenTimeLimit}m limit`,
      `Games Mastered: ${completedCount}/18`,
      `Learning Accuracy: ${analytics.accuracy}% (${analytics.totalSessions} sessions)`,
      '',
      'Per-Game Progress:',
      ...progressData.map(
        (g) =>
          `- ${GAME_NAMES[g.game_key] || g.game_key}: Lvl ${g.level}, Score ${g.score}, Stars ${g.stars}/3, Time ${formatPlaytime(g.playtime || 0)}`
      ),
    ].join('\n');
    setReportText(report);
    setShowReportModal(true);
  };

  const handleCopyReport = async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(reportText);
        showToast('Report copied to clipboard!');
        return;
      } catch {}
    }
    showToast('Select and copy the text above.');
  };

  const handleConfirmReset = async () => {
    await resetAllGameProgress();
    resetAnalytics();
    setShowResetModal(false);
    await loadData();
    showToast('All game progress, trophies, and analytics reset.');
  };

  const handleSubmitFeedback = async () => {
    setFbSuccess(null);
    const result = validateFeedbackForm({
      name: fbName,
      email: fbEmail,
      message: fbMessage,
      honeypot: fbHoneypot,
      formLoadedAt: formLoadedAtRef.current,
      lastSubmittedAt: lastFeedbackAtRef.current,
    });

    if (!result.valid || !result.sanitized) {
      setFbErrors(result.errors);
      return;
    }

    await saveFeedbackSubmission(
      result.sanitized.name,
      result.sanitized.email,
      result.sanitized.message
    );
    lastFeedbackAtRef.current = Date.now();
    setFbName('');
    setFbEmail('');
    setFbMessage('');
    setFbHoneypot('');
    setFbErrors({});
    setFbSuccess('Saved locally! Thank you for your feedback.');
    setSavedNotes(await getFeedbackSubmissions());
  };

  const completedGamesCount = progressData.filter((g) => g.completed).length;

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.container, Platform.OS === 'web' && styles.containerWeb]}
    >
      <View style={[styles.scrollWrapper, Platform.OS === 'web' && styles.scrollWrapperWeb]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={true}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.title}>👨‍👩‍👧 Parent Dashboard</Text>
            {user && (
              <Text style={styles.subtitle}>
                {user.avatar || '🦊'} {user.name} (Age {user.age})
              </Text>
            )}
            <TouchableOpacity
              style={styles.refreshButton}
              onPress={loadData}
              accessibilityRole="button"
            >
              <Text style={styles.refreshButtonText}>🔄 Refresh Data</Text>
            </TouchableOpacity>
          </View>

          {toastMsg ? (
            <View style={styles.toastBox}>
              <Text style={styles.toastText}>✅ {toastMsg}</Text>
            </View>
          ) : null}

          <View style={styles.innerContainer}>
            {/* Summary Stats */}
            <View style={styles.statsContainer}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{totalScore}</Text>
                <Text style={styles.statLabel}>Total Score</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{formatPlaytime(totalPlaytime)}</Text>
                <Text style={styles.statLabel}>Playtime</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{completedGamesCount}/18</Text>
                <Text style={styles.statLabel}>Mastered</Text>
              </View>
            </View>

            {/* Privacy-First On-Device Learning Analytics */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>📈 Local Learning Analytics</Text>
              <View style={styles.analyticsCard}>
                <View style={styles.analyticsRow}>
                  <View style={styles.analyticsItem}>
                    <Text style={styles.analyticsVal}>{analytics.accuracy}%</Text>
                    <Text style={styles.analyticsLbl}>Accuracy</Text>
                  </View>
                  <View style={styles.analyticsItem}>
                    <Text style={styles.analyticsVal}>{analytics.totalSessions}</Text>
                    <Text style={styles.analyticsLbl}>Sessions</Text>
                  </View>
                  <View style={styles.analyticsItem}>
                    <Text style={styles.analyticsVal}>{analytics.streakDays}d</Text>
                    <Text style={styles.analyticsLbl}>Streak</Text>
                  </View>
                </View>

                <View style={styles.dailyLimitWrap}>
                  <Text style={styles.dailyLimitText}>
                    Today’s Screen Time: {formatPlaytime(dailyUsedSeconds)} / {screenTimeLimit}m
                  </Text>
                  <ProgressBar
                    progress={Math.min(1, dailyUsedSeconds / (screenTimeLimit * 60))}
                    color={COLORS.blue}
                    showPercentage={true}
                  />
                </View>

                {analytics.favoriteGameKey ? (
                  <Text style={styles.favGameText}>
                    ⭐ Most Played: {GAME_NAMES[analytics.favoriteGameKey] || analytics.favoriteGameKey} (
                    {analytics.favoriteGamePlays} sessions)
                  </Text>
                ) : (
                  <Text style={styles.favGameText}>
                    Start playing games to build on-device learning insights.
                  </Text>
                )}
              </View>
            </View>

            {/* Controls & Settings */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>⚙️ Parent Controls & Security</Text>

              <TouchableOpacity
                style={[
                  styles.settingButton,
                  {
                    backgroundColor: '#0F3D20',
                    borderColor: COLORS.accentGold,
                    borderWidth: 1.5,
                  },
                ]}
                onPress={() => navigation.navigate('VideoStudio', { verified: true })}
                accessibilityRole="button"
              >
                <Text style={[styles.settingText, { color: COLORS.accentGold }]}>
                  🎬 AI Video Studio — Walkthrough Generator
                </Text>
                <Text style={[styles.settingSubtext, { color: '#C8E6C9' }]}>
                  Auto-analyze EduPlay Offline, capture screens, synthesize narration & render HD MP4 tutorials
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.settingButton} onPress={openProfileEditor} accessibilityRole="button">
                <Text style={styles.settingText}>✏️ Edit Child Profile</Text>
                <Text style={styles.settingSubtext}>
                  {user ? `${user.avatar || '🦊'} ${user.name}, Age ${user.age}` : 'Set up profile'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingButton}
                onPress={() => {
                  setScreenTimeDraft(String(screenTimeLimit));
                  setScreenTimeError(null);
                  setShowScreenTimeModal(true);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.settingText}>⏰ Daily Screen Time Limit</Text>
                <Text style={styles.settingSubtext}>Enforced at {screenTimeLimit} minutes / day</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingButton}
                onPress={() => setShowDifficultyModal(true)}
                accessibilityRole="button"
              >
                <Text style={styles.settingText}>🎯 Adjust Difficulty</Text>
                <Text style={styles.settingSubtext}>Current: {difficulty.toUpperCase()}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingButton}
                onPress={() => {
                  const next = !soundOn;
                  setSoundOn(next);
                  setMusicEnabled(next);
                  showToast(next ? 'Game sounds enabled.' : 'Game sounds muted.');
                }}
                accessibilityRole="button"
              >
                <Text style={styles.settingText}>🔊 Game Sounds</Text>
                <Text style={styles.settingSubtext}>
                  {soundOn ? 'On — tap to mute' : 'Off — tap to enable'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingButton}
                onPress={() => {
                  setPinInput('');
                  setPinError(null);
                  setShowPinModal(true);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.settingText}>🔐 Parent PIN Lock</Text>
                <Text style={styles.settingSubtext}>
                  {hasParentPin ? 'Custom 4-digit PIN active' : 'Using default adult math check'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.settingButton} onPress={handleOpenReport} accessibilityRole="button">
                <Text style={styles.settingText}>📊 Export Progress Report</Text>
                <Text style={styles.settingSubtext}>View or copy full learning summary</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.settingButton, styles.dangerButton]}
                onPress={() => setShowResetModal(true)}
                accessibilityRole="button"
              >
                <Text style={[styles.settingText, styles.dangerText]}>🗑️ Reset All Progress</Text>
                <Text style={styles.settingSubtext}>Clears levels, stars, trophies & analytics</Text>
              </TouchableOpacity>
            </View>

            {/* Per-Game Progress */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🎮 Per-Game Progress</Text>
              {progressData.map((game) => (
                <View key={game.game_key} style={styles.gameProgress}>
                  <View style={styles.gameHeader}>
                    <Text style={styles.gameName}>
                      {GAME_NAMES[game.game_key] || game.game_key}
                    </Text>
                    <Text style={styles.gameLevel}>Level {game.level}</Text>
                  </View>
                  <ProgressBar
                    progress={game.completed ? Math.min(1, Math.max(0.25, game.level / 5)) : 0.1}
                    showPercentage={false}
                  />
                  <Text style={styles.gameStatText}>
                    Score: {game.score} • Stars: {game.stars}/3 • Time:{' '}
                    {formatPlaytime(game.playtime || 0)}
                  </Text>
                </View>
              ))}
            </View>

            {/* Parent Feedback Form (with Validation + Spam Protection) */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>💬 Parent Notes & Feedback</Text>
              <View style={styles.feedbackCard}>
                <Text style={styles.feedbackIntro}>
                  Save learning observations or app suggestions locally. Protected by input
                  validation and anti-spam checks.
                </Text>

                {/* Hidden Honeypot Input for Spam Protection */}
                <View style={styles.honeypot} accessible={false} importantForAccessibility="no-hide-descendants">
                  <TextInput
                    value={fbHoneypot}
                    onChangeText={setFbHoneypot}
                    placeholder="Leave blank"
                    autoComplete="off"
                  />
                </View>

                <Text style={styles.fieldLabel}>Parent Name *</Text>
                <TextInput
                  style={[styles.input, fbErrors.name && styles.inputError]}
                  value={fbName}
                  onChangeText={(t) => {
                    setFbName(t);
                    setFbErrors((e) => ({ ...e, name: undefined, form: undefined }));
                  }}
                  placeholder="Your name"
                  placeholderTextColor={COLORS.textMuted}
                  maxLength={50}
                />
                {fbErrors.name ? <Text style={styles.errorText}>{fbErrors.name}</Text> : null}

                <Text style={styles.fieldLabel}>Email (optional)</Text>
                <TextInput
                  style={[styles.input, fbErrors.email && styles.inputError]}
                  value={fbEmail}
                  onChangeText={(t) => {
                    setFbEmail(t);
                    setFbErrors((e) => ({ ...e, email: undefined }));
                  }}
                  placeholder="parent@example.com"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  maxLength={100}
                />
                {fbErrors.email ? <Text style={styles.errorText}>{fbErrors.email}</Text> : null}

                <Text style={styles.fieldLabel}>Feedback or Observation *</Text>
                <TextInput
                  style={[styles.input, styles.textArea, fbErrors.message && styles.inputError]}
                  value={fbMessage}
                  onChangeText={(t) => {
                    setFbMessage(t);
                    setFbErrors((e) => ({ ...e, message: undefined, form: undefined }));
                  }}
                  placeholder="Share how your child is learning or suggest a feature (min 10 chars)..."
                  placeholderTextColor={COLORS.textMuted}
                  multiline
                  numberOfLines={3}
                  maxLength={500}
                />
                {fbErrors.message ? <Text style={styles.errorText}>{fbErrors.message}</Text> : null}
                {fbErrors.form ? <Text style={styles.errorText}>{fbErrors.form}</Text> : null}
                {fbSuccess ? <Text style={styles.successText}>{fbSuccess}</Text> : null}

                <TouchableOpacity
                  style={styles.submitFeedbackBtn}
                  onPress={handleSubmitFeedback}
                  accessibilityRole="button"
                >
                  <Text style={styles.submitFeedbackText}>Save Note</Text>
                </TouchableOpacity>

                {savedNotes.length > 0 && (
                  <View style={styles.notesList}>
                    <Text style={styles.notesHeader}>Recent Saved Notes ({savedNotes.length})</Text>
                    {savedNotes.slice(0, 3).map((note, idx) => (
                      <View key={note.id ?? idx} style={styles.noteItem}>
                        <Text style={styles.noteMeta}>
                          {note.name} • {new Date(note.created_at).toLocaleDateString()}
                        </Text>
                        <Text style={styles.noteBody}>{note.message}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>

            {/* Legal Links */}
            <View style={styles.legalSection}>
              <TouchableOpacity
                onPress={() => navigation.navigate('PrivacyPolicy')}
                accessibilityRole="link"
              >
                <Text style={styles.legalLink}>🔒 Privacy Policy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate('Terms')}
                accessibilityRole="link"
              >
                <Text style={styles.legalLink}>📄 Terms of Service</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>

      {/* Screen Time Modal */}
      <Modal visible={showScreenTimeModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Set Daily Screen Time</Text>
            <Text style={styles.modalSubtitle}>Enter a whole number between 15 and 180 minutes</Text>
            <TextInput
              style={styles.modalInput}
              value={screenTimeDraft}
              onChangeText={(t) => {
                setScreenTimeDraft(t.replace(/[^0-9]/g, ''));
                setScreenTimeError(null);
              }}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="60"
              placeholderTextColor={COLORS.textMuted}
            />
            {screenTimeError ? <Text style={styles.errorText}>{screenTimeError}</Text> : null}
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowScreenTimeModal(false)}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveScreenTime}
              >
                <Text style={styles.modalButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Difficulty Modal */}
      <Modal visible={showDifficultyModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Adjust Difficulty</Text>
            <Text style={styles.modalSubtitle}>
              Easy: gentle numbers, fewer choices, auto-hints & slower pace for young kids. All
              modes support infinite leveling!
            </Text>
            <View style={styles.difficultyOptions}>
              {['easy', 'normal', 'hard'].map((diff) => (
                <TouchableOpacity
                  key={diff}
                  style={[
                    styles.difficultyOption,
                    difficulty === diff && styles.difficultyOptionSelected,
                  ]}
                  onPress={() => setDifficulty(diff)}
                >
                  <Text
                    style={[
                      styles.difficultyOptionText,
                      difficulty === diff && styles.difficultyOptionTextSelected,
                    ]}
                  >
                    {diff.charAt(0).toUpperCase() + diff.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowDifficultyModal(false)}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveDifficulty}
              >
                <Text style={styles.modalButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal visible={showProfileModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Child Profile</Text>
            <View style={styles.avatarRow}>
              {AVATARS.map((av) => (
                <TouchableOpacity
                  key={av}
                  style={[styles.avatarChip, editAvatar === av && styles.avatarChipActive]}
                  onPress={() => setEditAvatar(av)}
                >
                  <Text style={styles.avatarEmoji}>{av}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.modalInput, { textAlign: 'left' }]}
              value={editName}
              onChangeText={setEditName}
              placeholder="Child's name"
              placeholderTextColor={COLORS.textMuted}
              maxLength={30}
            />
            {profileErrors.name ? <Text style={styles.errorText}>{profileErrors.name}</Text> : null}
            <TextInput
              style={styles.modalInput}
              value={editAge}
              onChangeText={(t) => setEditAge(t.replace(/[^0-9]/g, ''))}
              placeholder="Age (3–12)"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
              maxLength={2}
            />
            {profileErrors.age ? <Text style={styles.errorText}>{profileErrors.age}</Text> : null}
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowProfileModal(false)}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveProfile}
              >
                <Text style={styles.modalButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Parent PIN Modal */}
      <Modal visible={showPinModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Parent PIN Security</Text>
            <Text style={styles.modalSubtitle}>
              Set a 4-digit PIN (stored hashed locally) to lock Parent Controls.
            </Text>
            <TextInput
              style={styles.modalInput}
              value={pinInput}
              onChangeText={(t) => {
                setPinInput(t.replace(/[^0-9]/g, ''));
                setPinError(null);
              }}
              placeholder="4-digit PIN"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={4}
            />
            {pinError ? <Text style={styles.errorText}>{pinError}</Text> : null}
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowPinModal(false)}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSavePin}
              >
                <Text style={styles.modalButtonText}>Set PIN</Text>
              </TouchableOpacity>
            </View>
            {hasParentPin && (
              <TouchableOpacity style={styles.clearPinBtn} onPress={handleClearPin}>
                <Text style={styles.clearPinText}>Remove Custom PIN</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>

      {/* Export Report Modal */}
      <Modal visible={showReportModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>📊 Progress Report</Text>
            <ScrollView style={styles.reportScroll}>
              <Text selectable style={styles.reportBody}>
                {reportText}
              </Text>
            </ScrollView>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleCopyReport}
              >
                <Text style={styles.modalButtonText}>Copy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowReportModal(false)}
              >
                <Text style={styles.modalButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reset Progress Confirmation Modal */}
      <Modal visible={showResetModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Reset All Progress?</Text>
            <Text style={styles.modalSubtitle}>
              This will permanently reset all 18 games, stars, trophies, and local analytics.
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowResetModal(false)}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.dangerConfirmButton]}
                onPress={handleConfirmReset}
              >
                <Text style={styles.modalButtonText}>Reset</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundAlt },
  containerWeb: { minHeight: 0 },
  scrollWrapper: { flex: 1 },
  scrollWrapperWeb: { minHeight: 0, overflow: 'hidden' },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 56 },
  innerContainer: { width: '100%', maxWidth: 740, alignSelf: 'center' },
  header: { padding: 20, backgroundColor: COLORS.blueDark, alignItems: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF', textAlign: 'center' },
  subtitle: { fontSize: 15, color: '#E3F2FD', textAlign: 'center', marginTop: 4 },
  refreshButton: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
  },
  refreshButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },
  toastBox: {
    margin: 14,
    backgroundColor: COLORS.primaryLight,
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.primary,
    maxWidth: 700,
    width: '92%',
    alignSelf: 'center',
  },
  toastText: { color: COLORS.primaryDark, fontWeight: 'bold', textAlign: 'center', fontSize: 14 },
  statsContainer: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, gap: 10 },
  statBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statValue: { fontSize: 22, fontWeight: 'bold', color: COLORS.primaryDark },
  statLabel: { fontSize: 12, color: COLORS.textMuted, marginTop: 4, fontWeight: '600' },
  section: { paddingHorizontal: 16, paddingVertical: 10 },
  sectionTitle: { fontSize: 19, fontWeight: 'bold', color: COLORS.textPrimary, marginBottom: 12 },
  analyticsCard: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  analyticsRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 14 },
  analyticsItem: { alignItems: 'center' },
  analyticsVal: { fontSize: 22, fontWeight: 'bold', color: COLORS.blueDark },
  analyticsLbl: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  dailyLimitWrap: { marginBottom: 10 },
  dailyLimitText: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 6 },
  favGameText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600', marginTop: 4 },
  settingButton: {
    backgroundColor: COLORS.surface,
    padding: 15,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  settingText: { fontSize: 16, color: COLORS.textPrimary, fontWeight: 'bold' },
  settingSubtext: { fontSize: 13, color: COLORS.textMuted, marginTop: 3 },
  dangerButton: { borderWidth: 2, borderColor: COLORS.danger },
  dangerText: { color: COLORS.danger },
  gameProgress: {
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gameHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  gameName: { fontSize: 15, fontWeight: 'bold', color: COLORS.textPrimary },
  gameLevel: { fontSize: 14, fontWeight: '700', color: COLORS.primaryDark },
  gameStatText: { fontSize: 13, color: COLORS.textMuted, marginTop: 6, fontWeight: '500' },
  feedbackCard: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  feedbackIntro: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 12, lineHeight: 19 },
  honeypot: { position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 },
  fieldLabel: { fontSize: 14, fontWeight: 'bold', color: COLORS.textPrimary, marginTop: 8, marginBottom: 4 },
  input: {
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
  },
  textArea: { minHeight: 82, textAlignVertical: 'top' },
  inputError: { borderColor: COLORS.danger },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '600', marginTop: 4 },
  successText: { color: COLORS.primaryDark, fontSize: 14, fontWeight: 'bold', marginTop: 8 },
  submitFeedbackBtn: {
    marginTop: 14,
    backgroundColor: COLORS.blueDark,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitFeedbackText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  notesList: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.border },
  notesHeader: { fontSize: 14, fontWeight: 'bold', color: COLORS.textPrimary, marginBottom: 8 },
  noteItem: { backgroundColor: COLORS.backgroundAlt, padding: 10, borderRadius: 10, marginBottom: 8 },
  noteMeta: { fontSize: 12, fontWeight: 'bold', color: COLORS.textSecondary, marginBottom: 2 },
  noteBody: { fontSize: 13, color: COLORS.textPrimary },
  legalSection: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 18,
  },
  legalLink: { fontSize: 14, fontWeight: '700', color: COLORS.blueDark, textDecorationLine: 'underline' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 22,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.textPrimary, marginBottom: 8, textAlign: 'center' },
  modalSubtitle: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 14, textAlign: 'center', lineHeight: 20 },
  modalInput: {
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 13,
    fontSize: 17,
    textAlign: 'center',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  modalButtons: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalButton: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  cancelButton: { backgroundColor: COLORS.textSecondary },
  saveButton: { backgroundColor: COLORS.primaryDark },
  dangerConfirmButton: { backgroundColor: COLORS.danger },
  modalButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  difficultyOptions: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 14 },
  difficultyOption: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  difficultyOptionSelected: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  difficultyOptionText: { fontSize: 15, color: COLORS.textPrimary, fontWeight: 'bold' },
  difficultyOptionTextSelected: { color: '#FFFFFF' },
  avatarRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  avatarChip: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.backgroundAlt,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  avatarChipActive: { borderColor: COLORS.primaryDark, backgroundColor: COLORS.primaryLight },
  avatarEmoji: { fontSize: 24 },
  clearPinBtn: { marginTop: 12, alignItems: 'center', padding: 8 },
  clearPinText: { color: COLORS.danger, fontSize: 14, fontWeight: '700' },
  reportScroll: {
    maxHeight: 280,
    backgroundColor: COLORS.backgroundAlt,
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  reportBody: { fontSize: 13, color: COLORS.textPrimary, lineHeight: 20 },
});

export default ParentDashboard;
