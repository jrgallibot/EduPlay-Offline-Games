import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';

const TermsScreen: React.FC = () => {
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
          <Text style={styles.badge}>Family & Classroom Friendly</Text>
          <Text style={styles.title}>Terms of Service</Text>
          <Text style={styles.updated}>Effective Date: December 9, 2026 • Version 1.1.0</Text>

          <Text style={styles.heading}>1. Acceptance of Terms</Text>
          <Text style={styles.body}>
            By using EduPlay Offline on mobile or web, you (as a parent, legal guardian, or
            educator supervising a child aged 3–12) agree to these Terms of Service.
          </Text>

          <Text style={styles.heading}>2. Educational License</Text>
          <Text style={styles.body}>
            EduPlay Offline is provided for personal, home, and classroom educational use. All 18
            mini-games are designed to reinforce age-appropriate skills in math, literacy, spelling,
            time-telling, memory, geography, science, logic, music, and early childhood recognition.
          </Text>

          <Text style={styles.heading}>3. Parental Supervision & Controls</Text>
          <Text style={styles.body}>
            Parents and guardians are responsible for setting appropriate daily screen time limits
            and difficulty levels using the Parent Dashboard. Optional Parent PIN and math gate
            features help prevent unauthorized changes to settings or progress resets.
          </Text>

          <Text style={styles.heading}>4. Local Data Responsibility</Text>
          <Text style={styles.body}>
            Because EduPlay Offline runs 100% offline with local storage, clearing browser cache,
            uninstalling the app, or pressing “Reset All Progress” will permanently delete locally
            saved scores and trophies. Parents may export text progress reports anytime from the
            Parent Dashboard.
          </Text>

          <Text style={styles.heading}>5. Security & Safe Use</Text>
          <Text style={styles.body}>
            Web deployments enforce HTTPS transport security and strict input sanitization. Users
            must not attempt to tamper with, reverse-engineer, or abuse application forms or local
            storage.
          </Text>

          <Text style={styles.heading}>6. Disclaimer of Warranty</Text>
          <Text style={styles.body}>
            EduPlay Offline is provided “as is” for educational enjoyment without warranties of any
            kind. Content is supplementary to formal school instruction.
          </Text>

          <Text style={styles.heading}>7. Attribution</Text>
          <Text style={styles.body}>
            EduPlay Offline © 2026 Developed by Russel Gallibot. All rights reserved.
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
    backgroundColor: COLORS.blueLight,
    color: COLORS.blueDark,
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
});

export default TermsScreen;
