import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { getCookieConsent, setCookieConsent, ConsentLevel } from '../utils/analytics';

const PrivacyPolicyScreen: React.FC = () => {
  const [consent, setConsent] = useState<ConsentLevel>(() => getCookieConsent());
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleUpdateConsent = (choice: 'all' | 'essential') => {
    setCookieConsent(choice);
    setConsent(choice);
    setSavedMsg(
      choice === 'all'
        ? 'Preferences saved: Essential Storage + Local Learning Analytics enabled.'
        : 'Preferences saved: Essential Storage only (local analytics disabled).'
    );
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.container, Platform.OS === 'web' && styles.containerWeb]}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={true}
      >
        <View style={styles.card}>
          <Text style={styles.badge}>Children’s Privacy First</Text>
          <Text style={styles.title}>Privacy Policy</Text>
          <Text style={styles.updated}>Effective Date: December 9, 2026 • Version 1.1.0</Text>

          <Text style={styles.heading}>1. 100% Offline & Local-Only Data</Text>
          <Text style={styles.body}>
            EduPlay Offline is designed specifically for children aged 3–12 and their families. All
            game progress, scores, unlocked trophies, child display name, age, and parent settings
            are stored exclusively on your device (SQLite on Android/iOS and browser localStorage on
            Web). We never upload, sell, or share your child’s data with any external server or
            third party.
          </Text>

          <Text style={styles.heading}>2. Zero Ads & Zero Third-Party Trackers</Text>
          <Text style={styles.body}>
            EduPlay Offline contains no advertisements, no in-app purchases, no social media SDKs,
            no behavioral tracking, and no third-party advertising cookies. No API keys or external
            tracking scripts are embedded in the app.
          </Text>

          <Text style={styles.heading}>3. Cookies & Local Storage Preferences</Text>
          <Text style={styles.body}>
            On the Web version, we use browser localStorage (similar to essential cookies) strictly
            to save your child’s game levels, audio settings, and screen time limit. Optional
            on-device learning analytics (session counts, accuracy, and favorite games) are kept
            entirely inside your browser and can be turned off at any time below.
          </Text>

          <View style={styles.consentBox}>
            <Text style={styles.consentTitle}>Your Storage & Analytics Preference</Text>
            <Text style={styles.consentStatus}>
              Current setting:{' '}
              {consent === 'essential'
                ? 'Essential Storage Only'
                : 'Essential Storage + On-Device Learning Analytics'}
            </Text>
            <View style={styles.consentButtons}>
              <TouchableOpacity
                style={[
                  styles.consentBtn,
                  consent !== 'essential' && styles.consentBtnActive,
                ]}
                onPress={() => handleUpdateConsent('all')}
                accessibilityRole="button"
                accessibilityLabel="Enable Essential Storage and Local Analytics"
              >
                <Text
                  style={[
                    styles.consentBtnText,
                    consent !== 'essential' && styles.consentBtnTextActive,
                  ]}
                >
                  Essential + Local Analytics
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.consentBtn,
                  consent === 'essential' && styles.consentBtnActive,
                ]}
                onPress={() => handleUpdateConsent('essential')}
                accessibilityRole="button"
                accessibilityLabel="Use Essential Storage Only"
              >
                <Text
                  style={[
                    styles.consentBtnText,
                    consent === 'essential' && styles.consentBtnTextActive,
                  ]}
                >
                  Essential Only
                </Text>
              </TouchableOpacity>
            </View>
            {savedMsg ? <Text style={styles.savedMsg}>{savedMsg}</Text> : null}
          </View>

          <Text style={styles.heading}>4. COPPA & GDPR-K Compliance</Text>
          <Text style={styles.body}>
            Because we do not collect, transmit, or store personal data on remote servers, parents
            retain complete physical control over all local records. Parents can view, export, edit,
            or permanently erase all stored data anytime from the Parent Dashboard.
          </Text>

          <Text style={styles.heading}>5. Device Permissions</Text>
          <Text style={styles.body}>
            EduPlay Offline requests no camera, microphone, location, contacts, or background
            internet permissions. Audio playback and text-to-speech run locally on the device.
          </Text>

          <Text style={styles.heading}>6. Contact & Developer</Text>
          <Text style={styles.body}>
            EduPlay Offline is developed by Russel Gallibot for educational use. Parents can leave
            feedback notes inside the Parent Dashboard or contact the developer via the official
            project repository.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  containerWeb: { minHeight: 0 },
  scrollView: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 40, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 720,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 24,
    borderWidth: 2,
    borderColor: COLORS.primarySoft,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    color: COLORS.primaryDark,
    fontWeight: '700',
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 10,
  },
  title: { fontSize: 28, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 4 },
  updated: { fontSize: 13, color: COLORS.textMuted, marginBottom: 18 },
  heading: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    marginTop: 18,
    marginBottom: 8,
  },
  body: { fontSize: 15, color: COLORS.textPrimary, lineHeight: 24 },
  consentBox: {
    marginTop: 14,
    backgroundColor: COLORS.background,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  consentTitle: { fontSize: 15, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 4 },
  consentStatus: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 12 },
  consentButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  consentBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surface,
  },
  consentBtnActive: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  consentBtnText: { color: COLORS.primaryDark, fontWeight: '700', fontSize: 13 },
  consentBtnTextActive: { color: COLORS.surface },
  savedMsg: { marginTop: 10, fontSize: 13, fontWeight: '600', color: COLORS.primaryDark },
});

export default PrivacyPolicyScreen;
