import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { COLORS } from '../theme/colors';

interface GameGuideProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  icon: string;
  steps: Array<{
    emoji: string;
    text: string;
  }>;
  tips?: string[];
}

export const GameGuide: React.FC<GameGuideProps> = ({
  visible,
  onClose,
  title,
  icon,
  steps,
  tips,
}) => {
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.icon} accessibilityElementsHidden>
              {icon}
            </Text>
            <Text style={styles.title}>{title}</Text>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={true}>
            <Text style={styles.sectionTitle}>📖 How to Play</Text>

            {steps.map((step, index) => (
              <View key={index} style={styles.stepContainer}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{index + 1}</Text>
                </View>
                <View style={styles.stepContent}>
                  <Text style={styles.stepEmoji} accessibilityElementsHidden>
                    {step.emoji}
                  </Text>
                  <Text style={styles.stepText}>{step.text}</Text>
                </View>
              </View>
            ))}

            {tips && tips.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>💡 Helpful Tips</Text>
                {tips.map((tip, index) => (
                  <View key={index} style={styles.tipContainer}>
                    <Text style={styles.tipText}>✨ {tip}</Text>
                  </View>
                ))}
              </>
            )}
          </ScrollView>

          <TouchableOpacity
            style={styles.startButton}
            onPress={onClose}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Start playing ${title}`}
          >
            <Text style={styles.startButtonText}>🚀 Start Playing!</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    width: '100%',
    maxWidth: 480,
    maxHeight: '84%',
    padding: 20,
    borderWidth: 2,
    borderColor: COLORS.primarySoft,
  },
  header: {
    alignItems: 'center',
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.primary,
  },
  icon: {
    fontSize: 52,
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    textAlign: 'center',
  },
  content: {
    flexGrow: 0,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    marginTop: 10,
    marginBottom: 10,
  },
  stepContainer: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primaryDark,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  stepNumberText: {
    color: COLORS.surface,
    fontWeight: 'bold',
    fontSize: 14,
  },
  stepContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepEmoji: {
    fontSize: 24,
    marginRight: 10,
  },
  stepText: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textPrimary,
    lineHeight: 22,
  },
  tipContainer: {
    backgroundColor: COLORS.amberLight,
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.orange,
  },
  tipText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 21,
  },
  startButton: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
  },
  startButtonText: {
    color: COLORS.surface,
    fontSize: 18,
    fontWeight: 'bold',
  },
});
