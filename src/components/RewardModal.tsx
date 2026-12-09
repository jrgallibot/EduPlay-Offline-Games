import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS } from '../theme/colors';

interface RewardModalProps {
  visible: boolean;
  rewardName: string;
  rewardIcon: string;
  onClose: () => void;
}

export const RewardModal: React.FC<RewardModalProps> = ({
  visible,
  rewardName,
  rewardIcon,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>🎉 Reward Unlocked! 🎉</Text>
          <Text style={styles.icon} accessibilityElementsHidden>
            {rewardIcon}
          </Text>
          <Text style={styles.rewardName}>{rewardName}</Text>
          <TouchableOpacity
            style={styles.button}
            onPress={onClose}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Close reward notification"
          >
            <Text style={styles.buttonText}>Awesome!</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modal: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.gold,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.orangeDark,
    marginBottom: 16,
    textAlign: 'center',
  },
  icon: {
    fontSize: 76,
    marginBottom: 14,
  },
  rewardName: {
    fontSize: 19,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    marginBottom: 24,
    textAlign: 'center',
  },
  button: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 999,
    minHeight: 48,
    justifyContent: 'center',
  },
  buttonText: {
    color: COLORS.surface,
    fontSize: 16,
    fontWeight: 'bold',
  },
});
