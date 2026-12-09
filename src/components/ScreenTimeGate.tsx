import React, { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { COLORS } from '../theme/colors';
import { ParentGateModal } from './ParentGateModal';

interface ScreenTimeGateProps {
  visible: boolean;
  onGrantExtraTime: () => void;
}

export const ScreenTimeGate: React.FC<ScreenTimeGateProps> = ({
  visible,
  onGrantExtraTime,
}) => {
  const navigation = useNavigation();
  const [showParentGate, setShowParentGate] = useState(false);

  if (!visible) return null;

  return (
    <>
      <Modal visible={visible && !showParentGate} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.emoji}>⏰</Text>
            <Text style={styles.title}>Time for a Break!</Text>
            <Text style={styles.desc}>
              Great job learning today! You’ve reached today’s daily screen time limit set in the
              Parent Dashboard.
            </Text>

            <TouchableOpacity
              style={styles.homeBtn}
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
            >
              <Text style={styles.homeBtnText}>🏠 Done for Today</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.parentBtn}
              onPress={() => setShowParentGate(true)}
              accessibilityRole="button"
            >
              <Text style={styles.parentBtnText}>🔐 Parent: Allow Extra Time</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ParentGateModal
        visible={showParentGate}
        title="Allow Extra Playtime"
        onSuccess={() => {
          setShowParentGate(false);
          onGrantExtraTime();
        }}
        onCancel={() => setShowParentGate(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.primaryBorder,
  },
  emoji: { fontSize: 64, marginBottom: 10 },
  title: { fontSize: 24, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 10, textAlign: 'center' },
  desc: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  homeBtn: {
    width: '100%',
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  homeBtnText: { color: COLORS.surface, fontSize: 16, fontWeight: 'bold' },
  parentBtn: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.blue,
  },
  parentBtnText: { color: COLORS.blueDark, fontSize: 14, fontWeight: '700' },
});
