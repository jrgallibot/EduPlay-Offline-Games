import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { COLORS } from '../theme/colors';
import { getSetting } from '../database/db';
import { hashPin } from '../utils/security';

interface ParentGateModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

/**
 * Kid-safe Parent Gate:
 * Uses custom 4-digit Parent PIN (if set in Parent Dashboard) or an adult multiplication challenge.
 */
export const ParentGateModal: React.FC<ParentGateModalProps> = ({
  visible,
  title = 'Parent Verification',
  subtitle,
  onSuccess,
  onCancel,
}) => {
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);

  const savedPinHash = getSetting('parent_pin_hash');
  const hasCustomPin = Boolean(savedPinHash);

  const challenge = useMemo(() => {
    const a = Math.floor(Math.random() * 5) + 6; // 6..10
    const b = Math.floor(Math.random() * 4) + 6; // 6..9
    return { a, b, product: a * b };
  }, [visible]);

  const handleVerify = () => {
    const clean = answer.trim();
    if (hasCustomPin) {
      if (hashPin(clean) === savedPinHash) {
        setAnswer('');
        setError(null);
        onSuccess();
      } else {
        setError('Incorrect Parent PIN. Please try again.');
      }
      return;
    }

    if (parseInt(clean, 10) === challenge.product) {
      setAnswer('');
      setError(null);
      onSuccess();
    } else {
      setError('Not quite right. Please solve the parent math check.');
    }
  };

  const handleClose = () => {
    setAnswer('');
    setError(null);
    onCancel();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.icon}>🔐</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>
            {subtitle ||
              (hasCustomPin
                ? 'Enter your 4-digit Parent PIN to continue.'
                : `For parents: What is ${challenge.a} × ${challenge.b}?`)}
          </Text>

          <TextInput
            style={styles.input}
            value={answer}
            onChangeText={(t) => {
              setAnswer(t.replace(/[^0-9]/g, ''));
              setError(null);
            }}
            placeholder={hasCustomPin ? '4-digit PIN' : 'Enter answer'}
            placeholderTextColor={COLORS.textMuted}
            keyboardType="number-pad"
            secureTextEntry={hasCustomPin}
            maxLength={hasCustomPin ? 4 : 3}
            onSubmitEditing={handleVerify}
            accessibilityLabel={hasCustomPin ? 'Parent PIN' : 'Parent verification answer'}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.buttons}>
            <TouchableOpacity style={styles.cancelBtn} onPress={handleClose} accessibilityRole="button">
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmBtn} onPress={handleVerify} accessibilityRole="button">
              <Text style={styles.confirmText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modal: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
  },
  icon: { fontSize: 44, marginBottom: 8 },
  title: { fontSize: 20, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 6, textAlign: 'center' },
  subtitle: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 16, lineHeight: 22 },
  input: {
    width: '100%',
    borderWidth: 2,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    padding: 14,
    fontSize: 20,
    textAlign: 'center',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '600', marginBottom: 10, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 6 },
  cancelBtn: {
    flex: 1,
    backgroundColor: COLORS.textSecondary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelText: { color: COLORS.surface, fontWeight: 'bold', fontSize: 15 },
  confirmBtn: {
    flex: 1,
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmText: { color: COLORS.surface, fontWeight: 'bold', fontSize: 15 },
});
