import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { COLORS } from '../theme/colors';
import { getCookieConsent, setCookieConsent } from '../utils/analytics';

interface CookieBannerProps {
  onOpenPrivacy?: () => void;
}

/**
 * Privacy-first Cookie & Local Storage Consent Banner (Web).
 * Essential localStorage saves game progress offline; local analytics is optional & on-device only.
 */
export const CookieBanner: React.FC<CookieBannerProps> = ({ onOpenPrivacy }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const saved = getCookieConsent();
    if (!saved) {
      setVisible(true);
    }
  }, []);

  if (Platform.OS !== 'web' || !visible) return null;

  const choose = (level: 'all' | 'essential') => {
    setCookieConsent(level);
    setVisible(false);
  };

  return (
    <View style={styles.wrapper} accessibilityRole="summary" accessibilityLabel="Cookie and local storage preferences">
      <View style={styles.banner}>
        <View style={styles.textBlock}>
          <Text style={styles.title}>🍪 Kid-Safe Local Storage Notice</Text>
          <Text style={styles.desc}>
            EduPlay Offline uses local browser storage to save game progress and optional on-device
            learning analytics. Zero ads, zero third-party cookies.{' '}
            {onOpenPrivacy ? (
              <Text
                style={styles.link}
                onPress={onOpenPrivacy}
                accessibilityRole="link"
              >
                Privacy Policy
              </Text>
            ) : null}
          </Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => choose('essential')}
            accessibilityRole="button"
            accessibilityLabel="Accept essential storage only"
          >
            <Text style={styles.secondaryBtnText}>Essential Only</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => choose('all')}
            accessibilityRole="button"
            accessibilityLabel="Accept all local storage preferences"
          >
            <Text style={styles.primaryBtnText}>Accept All</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    alignItems: 'center',
    zIndex: 999,
  },
  banner: {
    width: '100%',
    maxWidth: 760,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 2,
    borderColor: COLORS.primaryDark,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  textBlock: { flex: 1, minWidth: 220 },
  title: { fontSize: 15, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 4 },
  desc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  link: { color: COLORS.blueDark, fontWeight: '700', textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  secondaryBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.primaryDark,
    backgroundColor: COLORS.surface,
    minHeight: 44,
    justifyContent: 'center',
  },
  secondaryBtnText: { color: COLORS.primaryDark, fontWeight: '700', fontSize: 13 },
  primaryBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
    minHeight: 44,
    justifyContent: 'center',
  },
  primaryBtnText: { color: COLORS.surface, fontWeight: '700', fontSize: 13 },
});
