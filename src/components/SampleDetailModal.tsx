import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeInsets } from '@/hooks/useSafeInsets';

import { QrLabelCard } from '@/components/QrLabelCard';
import { StatusBadge } from '@/components/StatusBadge';
import { getTrayById, SLOT_ORDER, TRAYS } from '@/constants/rack';
import { useSamples } from '@/context/SampleContext';
import { useAppTheme } from '@/context/ThemeContext';
import { AuditAction, SlotNumber, TrayId } from '@/types/sample';
import {
  formatDateTimeVN,
  formatDateVN,
  getExpiredDays,
  getOverdueDays,
  isSampleExpired,
} from '@/utils/date';
import { triggerScanSuccessHaptic, triggerSelectionHaptic } from '@/utils/feedback';

const ACTION_LABELS: Record<
  AuditAction,
  { title: string; icon: keyof typeof Ionicons.glyphMap; colorKey: 'success' | 'tint' | 'danger' | 'warning' }
> = {
  created: { title: 'Tiếp nhận mẫu vào kệ', icon: 'add-circle', colorKey: 'success' },
  check_out: { title: 'Mượn vật mẫu', icon: 'arrow-up-circle', colorKey: 'tint' },
  check_in: { title: 'Trả vật mẫu về kệ', icon: 'arrow-down-circle', colorKey: 'success' },
  maintenance_start: { title: 'Chuyển sang bảo trì', icon: 'construct', colorKey: 'warning' },
  maintenance_done: { title: 'Hoàn tất bảo trì', icon: 'checkmark-done-circle', colorKey: 'success' },
  overdue_flag: { title: 'Cảnh báo quá hạn', icon: 'alert-circle', colorKey: 'danger' },
  excel_import: { title: 'Nhập dữ liệu từ Excel', icon: 'document-text', colorKey: 'tint' },
  location_update: { title: 'Cập nhật vị trí Khay/Ô', icon: 'location', colorKey: 'tint' },
};

