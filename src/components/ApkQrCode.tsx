import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Platform,
  Modal,
} from 'react-native';
import QRCode from 'qrcode';
import { ApkReleaseInfo } from '../config/release';
import { COLORS } from '../theme/colors';

interface ApkQrCodeProps {
  release: ApkReleaseInfo;
  size?: number;
  compact?: boolean;
}

/**
 * Resolves a phone-scannable download URL:
 * - On production web domains: uses window.location.origin + release.apkUrl
 * - On localhost/127.0.0.1: automatically swaps in the PC's Wi-Fi LAN IP so phones on the same Wi-Fi can scan & download!
 */
export function resolveScannableApkUrl(
  release: ApkReleaseInfo,
  customHost?: string
): { url: string; isLocalLan: boolean } {
  if (/^https?:\/\//i.test(release.apkUrl)) {
    return { url: release.apkUrl, isLocalLan: false };
  }

  const cleanPath = release.apkUrl.startsWith('/') ? release.apkUrl : `/${release.apkUrl}`;

  if (customHost && customHost.trim()) {
    const trimmed = customHost.trim().replace(/\/+$/, '');
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
    return { url: `${withProto}${cleanPath}`, isLocalLan: true };
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const { protocol, hostname, port, origin } = window.location;
    const isLoopback =
      hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
    if (isLoopback && release.localLanIp) {
      const portSuffix = port ? `:${port}` : '';
      return {
        url: `${protocol}//${release.localLanIp}${portSuffix}${cleanPath}`,
        isLocalLan: true,
      };
    }
    return { url: `${origin}${cleanPath}`, isLocalLan: isLoopback };
  }

  if (release.localLanIp) {
    return { url: `http://${release.localLanIp}:8081${cleanPath}`, isLocalLan: true };
  }

  return { url: `https://eduplay-offline.app${cleanPath}`, isLocalLan: false };
}

interface QrVisualProps {
  value: string;
  size: number;
}

