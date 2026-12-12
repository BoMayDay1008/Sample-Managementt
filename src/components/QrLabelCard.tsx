import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { getTrayById } from '@/constants/rack';
import { useAppTheme } from '@/context/ThemeContext';
import { SampleItem } from '@/types/sample';
import { buildQrLabelHtml } from '@/utils/labelHtml';

interface QrCodeRefLike {
  toDataURL: (callback: (base64: string) => void) => void;
}

export function QrLabelCard({ sample }: { sample: SampleItem }) {
  const { colors, isDark } = useAppTheme();
  const qrRef = useRef<QrCodeRefLike | null>(null);
  const [printing, setPrinting] = useState(false);
  const [sharing, setSharing] = useState(false);

  const tray = sample.trayId ? getTrayById(sample.trayId) : null;
  const headerRight = tray
    ? `${tray.title.toUpperCase()} • ${tray.label}`
    : sample.storageLocation.toUpperCase();

  const getQrBase64 = (): Promise<string | undefined> =>
    new Promise((resolve) => {
      if (!qrRef.current || typeof qrRef.current.toDataURL !== 'function') {
        resolve(undefined);
        return;
      }
      try {
        qrRef.current.toDataURL((data) => resolve(data));
      } catch {
        resolve(undefined);
      }
    });

  const handlePrint = async () => {
    setPrinting(true);
    try {
      const base64 = await getQrBase64();
      const html = buildQrLabelHtml(sample, base64);
      await Print.printAsync({ html });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Không thể mở trình in AirPrint.';
      if (!message.toLowerCase().includes('cancel')) {
        Alert.alert('Thông báo in tem', message);
      }
    } finally {
      setPrinting(false);
    }
  };

  const handleShare = async () => {
    setSharing(true);
    try {
      const base64 = await getQrBase64();
      const html = buildQrLabelHtml(sample, base64);

      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
        return;
      }

      const { uri } = await Print.printToFileAsync({ html });
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        Alert.alert('Không hỗ trợ chia sẻ', 'Thiết bị hiện không hỗ trợ tính năng chia sẻ tệp.');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Tem QR ${sample.appId} - ${sample.sampleCode}`,
        UTI: 'com.adobe.pdf',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Không thể xuất file tem QR.';
      if (!message.toLowerCase().includes('cancel')) {
        Alert.alert('Lỗi chia sẻ tem', message);
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF',
          borderColor: colors.border,
        },
      ]}
    >
      {/* Thermal Sticker Preview */}
      <View style={styles.stickerCard}>
        <View style={styles.stickerHeader}>
          <Text style={styles.stickerBrand}>MẪU CHUẨN IQC</Text>
          <Text style={styles.stickerTray} numberOfLines={1}>
            {headerRight}
          </Text>
        </View>

        <View style={styles.stickerBody}>
          <View style={styles.qrFrame}>
            <QRCode
              value={sample.qrCode || sample.appId}
              size={92}
              color="#0A1E40"
              backgroundColor="#FFFFFF"
              getRef={(ref: QrCodeRefLike | null) => {
                qrRef.current = ref;
              }}
            />
          </View>

          <View style={styles.stickerInfo}>
            <View style={styles.badgesRow}>
              <View style={styles.locationBadge}>
                <Text style={styles.locationBadgeText}>{sample.appId}</Text>
              </View>
              <View style={styles.slotBadge}>
                <Text style={styles.slotBadgeText}>{sample.locationCode}</Text>
              </View>
            </View>
            <Text style={styles.stickerName} numberOfLines={2}>
              {sample.name}
            </Text>
            <Text style={styles.stickerMeta} numberOfLines={1}>
              Mã mẫu: {sample.sampleCode}
            </Text>
            <Text style={styles.stickerMeta} numberOfLines={1}>
              Mã SP: {sample.partNumber}
            </Text>
            <Text style={styles.stickerMeta} numberOfLines={1}>
              Bảo quản: {sample.storageLocation}
            </Text>
          </View>
        </View>
      </View>

      {/* AirPrint & Share Actions */}
      <View style={styles.actionsRow}>
        <Pressable
          onPress={handlePrint}
          disabled={printing || sharing}
          style={({ pressed }) => [
            styles.actionBtn,
            {
              backgroundColor: colors.tintSoft,
              borderColor: colors.tint,
              opacity: pressed || printing ? 0.72 : 1,
            },
          ]}
        >
          {printing ? (
            <ActivityIndicator size="small" color={colors.tint} />
          ) : (
            <Ionicons name="print-outline" size={18} color={colors.tint} />
          )}
          <Text style={[styles.actionBtnText, { color: colors.tint }]}>
            In qua AirPrint
          </Text>
        </Pressable>

        <Pressable
          onPress={handleShare}
          disabled={printing || sharing}
          style={({ pressed }) => [
            styles.actionBtn,
            {
              backgroundColor: colors.surfaceSecondary,
              borderColor: colors.border,
              opacity: pressed || sharing ? 0.72 : 1,
            },
          ]}
        >
          {sharing ? (
            <ActivityIndicator size="small" color={colors.text} />
          ) : (
            <Ionicons name="share-outline" size={18} color={colors.text} />
          )}
          <Text style={[styles.actionBtnText, { color: colors.text }]}>
            Chia sẻ tem PDF
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  stickerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#124185',
    overflow: 'hidden',
  },
  stickerHeader: {
    backgroundColor: '#1D5FB8',
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stickerBrand: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  stickerTray: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 10,
    fontWeight: '600',
    flexShrink: 1,
  },
  stickerBody: {
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  qrFrame: {
    padding: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  stickerInfo: {
    flex: 1,
    gap: 2.5,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 2,
  },
  locationBadge: {
    backgroundColor: '#EAF2FF',
    borderWidth: 1,
    borderColor: '#1D5FB8',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  locationBadgeText: {
    color: '#0F3770',
    fontSize: 12,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  slotBadge: {
    backgroundColor: '#F2F2F7',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  slotBadgeText: {
    color: '#3A3A3C',
    fontSize: 11.5,
    fontWeight: '700',
  },
  stickerName: {
    color: '#111111',
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 16,
  },
  stickerMeta: {
    color: '#48484A',
    fontSize: 10.5,
    fontFamily: 'monospace',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