export function SampleDetailModal() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeInsets();
  const {
    selectedSample,
    activeForm,
    closeSampleDetail,
    openCheckOutForm,
    openCheckInForm,
    sendToMaintenance,
    updateSampleLocation,
    settings,
  } = useSamples();

  const [editingLocation, setEditingLocation] = useState(false);
  const [draftTrayId, setDraftTrayId] = useState<TrayId | null>(null);
  const [draftSlot, setDraftSlot] = useState<SlotNumber | null>(null);
  const [draftStorage, setDraftStorage] = useState('');

  const isVisible = Boolean(selectedSample) && activeForm === null;
  const translateY = useSharedValue(600);

  useEffect(() => {
    if (isVisible && selectedSample) {
      setEditingLocation(false);
      setDraftTrayId(selectedSample.trayId);
      setDraftSlot(selectedSample.slotCode);
      setDraftStorage(selectedSample.storageLocation);

      translateY.value = 500;
      translateY.value = withTiming(0, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [isVisible, selectedSample, translateY]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!selectedSample || activeForm !== null) {
    return null;
  }

  const tray = selectedSample.trayId ? getTrayById(selectedSample.trayId) : null;
  const overdueDays =
    selectedSample.status === 'overdue'
      ? getOverdueDays(selectedSample.currentLoan?.dueDate)
      : 0;
  const expired = isSampleExpired(selectedSample.expiryDate);
  const expiredDays = getExpiredDays(selectedSample.expiryDate);

  const handleMaintenancePress = () => {
    void triggerSelectionHaptic(settings.hapticsEnabled);
    if (Platform.OS === 'web') {
      sendToMaintenance(selectedSample.id, 'Đưa vào kiểm tra & bảo trì mẫu định kỳ');
      return;
    }
    Alert.alert(
      'Chuyển sang Bảo trì',
      `Xác nhận chuyển vật mẫu "${selectedSample.name}" (${selectedSample.appId}) sang trạng thái Bảo trì?`,
      [
        { text: 'Huỷ', style: 'cancel' },
        {
          text: 'Xác nhận',
          style: 'default',
          onPress: () =>
            sendToMaintenance(selectedSample.id, 'Đưa vào kiểm tra & bảo trì mẫu định kỳ'),
        },
      ]
    );
  };

  const handleSaveLocation = () => {
    void triggerScanSuccessHaptic(settings.hapticsEnabled);
    updateSampleLocation(selectedSample.id, {
      trayId: draftTrayId,
      slotCode: draftTrayId ? draftSlot : null,
      storageLocation: draftStorage,
      updatedBy: selectedSample.manager || 'Quản lý IQC',
    });
    setEditingLocation(false);
  };

  const iqcRows: { label: string; value: string; mono?: boolean }[] = [
    { label: 'AppID (Khóa chính)', value: selectedSample.appId, mono: true },
    { label: 'Mã mẫu', value: selectedSample.sampleCode, mono: true },
    { label: 'Mã sản phẩm', value: selectedSample.partNumber, mono: true },
    { label: 'Loại hình mẫu', value: selectedSample.sampleType },
    { label: 'STT', value: String(selectedSample.stt) },
    {
      label: 'Tình trạng IQC',
      value: selectedSample.qcCondition || 'Chưa xác định',
    },
    { label: 'Người quản lý', value: selectedSample.manager },
    { label: 'Bộ phận nhận', value: selectedSample.receivingDept },
    {
      label: 'Ngày thiết lập',
      value: selectedSample.createdDate ? formatDateVN(selectedSample.createdDate) : 'Chưa có',
    },
    {
      label: 'Ngày hiệu lực',
      value: selectedSample.effectiveDate ? formatDateVN(selectedSample.effectiveDate) : 'Chưa có',
    },
    {
      label: 'Ngày hết hiệu lực',
      value: selectedSample.expiryDate
        ? `${formatDateVN(selectedSample.expiryDate)}${expired ? ` (Hết hạn ${expiredDays} ngày)` : ''}`
        : 'Chưa có',
    },
    { label: 'Vị trí bảo quản', value: selectedSample.storageLocation },
    {
      label: 'Vị trí Kệ / Ô',
      value:
        tray && selectedSample.slotCode
          ? `${tray.title} (${tray.label}) • Ô ${selectedSample.slotCode}`
          : tray
            ? `${tray.title} (${tray.label}) • Chưa gán ô`
            : 'Chưa gắn lên kệ 4 khay',
    },
    ...(selectedSample.imageUrl
      ? [{ label: 'Ảnh mẫu', value: selectedSample.imageUrl }]
      : []),
    {
      label: 'Người cập nhật',
      value: selectedSample.updatedBy || selectedSample.manager || 'Hệ thống',
    },
    {
      label: 'Ngày cập nhật',
      value: formatDateTimeVN(selectedSample.updatedAt),
    },
  ];

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="fade"
      onRequestClose={closeSampleDetail}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeSampleDetail} />

        <Animated.View
          style={[
            styles.sheet,
            sheetStyle,
            {
              backgroundColor: colors.groupedBackground,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          {/* Grabber handle */}
          <View style={styles.grabberRow}>
            <View
              style={[
                styles.grabber,
                { backgroundColor: isDark ? '#545458' : '#C7C7CC' },
              ]}
            />
          </View>

          {/* Header */}
          <View
            style={[
              styles.header,
              {
                borderBottomColor: colors.separator,
                backgroundColor: colors.groupedBackground,
              },
            ]}
          >
            <View style={styles.headerTopRow}>
              <View style={styles.locationPillRow}>
                <View style={[styles.locPill, { backgroundColor: colors.trayBlue }]}>
                  <Text style={styles.locPillText}>{selectedSample.appId}</Text>
                </View>
                <Text
                  style={[styles.trayMiniTitle, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {selectedSample.locationCode}
                </Text>
              </View>

              <Pressable
                onPress={closeSampleDetail}
                hitSlop={10}
                style={[
                  styles.closeBtn,
                  { backgroundColor: colors.surfaceSecondary },
                ]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={[styles.title, { color: colors.text }]}>
              {selectedSample.name}
            </Text>

            <View style={styles.badgeRow}>
              <View style={styles.badgesLeft}>
                <StatusBadge status={selectedSample.status} />
                {expired && (
                  <View
                    style={[
                      styles.expiredPill,
                      {
                        backgroundColor: colors.status.overdue.softBg,
                        borderColor: colors.status.overdue.border,
                      },
                    ]}
                  >
                    <Ionicons name="time" size={12} color={colors.danger} />
                    <Text
                      style={[
                        styles.expiredPillText,
                        { color: colors.status.overdue.textOnSoft },
                      ]}
                    >
                      Hết hiệu lực
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.updatedText, { color: colors.textTertiary }]}>
                {selectedSample.sampleCode}
              </Text>
            </View>
          </View>

          {/* Scrollable Drawer Content */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Expiry Alert Banner */}
            {expired && (
              <View
                style={[
                  styles.alertBox,
                  {
                    backgroundColor: colors.status.overdue.softBg,
                    borderColor: colors.status.overdue.border,
                  },
                ]}
              >
                <View style={styles.alertHeader}>
                  <Ionicons name="calendar-outline" size={18} color={colors.danger} />
                  <Text
                    style={[
                      styles.alertTitle,
                      { color: colors.status.overdue.textOnSoft },
                    ]}
                  >
                    Mẫu đã quá Ngày hết hiệu lực {expiredDays} ngày
                  </Text>
                </View>
                <Text style={[styles.alertLine, { color: colors.textSecondary }]}>
                  Ngày hết hiệu lực: {formatDateVN(selectedSample.expiryDate)} • Quản lý:{' '}
                  {selectedSample.manager}
                </Text>
              </View>
            )}

            {/* Current Loan / Overdue Banner */}
            {selectedSample.currentLoan && (
              <View
                style={[
                  styles.alertBox,
                  {
                    backgroundColor:
                      selectedSample.status === 'overdue'
                        ? colors.status.overdue.softBg
                        : colors.status.checked_out.softBg,
                    borderColor:
                      selectedSample.status === 'overdue'
                        ? colors.status.overdue.border
                        : colors.status.checked_out.border,
                  },
                ]}
              >
                <View style={styles.alertHeader}>
                  <Ionicons
                    name={selectedSample.status === 'overdue' ? 'warning' : 'person-circle'}
                    size={20}
                    color={
                      selectedSample.status === 'overdue'
                        ? colors.danger
                        : colors.tint
                    }
                  />
                  <Text
                    style={[
                      styles.alertTitle,
                      {
                        color:
                          selectedSample.status === 'overdue'
                            ? colors.status.overdue.textOnSoft
                            : colors.status.checked_out.textOnSoft,
                      },
                    ]}
                  >
                    {selectedSample.status === 'overdue'
                      ? `Đang quá hạn trả ${overdueDays} ngày`
                      : 'Thông tin đang mượn'}
                  </Text>
                </View>

                <Text style={[styles.alertLine, { color: colors.text }]}>
                  Người mượn:{' '}
                  <Text style={styles.bold}>{selectedSample.currentLoan.borrowerName}</Text>{' '}
                  ({selectedSample.currentLoan.department})
                </Text>
                <Text style={[styles.alertLine, { color: colors.textSecondary }]}>
                  Mục đích: {selectedSample.currentLoan.purpose}
                </Text>
                <Text style={[styles.alertLine, { color: colors.textSecondary }]}>
                  Mượn ngày {formatDateVN(selectedSample.currentLoan.checkedOutAt)} • Hạn trả:{' '}
                  <Text
                    style={[
                      styles.bold,
                      {
                        color:
                          selectedSample.status === 'overdue'
                            ? colors.danger
                            : colors.text,
                      },
                    ]}
                  >
                    {formatDateVN(selectedSample.currentLoan.dueDate)}
                  </Text>
                </Text>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.ctaGroup}>
              {selectedSample.status === 'in_stock' && (
                <>
                  <Pressable
                    onPress={() => {
                      void triggerSelectionHaptic(settings.hapticsEnabled);
                      openCheckOutForm(selectedSample.id);
                    }}
                    style={({ pressed }) => [
                      styles.primaryCta,
                      { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 },
                    ]}
                  >
                    <Ionicons name="arrow-up-circle-outline" size={20} color="#FFFFFF" />
                    <Text style={styles.primaryCtaText}>Mượn mẫu (Check-out)</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleMaintenancePress}
                    style={({ pressed }) => [
                      styles.secondaryCta,
                      {
                        borderColor: colors.warning,
                        backgroundColor: colors.status.maintenance.softBg,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="construct-outline" size={18} color={colors.warning} />
                    <Text
                      style={[
                        styles.secondaryCtaText,
                        { color: colors.status.maintenance.textOnSoft },
                      ]}
                    >
                      Đưa đi bảo trì
                    </Text>
                  </Pressable>
                </>
              )}

              {(selectedSample.status === 'checked_out' ||
                selectedSample.status === 'overdue') && (
                <Pressable
                  onPress={() => {
                    void triggerSelectionHaptic(settings.hapticsEnabled);
                    openCheckInForm(selectedSample.id);
                  }}
                  style={({ pressed }) => [
                    styles.primaryCta,
                    {
                      backgroundColor:
                        selectedSample.status === 'overdue' ? colors.danger : colors.success,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Ionicons name="arrow-down-circle-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryCtaText}>Trả mẫu về kệ (Check-in)</Text>
                </Pressable>
              )}

              {selectedSample.status === 'maintenance' && (
                <Pressable
                  onPress={() => {
                    void triggerSelectionHaptic(settings.hapticsEnabled);
                    openCheckInForm(selectedSample.id);
                  }}
                  style={({ pressed }) => [
                    styles.primaryCta,
                    { backgroundColor: colors.success, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <Ionicons name="checkmark-done-circle-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryCtaText}>
                    Hoàn tất bảo trì & Nhập kho
                  </Text>
                </Pressable>
              )}
            </View>

            {/* Inline Edit Location (Tray/Slot/Cabinet) */}
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                VỊ TRÍ LƯU TRỮ & SƠ ĐỒ KỆ
              </Text>
              <Pressable
                onPress={() => {
                  void triggerSelectionHaptic(settings.hapticsEnabled);
                  setEditingLocation((v) => !v);
                }}
              >
                <Text style={[styles.editLink, { color: colors.tint }]}>
                  {editingLocation ? 'Đóng' : 'Sửa vị trí Khay/Ô'}
                </Text>
              </Pressable>
            </View>

            {editingLocation && (
              <View
                style={[
                  styles.editorCard,
                  { backgroundColor: colors.surface, borderColor: colors.tint },
                ]}
              >
                <Text style={[styles.editorLabel, { color: colors.textSecondary }]}>
                  Vị trí bảo quản (Tủ / Kệ gốc)
                </Text>
                <TextInput
                  value={draftStorage}
                  onChangeText={setDraftStorage}
                  placeholder="Ví dụ: Tủ mẫu IQC, Tủ B Khay 4..."
                  placeholderTextColor={colors.textTertiary}
                  style={[
                    styles.editorInput,
                    {
                      backgroundColor: colors.groupedBackground,
                      borderColor: colors.separator,
                      color: colors.text,
                    },
                  ]}
                />

                <Text style={[styles.editorLabel, { color: colors.textSecondary }]}>
                  Gắn lên Khay (4 khay chuẩn)
                </Text>
                <View style={styles.chipsWrap}>
                  <Pressable
                    onPress={() => {
                      setDraftTrayId(null);
                      setDraftSlot(null);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          draftTrayId === null ? colors.tint : colors.surfaceSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: draftTrayId === null ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      Không gắn khay
                    </Text>
                  </Pressable>
                  {TRAYS.map((t) => {
                    const active = draftTrayId === t.id;
                    return (
                      <Pressable
                        key={t.id}
                        onPress={() => setDraftTrayId(t.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? colors.trayBlue
                              : colors.surfaceSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? '#FFFFFF' : colors.text },
                          ]}
                        >
                          {t.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {draftTrayId !== null && (
                  <>
                    <Text style={[styles.editorLabel, { color: colors.textSecondary }]}>
                      Chọn Ô trên Khay {draftTrayId}
                    </Text>
                    <View style={styles.chipsWrap}>
                      <Pressable
                        onPress={() => setDraftSlot(null)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor:
                              draftSlot === null ? colors.tint : colors.surfaceSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: draftSlot === null ? '#FFFFFF' : colors.text },
                          ]}
                        >
                          Chưa phân ô
                        </Text>
                      </Pressable>
                      {SLOT_ORDER.map((s) => {
                        const active = draftSlot === s;
                        return (
                          <Pressable
                            key={s}
                            onPress={() => setDraftSlot(s)}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: active
                                  ? colors.tint
                                  : colors.surfaceSecondary,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                { color: active ? '#FFFFFF' : colors.text },
                              ]}
                            >
                              Ô {s}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                <Pressable
                  onPress={handleSaveLocation}
                  style={({ pressed }) => [
                    styles.saveLocBtn,
                    { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.saveLocBtnText}>Lưu vị trí mới</Text>
                </Pressable>
              </View>
            )}

            {/* Full 18-Column IQC Info */}
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              HỒ SƠ CHI TIẾT CHUẨN IQC (18 TRƯỜNG)
            </Text>
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.separator },
              ]}
            >
              {iqcRows.map((row, idx) => (
                <View
                  key={row.label}
                  style={[
                    styles.specRow,
                    idx === iqcRows.length - 1 && !selectedSample.notes
                      ? styles.specRowLast
                      : { borderBottomColor: colors.separator },
                  ]}
                >
                  <Text style={[styles.specLabel, { color: colors.textSecondary }]}>
                    {row.label}
                  </Text>
                  <Text
                    style={[
                      styles.specValue,
                      {
                        color:
                          row.label === 'Ngày hết hiệu lực' && expired
                            ? colors.danger
                            : colors.text,
                        fontFamily: row.mono ? 'monospace' : undefined,
                      },
                    ]}
                  >
                    {row.value}
                  </Text>
                </View>
              ))}

              {selectedSample.notes && (
                <View style={styles.notesBlock}>
                  <Text style={[styles.specLabel, { color: colors.textSecondary }]}>
                    Ghi chú
                  </Text>
                  <Text style={[styles.notesValue, { color: colors.text }]}>
                    {selectedSample.notes}
                  </Text>
                </View>
              )}
            </View>

            {/* QR Label Printer Simulator */}
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              TEM NHÃN QR CHUẨN IQC (AIRPRINT)
            </Text>
            <QrLabelCard sample={selectedSample} />

            {/* History Audit Trail */}
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              LỊCH SỬ KIỂM TOÁN ({selectedSample.history.length})
            </Text>
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.separator },
              ]}
            >
              {selectedSample.history.map((evt, index) => {
                const cfg = ACTION_LABELS[evt.action];
                const dotColor = colors[cfg.colorKey];
                const isLast = index === selectedSample.history.length - 1;

                return (
                  <View key={evt.id} style={styles.timelineItem}>
                    <View style={styles.timelineRail}>
                      <View style={[styles.timelineDot, { backgroundColor: dotColor }]}>
                        <Ionicons name={cfg.icon} size={13} color="#FFFFFF" />
                      </View>
                      {!isLast && (
                        <View
                          style={[
                            styles.timelineLine,
                            { backgroundColor: colors.separator },
                          ]}
                        />
                      )}
                    </View>

                    <View
                      style={[
                        styles.timelineBody,
                        !isLast && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: colors.separator,
                        },
                      ]}
                    >
                      <View style={styles.timelineTop}>
                        <Text style={[styles.timelineTitle, { color: colors.text }]}>
                          {cfg.title}
                        </Text>
                        <Text style={[styles.timelineTime, { color: colors.textTertiary }]}>
                          {formatDateTimeVN(evt.timestamp)}
                        </Text>
                      </View>
                      <Text style={[styles.timelineActor, { color: colors.tint }]}>
                        {evt.actor}
                        {evt.department ? ` • ${evt.department}` : ''}
                      </Text>
                      <Text style={[styles.timelineNote, { color: colors.textSecondary }]}>
                        {evt.note}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  grabberRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  grabber: {
    width: 40,
    height: 5,
    borderRadius: 3,
  },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  locationPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  locPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  locPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  trayMiniTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 25,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  badgesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  expiredPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  expiredPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  updatedText: {
    fontSize: 11.5,
    fontFamily: 'monospace',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 28,
    gap: 12,
  },
  alertBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  alertLine: {
    fontSize: 13,
    lineHeight: 18,
  },
  bold: {
    fontWeight: '700',
  },
  ctaGroup: {
    gap: 10,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
  secondaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryCtaText: {
    fontSize: 14,
    fontWeight: '600',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginLeft: 4,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 4,
    marginLeft: 4,
  },
  editLink: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  editorCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  editorLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  editorInput: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  saveLocBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 2,
  },
  saveLocBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10.5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  specRowLast: {
    borderBottomWidth: 0,
  },
  specLabel: {
    fontSize: 13,
    flexShrink: 0,
  },
  specValue: {
    fontSize: 13.5,
    fontWeight: '500',
    textAlign: 'right',
    flex: 1,
  },
  notesBlock: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 4,
  },
  notesValue: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  timelineItem: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  timelineRail: {
    alignItems: 'center',
    width: 26,
    marginRight: 10,
  },
  timelineDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginTop: 4,
    minHeight: 18,
  },
  timelineBody: {
    flex: 1,
    paddingBottom: 12,
    gap: 3,
  },
  timelineTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  timelineTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  timelineTime: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  timelineActor: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  timelineNote: {
    fontSize: 12.5,
    lineHeight: 17,
  },
});