const QrVisual: React.FC<QrVisualProps> = ({ value, size }) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  // Web: generate crisp PNG data URI 100% locally in browser (zero external requests)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let cancelled = false;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((uri) => {
        if (!cancelled) setDataUrl(uri);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  // Native fallback: pure React Native View matrix (zero SVG/canvas dependency)
  const nativeMatrix = useMemo(() => {
    if (Platform.OS === 'web') return null;
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const count = qr.modules.size;
      const rows: boolean[][] = [];
      for (let r = 0; r < count; r++) {
        const row: boolean[] = [];
        for (let c = 0; c < count; c++) {
          row.push(Boolean(qr.modules.get(r, c)));
        }
        rows.push(row);
      }
      return { count, rows };
    } catch {
      return null;
    }
  }, [value]);

  if (Platform.OS === 'web') {
    if (!dataUrl) {
      return <View style={[styles.qrPlaceholder, { width: size, height: size }]} />;
    }
    return (
      <Image
        source={{ uri: dataUrl }}
        style={{ width: size, height: size, borderRadius: 8 }}
        resizeMode="contain"
        accessible={true}
        accessibilityLabel={`QR code to download EduPlay Offline APK from ${value}`}
        alt={`QR code to download EduPlay Offline APK from ${value}`}
      />
    );
  }

  if (!nativeMatrix) {
    return <View style={[styles.qrPlaceholder, { width: size, height: size }]} />;
  }

  const cellSize = Math.floor((size - 16) / nativeMatrix.count);
  const gridPx = cellSize * nativeMatrix.count;

  return (
    <View
      style={[
        styles.nativeQrWrap,
        { width: gridPx + 16, height: gridPx + 16 },
      ]}
      accessible={true}
      accessibilityLabel={`QR code to download EduPlay Offline APK from ${value}`}
    >
      {nativeMatrix.rows.map((row, rIdx) => (
        <View key={rIdx} style={{ flexDirection: 'row' }}>
          {row.map((dark, cIdx) => (
            <View
              key={cIdx}
              style={{
                width: cellSize,
                height: cellSize,
                backgroundColor: dark ? '#000000' : '#FFFFFF',
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
};

export const ApkQrCode: React.FC<ApkQrCodeProps> = ({
  release,
  size = 168,
  compact = false,
}) => {
  const [customHost, setCustomHost] = useState('');
  const [editingHost, setEditingHost] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showLargeModal, setShowLargeModal] = useState(false);

  const { url, isLocalLan } = useMemo(
    () => resolveScannableApkUrl(release, customHost),
    [release, customHost]
  );

  const handleCopyLink = async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch {}
    }
  };

  if (compact) {
    return (
      <View style={styles.compactCard}>
        <TouchableOpacity
          style={styles.compactQrBox}
          onPress={() => setShowLargeModal(true)}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel="Scan QR code to directly download EduPlay Offline APK"
        >
          <QrVisual value={url} size={size} />
        </TouchableOpacity>
        <View style={styles.compactInfo}>
          <Text style={styles.compactTitle}>📱 Scan to Download APK Directly</Text>
          <Text style={styles.compactSub}>
            Point your Android camera at this QR code to download v{release.version} (
            {release.fileSizeLabel}) directly — tap QR to enlarge!
          </Text>
        </View>

        <Modal
          visible={showLargeModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowLargeModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>📱 Scan to Direct Download APK</Text>
              <Text style={styles.modalSub}>
                EduPlay Offline v{release.version} ({release.fileSizeLabel})
              </Text>
              <View style={styles.largeQrFrame}>
                <QrVisual value={url} size={260} />
              </View>
              <Text style={styles.modalTip}>
                Keep your Android phone on the same Wi-Fi network as this computer to start the
                direct APK download immediately.
              </Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setShowLargeModal(false)}
                accessibilityRole="button"
              >
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>📱 Scan QR Code on Android</Text>
      <Text style={styles.subheading}>
        {isLocalLan
          ? 'Connect your phone to the same Wi-Fi, then point your camera here to download the APK:'
          : 'Point your Android camera here to download the updated APK directly:'}
      </Text>

      <TouchableOpacity
        style={styles.qrFrame}
        onPress={() => setShowLargeModal(true)}
        activeOpacity={0.9}
        accessibilityRole="button"
        accessibilityLabel="Tap to enlarge APK download QR code"
      >
        <QrVisual value={url} size={size} />
        <Text style={styles.tapZoomHint}>🔍 Tap QR to enlarge</Text>
      </TouchableOpacity>

      <View style={styles.actionRow}>
        {Platform.OS === 'web' && (
          <TouchableOpacity style={styles.miniBtn} onPress={handleCopyLink} accessibilityRole="button">
            <Text style={styles.miniBtnText}>{copied ? '✅ Copied!' : '📋 Copy Link'}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.miniBtn}
          onPress={() => setEditingHost((e) => !e)}
          accessibilityRole="button"
        >
          <Text style={styles.miniBtnText}>
            {editingHost ? 'Done' : '🌐 Change IP/Host'}
          </Text>
        </TouchableOpacity>
      </View>

      {editingHost && (
        <View style={styles.hostEditBox}>
          <Text style={styles.hostLabel}>Custom LAN IP / Host (e.g. 192.168.1.10:8081):</Text>
          <TextInput
            style={styles.hostInput}
            value={customHost}
            onChangeText={setCustomHost}
            placeholder={release.localLanIp ? `${release.localLanIp}:8081` : '192.168.1.10:8081'}
            placeholderTextColor="#90A4AE"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      )}

      {/* Large Full-Size Scannable QR Modal */}
      <Modal
        visible={showLargeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLargeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>📱 Scan to Download APK</Text>
            <Text style={styles.modalSub}>
              EduPlay Offline v{release.version} ({release.fileSizeLabel})
            </Text>
            <View style={styles.largeQrFrame}>
              <QrVisual value={url} size={260} />
            </View>
            <Text style={styles.modalTip}>
              Tip: Ensure your Android phone is on the same Wi-Fi network as this computer when
              scanning from localhost.
            </Text>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setShowLargeModal(false)}
              accessibilityRole="button"
            >
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  compactCard: {
    width: '100%',
    maxWidth: 440,
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 18,
    padding: 12,
    borderWidth: 2,
    borderColor: COLORS.gold,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  compactQrBox: {
    backgroundColor: '#FFFFFF',
    padding: 6,
    borderRadius: 12,
  },
  compactInfo: { flex: 1 },
  compactTitle: { color: COLORS.gold, fontSize: 14, fontWeight: 'bold', marginBottom: 4 },
  compactSub: { color: '#E8F5E9', fontSize: 12, lineHeight: 17, marginBottom: 4 },
  compactUrl: {
    color: '#FFFFFF',
    fontSize: 10,
    opacity: 0.9,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  container: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    marginBottom: 14,
  },
  heading: { color: COLORS.gold, fontSize: 15, fontWeight: 'bold', marginBottom: 4, textAlign: 'center' },
  subheading: { color: '#C8E6C9', fontSize: 12, textAlign: 'center', lineHeight: 18, marginBottom: 12 },
  qrFrame: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.gold,
    marginBottom: 10,
  },
  qrPlaceholder: { backgroundColor: '#ECEFF1', borderRadius: 8 },
  nativeQrWrap: { backgroundColor: '#FFFFFF', padding: 8, borderRadius: 8 },
  tapZoomHint: { color: COLORS.primaryDark, fontSize: 11, fontWeight: '700', marginTop: 6 },
  urlText: {
    color: '#E8F5E9',
    fontSize: 11,
    textAlign: 'center',
    marginBottom: 10,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  miniBtn: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  miniBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  hostEditBox: { width: '100%', marginTop: 10 },
  hostLabel: { color: '#C8E6C9', fontSize: 11, marginBottom: 4 },
  hostInput: {
    backgroundColor: '#161C24',
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  modalTitle: { fontSize: 21, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 4 },
  modalSub: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600', marginBottom: 16 },
  largeQrFrame: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: COLORS.primaryDark,
    marginBottom: 12,
  },
  modalUrl: {
    fontSize: 12,
    color: COLORS.blueDark,
    textAlign: 'center',
    marginBottom: 10,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  modalTip: { fontSize: 12, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 18, marginBottom: 16 },
  closeBtn: {
    width: '100%',
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  closeBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
});
