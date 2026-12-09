import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { COLORS } from '../theme/colors';

type NotFoundNavProp = StackNavigationProp<RootStackParamList, 'NotFound'>;

interface Props {
  navigation: NotFoundNavProp;
}

const NotFoundScreen: React.FC<Props> = ({ navigation }) => {
  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.container, Platform.OS === 'web' && styles.containerWeb]}
    >
      <View style={styles.card}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Error 404</Text>
        </View>
        <Text style={styles.emoji} accessibilityElementsHidden>
          🧭
        </Text>
        <Text style={styles.title}>Oops! Page Not Found</Text>
        <Text style={styles.description}>
          Looks like this learning trail wandered off the map. Let’s go back home and jump into one
          of our 18 offline games!
        </Text>

        <TouchableOpacity
          style={styles.primaryCta}
          onPress={() => navigation.navigate('Home')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Back to EduPlay Home"
        >
          <Text style={styles.primaryCtaText}>🏠 Back to Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryLink}
          onPress={() => navigation.navigate('GameSelect')}
          accessibilityRole="link"
          accessibilityLabel="Browse all 18 learning games"
        >
          <Text style={styles.secondaryLinkText}>Browse All 18 Games →</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  containerWeb: { minHeight: 0 },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.primaryBorder,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  badge: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
  },
  badgeText: { color: COLORS.surface, fontWeight: 'bold', fontSize: 13 },
  emoji: { fontSize: 64, marginBottom: 12 },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    textAlign: 'center',
    marginBottom: 10,
  },
  description: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 23,
    marginBottom: 24,
  },
  primaryCta: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 999,
    width: '100%',
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
  },
  primaryCtaText: { color: COLORS.surface, fontSize: 18, fontWeight: 'bold' },
  secondaryLink: { marginTop: 18, paddingVertical: 8, paddingHorizontal: 12 },
  secondaryLinkText: { color: COLORS.primaryDark, fontSize: 15, fontWeight: '700' },
});

export default NotFoundScreen;
