import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { PwaState, getPwaState, subscribePwaState } from '../utils/pwa';
import { COLORS } from '../theme/colors';

/**
 * Reassuring offline status pill shown automatically when the user goes offline (Airplane Mode).
 */
export const PwaStatusBar: React.FC = () => {
  const [pwa, setPwa] = useState<PwaState>(() => getPwaState());

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    return subscribePwaState(setPwa);
  }, []);

  if (Platform.OS !== 'web' || !pwa.isOffline) return null;

  return (
    <View style={styles.bar} accessibilityRole="alert">
      <Text style={styles.text}>
        📡 Offline Mode Active — All 18 Games & Local Progress Continue Working!
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 2,
    borderColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});
