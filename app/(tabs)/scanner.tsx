import { Ionicons } from '@expo/vector-icons';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeInsets } from '@/hooks/useSafeInsets';

import { StatusBadge } from '@/components/StatusBadge';
import { useSamples } from '@/context/SampleContext';
import { useAppTheme } from '@/context/ThemeContext';
import { SampleItem } from '@/types/sample';
import {
  playWebBeepFallback,
  triggerErrorHaptic,
  triggerScanSuccessHaptic,
  triggerSelectionHaptic,
} from '@/utils/feedback';

const BEEP_ASSET = require('../../assets/sounds/scanner-beep.wav');
const VIEWFINDER_SIZE = 240;

export default function ScannerScreen() {
  const insets = useSafeInsets();
  const { colors } = useAppTheme();
  const { samples, settings, findSampleByQr, openSampleDetail } = useSamples();

  const [permission, requestPermission] = useCameraPermissions();
  const [simulatorMode, setSimulatorMode] = useState<boolean>(Platform.OS === 'web');
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [scanLocked, setScanLocked] = useState(false);
  const [scanSuccessFlash, setScanSuccessFlash] = useState(false);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [simFilter, setSimFilter] = useState('');

  const lockTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const player = useAudioPlayer(BEEP_ASSET);

  const topPadding = Math.max(insets.top + 8, 16);
  const bottomPadding = 68 + Math.max(insets.bottom, 8) + 18;

  const laserY = useSharedValue(10);

  useEffect(() => {
    laserY.value = withRepeat(
      withSequence(
        withTiming(VIEWFINDER_SIZE - 14, {
          duration: 1750,
          easing: Easing.inOut(Easing.quad),
        }),
        withTiming(10, {
          duration: 1750,
          easing: Easing.inOut(Easing.quad),
        })
      ),
      -1,
      false
    );
  }, [laserY]);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    }
    return () => {
      if (lockTimeoutRef.current) {
        clearTimeout(lockTimeoutRef.current);
      }
    };
  }, []);

  const laserStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: laserY.value }],
  }));

  const playBeep = useCallback(() => {
    if (!settings.soundEnabled) return;
    if (Platform.OS === 'web') {
      playWebBeepFallback();
      return;
    }
    try {
      void player
        .seekTo(0)
        .then(() => {
          player.play();
        })
        .catch(() => {
          player.play();
        });
    } catch {
      // Ignore audio errors
    }
  }, [settings.soundEnabled, player]);

  const processScannedCode = useCallback(
    (rawValue: string) => {
      const trimmed = rawValue.trim();
      if (!trimmed) return;

      setScanLocked(true);
      setUnknownCode(null);

      const matched = findSampleByQr(trimmed);

      if (matched) {
        playBeep();
        void triggerScanSuccessHaptic(settings.hapticsEnabled);
        setScanSuccessFlash(true);

        if (lockTimeoutRef.current) clearTimeout(lockTimeoutRef.current);
        lockTimeoutRef.current = setTimeout(() => {
          setScanSuccessFlash(false);
          setScanLocked(false);
          openSampleDetail(matched.id);
        }, 320);
      } else {
        void triggerErrorHaptic(settings.hapticsEnabled);
        setUnknownCode(trimmed);
      }
    },
    [findSampleByQr, playBeep, settings.hapticsEnabled, openSampleDetail]
  );

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (scanLocked || simulatorMode) return;
      if (result.data) {
        processScannedCode(result.data);
      }
    },
    [scanLocked, simulatorMode, processScannedCode]
  );

  const filteredSimSamples = useMemo(() => {
    const q = simFilter.trim().toLowerCase();
    if (!q) return samples;
    return samples.filter(
      (s) =>
        s.appId.toLowerCase().includes(q) ||
        s.sampleCode.toLowerCase().includes(q) ||
        s.partNumber.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.locationCode.toLowerCase().includes(q)
    );
  }, [samples, simFilter]);

  const cornerColor = scanSuccessFlash ? '#30D158' : '#0A84FF';

  const renderSimulatorHeader = () => (
    <View style={styles.simHeaderBlock}>
      {/* Simulated Viewfinder Preview */}
      <View style={styles.simPreviewCard}>
        <View style={styles.simViewfinder}>
          <View style={[styles.corner, styles.cornerTL, { borderColor: cornerColor }]} />
          <View style={[styles.corner, styles.cornerTR, { borderColor: cornerColor }]} />
          <View style={[styles.corner, styles.cornerBL, { borderColor: cornerColor }]} />
          <View style={[styles.corner, styles.cornerBR, { borderColor: cornerColor }]} />
          <Animated.View
            style={[
              styles.laserLine,
              {
                backgroundColor: scanSuccessFlash ? '#30D158' : '#FF3B30',
                shadowColor: scanSuccessFlash ? '#30D158' : '#FF3B30',
              },
              laserStyle,
            ]}
          />
          <Ionicons
            name="qr-code-outline"
            size={76}
            color="rgba(255,255,255,0.28)"
          />
          <Text style={styles.simPreviewHint}>
            {scanSuccessFlash
              ? 'BÍP! ĐÃ NHẬN DIỆN MẪU'
              : 'MÁY QUÉT GIẢ LẬP HOẠT ĐỘNG'}
          </Text>
        </View>
      </View>

      {/* Manual QR / AppID / SampleCode / PartNumber input */}
      <View style={styles.manualRow}>
        <TextInput
          value={manualInput}
          onChangeText={(t) => {
            setManualInput(t);
            setUnknownCode(null);
          }}
          placeholder="Nhập AppID (MAU-000001), Mã mẫu hoặc Mã SP..."
          placeholderTextColor={colors.textTertiary}
          style={[
            styles.manualInput,
            {
              backgroundColor: colors.surface,
              borderColor: colors.separator,
              color: colors.text,
            },
          ]}
          onSubmitEditing={() => processScannedCode(manualInput)}
          returnKeyType="go"
        />
        <Pressable
          onPress={() => processScannedCode(manualInput)}
          style={({ pressed }) => [
            styles.manualBtn,
            { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={styles.manualBtnText}>Quét mã</Text>
        </Pressable>
      </View>

      {unknownCode && (
        <View
          style={[
            styles.simErrorBanner,
            {
              backgroundColor: colors.status.overdue.softBg,
              borderColor: colors.status.overdue.border,
            },
          ]}
        >
          <Ionicons name="alert-circle" size={18} color={colors.danger} />
          <Text style={[styles.simErrorText, { color: colors.danger }]}>
            Không có vật mẫu khớp với "{unknownCode}".
          </Text>
        </View>
      )}

      {/* Quick Filter inside Simulator List */}
      <View
        style={[
          styles.simFilterBar,
          { backgroundColor: colors.surface, borderColor: colors.separator },
        ]}
      >
        <Ionicons name="search" size={16} color={colors.textTertiary} />
        <TextInput
          value={simFilter}
          onChangeText={setSimFilter}
          placeholder={`Lọc nhanh trong ${samples.length} mẫu...`}
          placeholderTextColor={colors.textTertiary}
          style={[styles.simFilterInput, { color: colors.text }]}
        />
        {simFilter.length > 0 && (
          <Pressable onPress={() => setSimFilter('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={colors.textTertiary} />
          </Pressable>
        )}
      </View>

      <Text style={[styles.simSectionTitle, { color: colors.textSecondary }]}>
        CHỌN NHANH MẪU ĐỂ GIẢ LẬP QUÉT QR ({filteredSimSamples.length})
      </Text>
    </View>
  );

  const renderSimulatorItem = ({ item }: { item: SampleItem }) => (
    <Pressable
      onPress={() => processScannedCode(item.qrCode || item.appId)}
      style={({ pressed }) => [
        styles.simItemCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.separator,
          opacity: pressed ? 0.84 : 1,
        },
      ]}
    >
      <View style={[styles.simLocBadge, { backgroundColor: colors.trayBlue }]}>
        <Text style={styles.simLocText}>{item.appId}</Text>
      </View>

      <View style={styles.simItemInfo}>
        <Text style={[styles.simItemName, { color: colors.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={[styles.simItemQr, { color: colors.textSecondary }]} numberOfLines={1}>
          {item.sampleCode} • {item.partNumber} • {item.locationCode}
        </Text>
        <View style={styles.simBadgeWrap}>
          <StatusBadge status={item.status} compact />
        </View>
      </View>

      <View style={[styles.simScanPill, { backgroundColor: colors.tintSoft }]}>
        <Ionicons name="scan" size={16} color={colors.tint} />
        <Text style={[styles.simScanPillText, { color: colors.tint }]}>Quét</Text>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000000' }]}>
      {/* Background Camera */}
      {!simulatorMode && permission?.granted && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torchEnabled}
          barcodeScannerSettings={{
            barcodeTypes: ['qr', 'code128', 'code39', 'ean13', 'ean8', 'datamatrix'],
          }}
          onBarcodeScanned={scanLocked ? undefined : handleBarcodeScanned}
        />
      )}

      {/* Top Floating Controls */}
      <View
        style={[styles.topControlsWrap, { paddingTop: topPadding }]}
        pointerEvents="box-none"
      >
        <View style={styles.modeSwitchBar}>
          <Pressable
            onPress={() => {
              void triggerSelectionHaptic(settings.hapticsEnabled);
              setSimulatorMode(false);
              setUnknownCode(null);
              setScanLocked(false);
            }}
            style={[styles.modeBtn, !simulatorMode && { backgroundColor: '#0A84FF' }]}
          >
            <Ionicons
              name="camera-outline"
              size={15}
              color={!simulatorMode ? '#FFFFFF' : 'rgba(255,255,255,0.75)'}
            />
            <Text
              style={[
                styles.modeBtnText,
                { color: !simulatorMode ? '#FFFFFF' : 'rgba(255,255,255,0.75)' },
              ]}
            >
              Camera thật
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              void triggerSelectionHaptic(settings.hapticsEnabled);
              setSimulatorMode(true);
              setTorchEnabled(false);
              setUnknownCode(null);
              setScanLocked(false);
            }}
            style={[styles.modeBtn, simulatorMode && { backgroundColor: '#0A84FF' }]}
          >
            <Ionicons
              name="hardware-chip-outline"
              size={15}
              color={simulatorMode ? '#FFFFFF' : 'rgba(255,255,255,0.75)'}
            />
            <Text
              style={[
                styles.modeBtnText,
                { color: simulatorMode ? '#FFFFFF' : 'rgba(255,255,255,0.75)' },
              ]}
            >
              Chế độ giả lập
            </Text>
          </Pressable>
        </View>

        {!simulatorMode && permission?.granted && (
          <Pressable
            onPress={() => {
              void triggerSelectionHaptic(settings.hapticsEnabled);
              setTorchEnabled((v) => !v);
            }}
            style={[
              styles.torchBtn,
              {
                backgroundColor: torchEnabled
                  ? '#FFD60A'
                  : 'rgba(28, 28, 30, 0.78)',
              },
            ]}
          >
            <Ionicons
              name={torchEnabled ? 'flashlight' : 'flashlight-outline'}
              size={20}
              color={torchEnabled ? '#000000' : '#FFFFFF'}
            />
          </Pressable>
        )}
      </View>

      {/* Main Scanner Body */}
      {!simulatorMode ? (
        !permission ? (
          <View style={styles.permissionBox}>
            <Text style={styles.permissionTitle}>Đang kiểm tra quyền Camera...</Text>
          </View>
        ) : !permission.granted ? (
          <View style={styles.permissionBox}>
            <View style={styles.permIconCircle}>
              <Ionicons name="camera" size={34} color="#0A84FF" />
            </View>
            <Text style={styles.permissionTitle}>
              Cần quyền truy cập Camera iPhone
            </Text>
            <Text style={styles.permissionSub}>
              Cho phép camera để quét trực tiếp mã QR/Barcode dán trên vật mẫu và khay kệ lưu trữ.
            </Text>
            <Pressable
              onPress={() => void requestPermission()}
              style={({ pressed }) => [
                styles.permBtn,
                { opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={styles.permBtnText}>Cấp quyền Camera</Text>
            </Pressable>
            <Pressable
              onPress={() => setSimulatorMode(true)}
              style={styles.switchSimLink}
            >
              <Text style={styles.switchSimLinkText}>
                Hoặc dùng Chế độ giả lập để test ngay
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.cameraOverlay} pointerEvents="box-none">
            <View style={styles.dimTop} />
            <View style={styles.middleRow}>
              <View style={styles.dimSide} />
              <View style={styles.viewfinder}>
                <View style={[styles.corner, styles.cornerTL, { borderColor: cornerColor }]} />
                <View style={[styles.corner, styles.cornerTR, { borderColor: cornerColor }]} />
                <View style={[styles.corner, styles.cornerBL, { borderColor: cornerColor }]} />
                <View style={[styles.corner, styles.cornerBR, { borderColor: cornerColor }]} />
                <Animated.View
                  style={[
                    styles.laserLine,
                    {
                      backgroundColor: scanSuccessFlash ? '#30D158' : '#FF3B30',
                      shadowColor: scanSuccessFlash ? '#30D158' : '#FF3B30',
                    },
                    laserStyle,
                  ]}
                />
              </View>
              <View style={styles.dimSide} />
            </View>

            <View style={[styles.dimBottom, { paddingBottom: bottomPadding }]}>
              <Text style={styles.scanPromptText}>
                {scanSuccessFlash
                  ? 'Đã nhận diện mã vật mẫu!'
                  : 'Đưa mã QR (AppID) hoặc Barcode vào giữa khung ngắm'}
              </Text>

              {unknownCode && (
                <View style={styles.unknownBanner}>
                  <Text style={styles.unknownTitle}>
                    Không tìm thấy mẫu khớp mã: "{unknownCode}"
                  </Text>
                  <Pressable
                    onPress={() => {
                      setUnknownCode(null);
                      setScanLocked(false);
                    }}
                    style={styles.rescanBtn}
                  >
                    <Ionicons name="refresh" size={15} color="#FFFFFF" />
                    <Text style={styles.rescanBtnText}>Quét lại</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        )
      ) : (
        /* Virtualized FlatList Simulator Mode for 500+ samples */
        <FlatList
          style={[styles.simRoot, { backgroundColor: colors.groupedBackground }]}
          data={filteredSimSamples}
          keyExtractor={(item) => item.id}
          renderItem={renderSimulatorItem}
          ListHeaderComponent={renderSimulatorHeader}
          contentContainerStyle={[
            styles.simContent,
            { paddingTop: topPadding + 56, paddingBottom: bottomPadding },
          ]}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={14}
          maxToRenderPerBatch={20}
          windowSize={7}
          removeClippedSubviews={Platform.OS !== 'web'}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topControlsWrap: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    zIndex: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modeSwitchBar: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(28, 28, 30, 0.82)',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  modeBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  torchBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  permissionBox: {
    flex: 1,
    backgroundColor: '#0E121B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 12,
  },
  permIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(10,132,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  permissionTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
  },
  permissionSub: {
    color: '#AEAEB2',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  permBtn: {
    marginTop: 6,
    backgroundColor: '#0A84FF',
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 14,
  },
  permBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  switchSimLink: {
    paddingVertical: 8,
  },
  switchSimLinkText: {
    color: '#60A5FA',
    fontSize: 13.5,
    fontWeight: '600',
  },
  cameraOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  dimTop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
  },
  middleRow: {
    flexDirection: 'row',
    height: VIEWFINDER_SIZE,
  },
  dimSide: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
  },
  viewfinder: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    position: 'relative',
    overflow: 'hidden',
  },
  dimBottom: {
    flex: 1.2,
    backgroundColor: 'rgba(0,0,0,0.52)',
    alignItems: 'center',
    paddingTop: 22,
    paddingHorizontal: 24,
    gap: 14,
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderWidth: 4,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 14,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 14,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 14,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 14,
  },
  laserLine: {
    position: 'absolute',
    left: 10,
    right: 10,
    height: 3,
    borderRadius: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 8,
  },
  scanPromptText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  unknownBanner: {
    backgroundColor: 'rgba(255, 59, 48, 0.9)',
    borderRadius: 14,
    padding: 12,
    width: '100%',
    alignItems: 'center',
    gap: 8,
  },
  unknownTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  rescanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.28)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  rescanBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  simRoot: {
    flex: 1,
  },
  simContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  simHeaderBlock: {
    gap: 10,
    marginBottom: 4,
  },
  simPreviewCard: {
    backgroundColor: '#0E1624',
    borderRadius: 20,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1E3A5F',
  },
  simViewfinder: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    position: 'relative',
  },
  simPreviewHint: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  manualRow: {
    flexDirection: 'row',
    gap: 8,
  },
  manualInput: {
    flex: 1,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13.5,
  },
  manualBtn: {
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  simErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  simErrorText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  simFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  simFilterInput: {
    flex: 1,
    fontSize: 13.5,
    padding: 0,
  },
  simSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 2,
    marginLeft: 2,
  },
  simItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  simLocBadge: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 9,
  },
  simLocText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  simItemInfo: {
    flex: 1,
    gap: 3,
  },
  simItemName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  simItemQr: {
    fontSize: 11,
    fontFamily: 'monospace',
  },
  simBadgeWrap: {
    marginTop: 1,
  },
  simScanPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  simScanPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
