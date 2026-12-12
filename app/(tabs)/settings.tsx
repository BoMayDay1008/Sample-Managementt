import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeInsets } from '@/hooks/useSafeInsets';

import { useSamples } from '@/context/SampleContext';
import { ThemePreference, useAppTheme } from '@/context/ThemeContext';
import {
  downloadSampleTemplateExcel,
  exportSamplesToExcel,
} from '@/utils/excelImportExport';
import {
  triggerErrorHaptic,
  triggerScanSuccessHaptic,
  triggerSelectionHaptic,
} from '@/utils/feedback';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'light', label: 'Sáng', icon: 'sunny-outline' },
  { value: 'dark', label: 'Tối', icon: 'moon-outline' },
  { value: 'system', label: 'Hệ thống', icon: 'phone-portrait-outline' },
];

export default function SettingsScreen() {
  const insets = useSafeInsets();
  const { colors, themePreference, setThemePreference, isDark } = useAppTheme();
  const { samples, stats, settings, updateSettings, resetDemoData, openImportModal } =
    useSamples();
  const [resetDoneBanner, setResetDoneBanner] = useState(false);
  const [excelBusy, setExcelBusy] = useState<'template' | 'export' | null>(null);
  const [excelNotice, setExcelNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleDownloadTemplate = async () => {
    void triggerSelectionHaptic(settings.hapticsEnabled);
    setExcelNotice(null);
    setExcelBusy('template');
    try {
      await downloadSampleTemplateExcel();
      void triggerScanSuccessHaptic(settings.hapticsEnabled);
      setExcelNotice({
        type: 'success',
        text: 'Đã tạo file mẫu Mau_Nhap_IQC_18_Cot.xlsx!',
      });
      setTimeout(() => setExcelNotice(null), 3000);
    } catch (err) {
      void triggerErrorHaptic(settings.hapticsEnabled);
      setExcelNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể tải file mẫu.',
      });
    } finally {
      setExcelBusy(null);
    }
  };

  const handleExportExcel = async () => {
    void triggerSelectionHaptic(settings.hapticsEnabled);
    setExcelNotice(null);
    setExcelBusy('export');
    try {
      await exportSamplesToExcel(samples);
      void triggerScanSuccessHaptic(settings.hapticsEnabled);
      setExcelNotice({
        type: 'success',
        text: `Đã xuất ${samples.length} mẫu chuẩn IQC ra Danh_sach_Mau_chuan_IQC_Export.xlsx!`,
      });
      setTimeout(() => setExcelNotice(null), 3000);
    } catch (err) {
      void triggerErrorHaptic(settings.hapticsEnabled);
      setExcelNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể xuất file Excel.',
      });
    } finally {
      setExcelBusy(null);
    }
  };

  const topPadding = Math.max(insets.top + 8, 16);
  const bottomPadding = 68 + Math.max(insets.bottom, 8) + 18;

  const totalHistoryEvents = useMemo(
    () => samples.reduce((sum, s) => sum + s.history.length, 0),
    [samples]
  );

  const handleReset = () => {
    void triggerSelectionHaptic(settings.hapticsEnabled);
    if (Platform.OS === 'web') {
      void resetDemoData().then(() => {
        setResetDoneBanner(true);
        setTimeout(() => setResetDoneBanner(false), 2500);
      });
      return;
    }

    Alert.alert(
      'Khôi phục dữ liệu mặc định',
      'Thao tác này sẽ đưa toàn bộ 4 khay vật mẫu và lịch sử mượn/trả về trạng thái mẫu ban đầu.',
      [
        { text: 'Huỷ', style: 'cancel' },
        {
          text: 'Khôi phục',
          style: 'destructive',
          onPress: () => {
            void resetDemoData().then(() => {
              void triggerScanSuccessHaptic(settings.hapticsEnabled);
              setResetDoneBanner(true);
              setTimeout(() => setResetDoneBanner(false), 2500);
            });
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.groupedBackground }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPadding, paddingBottom: bottomPadding },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.kicker, { color: colors.tint }]}>TUỲ CHỈNH HỆ THỐNG</Text>
        <Text style={[styles.title, { color: colors.text }]}>Cài đặt</Text>

        {/* Appearance Section */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          GIAO DIỆN (LIGHT / DARK MODE)
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.separator },
          ]}
        >
          <View style={styles.segmentContainer}>
            {THEME_OPTIONS.map((opt) => {
              const active = themePreference === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    void triggerSelectionHaptic(settings.hapticsEnabled);
                    setThemePreference(opt.value);
                  }}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: active
                        ? colors.tint
                        : isDark
                          ? '#2C2C2E'
                          : '#F2F2F7',
                    },
                  ]}
                >
                  <Ionicons
                    name={opt.icon}
                    size={16}
                    color={active ? '#FFFFFF' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? '#FFFFFF' : colors.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.helperText, { color: colors.textTertiary }]}>
            Cài đặt giao diện được lưu tự động vào AsyncStorage.
          </Text>
        </View>

        {/* Scanner Feedback Section */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          PHẢN HỒI MÁY QUÉT QR/BARCODE
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.separator },
          ]}
        >
          <View style={[styles.row, { borderBottomColor: colors.separator, borderBottomWidth: StyleSheet.hairlineWidth }]}>
            <View style={styles.rowLeft}>
              <View style={[styles.rowIcon, { backgroundColor: colors.tintSoft }]}>
                <Ionicons name="volume-high-outline" size={18} color={colors.tint} />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>
                  Âm thanh "bíp" khi quét
                </Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  Phát âm thanh WAV nội bộ qua expo-audio
                </Text>
              </View>
            </View>
            <Switch
              value={settings.soundEnabled}
              onValueChange={(val) => updateSettings({ soundEnabled: val })}
              trackColor={{ false: colors.border, true: colors.success }}
            />
          </View>

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.rowIcon, { backgroundColor: colors.status.in_stock.softBg }]}>
                <Ionicons name="phone-portrait-outline" size={18} color={colors.success} />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>
                  Rung phản hồi iOS Haptics
                </Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  Rung xác nhận khi quét thành công hoặc chạm ô kệ
                </Text>
              </View>
            </View>
            <Switch
              value={settings.hapticsEnabled}
              onValueChange={(val) => updateSettings({ hapticsEnabled: val })}
              trackColor={{ false: colors.border, true: colors.success }}
            />
          </View>
        </View>

        {/* Excel Import / Export Section */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          NHẬP / XUẤT EXCEL CHUẨN IQC (18 CỘT)
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.separator },
          ]}
        >
          <Pressable
            onPress={() => {
              void triggerSelectionHaptic(settings.hapticsEnabled);
              openImportModal();
            }}
            style={({ pressed }) => [
              styles.row,
              {
                borderBottomColor: colors.separator,
                borderBottomWidth: StyleSheet.hairlineWidth,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.rowIcon, { backgroundColor: colors.tintSoft }]}>
                <Ionicons name="cloud-upload-outline" size={18} color={colors.tint} />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>
                  Nhập file Excel IQC (.xlsx, .xls, .csv)
                </Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  Đọc sheet "Kho dữ liệu", làm sạch & gộp theo AppID
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
          </Pressable>

          <Pressable
            onPress={handleDownloadTemplate}
            disabled={excelBusy !== null}
            style={({ pressed }) => [
              styles.row,
              {
                borderBottomColor: colors.separator,
                borderBottomWidth: StyleSheet.hairlineWidth,
                opacity: pressed || excelBusy ? 0.72 : 1,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.rowIcon, { backgroundColor: colors.status.in_stock.softBg }]}>
                <Ionicons name="document-text-outline" size={18} color={colors.success} />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>
                  Tải file Excel mẫu (18 cột IQC)
                </Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  File Mau_Nhap_IQC_18_Cot.xlsx chuẩn sheet "Kho dữ liệu"
                </Text>
              </View>
            </View>
            {excelBusy === 'template' ? (
              <ActivityIndicator size="small" color={colors.tint} />
            ) : (
              <Ionicons name="download-outline" size={18} color={colors.tint} />
            )}
          </Pressable>

          <Pressable
            onPress={handleExportExcel}
            disabled={excelBusy !== null}
            style={({ pressed }) => [
              styles.row,
              { opacity: pressed || excelBusy ? 0.72 : 1 },
            ]}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.rowIcon, { backgroundColor: colors.status.maintenance.softBg }]}>
                <Ionicons name="share-outline" size={18} color={colors.warning} />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>
                  Xuất Excel chuẩn IQC ({samples.length} mẫu)
                </Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  Xuất đủ 18 cột, sheet "Kho dữ liệu" để lưu trữ / sửa hàng loạt
                </Text>
              </View>
            </View>
            {excelBusy === 'export' ? (
              <ActivityIndicator size="small" color={colors.tint} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
            )}
          </Pressable>
        </View>

        {excelNotice && (
          <View
            style={[
              styles.toastBanner,
              {
                backgroundColor:
                  excelNotice.type === 'success'
                    ? colors.status.in_stock.softBg
                    : colors.status.overdue.softBg,
                borderColor:
                  excelNotice.type === 'success'
                    ? colors.status.in_stock.border
                    : colors.status.overdue.border,
              },
            ]}
          >
            <Ionicons
              name={excelNotice.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
              size={18}
              color={excelNotice.type === 'success' ? colors.success : colors.danger}
            />
            <Text
              style={[
                styles.toastText,
                {
                  color:
                    excelNotice.type === 'success'
                      ? colors.status.in_stock.textOnSoft
                      : colors.danger,
                },
              ]}
            >
              {excelNotice.text}
            </Text>
          </View>
        )}

        {/* Local Storage & Demo Data */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          DỮ LIỆU LƯU TRỮ CỤC BỘ
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.separator },
          ]}
        >
          <View style={[styles.infoRow, { borderBottomColor: colors.separator }]}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
              Tổng số vật mẫu quản lý
            </Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>{stats.total} mẫu</Text>
          </View>
          <View style={[styles.infoRow, { borderBottomColor: colors.separator }]}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
              Tổng số bản ghi Audit Trail
            </Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {totalHistoryEvents} sự kiện
            </Text>
          </View>

          <Pressable
            onPress={handleReset}
            style={({ pressed }) => [
              styles.resetRow,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="refresh-circle-outline" size={20} color={colors.danger} />
            <Text style={[styles.resetText, { color: colors.danger }]}>
              Khôi phục dữ liệu mẫu mặc định
            </Text>
          </Pressable>
        </View>

        {resetDoneBanner && (
          <View
            style={[
              styles.toastBanner,
              { backgroundColor: colors.status.in_stock.softBg, borderColor: colors.status.in_stock.border },
            ]}
          >
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={[styles.toastText, { color: colors.status.in_stock.textOnSoft }]}>
              Đã khôi phục toàn bộ dữ liệu mẫu cho 4 khay kệ!
            </Text>
          </View>
        )}

        {/* App Info */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          THÔNG TIN ỨNG DỤNG
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.separator },
          ]}
        >
          <View style={[styles.infoRow, { borderBottomColor: colors.separator }]}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Tên ứng dụng</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>Quản lý Vật mẫu</Text>
          </View>
          <View style={[styles.infoRow, { borderBottomColor: colors.separator }]}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Bundle ID (iOS)</Text>
            <Text style={[styles.infoValue, { color: colors.text, fontFamily: 'monospace' }]}>
              com.samplemanager.ios
            </Text>
          </View>
          <View style={[styles.infoRow, { borderBottomColor: colors.separator }]}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Phiên bản</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {Constants.expoConfig?.version ?? '1.0.0'} (Expo SDK 58)
            </Text>
          </View>
          <View style={styles.infoRowLast}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Nền tảng chạy</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {Platform.OS.toUpperCase()}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    gap: 10,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 8,
    marginLeft: 4,
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  segmentContainer: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    paddingBottom: 6,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 11,
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  helperText: {
    fontSize: 12,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextWrap: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoRowLast: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoLabel: {
    fontSize: 14,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  resetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
  },
  resetText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  toastText: {
    fontSize: 13.5,
    fontWeight: '600',
    flex: 1,
  },
});
