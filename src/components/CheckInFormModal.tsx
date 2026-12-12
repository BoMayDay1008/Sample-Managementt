import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeInsets } from '@/hooks/useSafeInsets';

import { getTrayById, SLOT_ORDER } from '@/constants/rack';
import { useSamples } from '@/context/SampleContext';
import { useAppTheme } from '@/context/ThemeContext';
import { ReturnCondition } from '@/types/sample';
import { triggerScanSuccessHaptic, triggerSelectionHaptic } from '@/utils/feedback';

const CONDITIONS: {
  value: ReturnCondition;
  label: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  targetStatusText: string;
}[] = [
  {
    value: 'normal',
    label: 'Bình thường',
    desc: 'Mẫu nguyên vẹn, đầy đủ tem và phụ kiện',
    icon: 'checkmark-circle',
    targetStatusText: 'Trạng thái → Trong kho',
  },
  {
    value: 'needs_maintenance',
    label: 'Cần bảo trì',
    desc: 'Cần vệ sinh, hiệu chuẩn hoặc dán lại tem QR',
    icon: 'construct',
    targetStatusText: 'Trạng thái → Bảo trì',
  },
  {
    value: 'damaged',
    label: 'Hư hỏng',
    desc: 'Mẫu bị trầy xước, nứt vỡ hoặc sai lệch chuẩn',
    icon: 'warning',
    targetStatusText: 'Trạng thái → Bảo trì',
  },
];

export function CheckInFormModal() {
  const { colors } = useAppTheme();
  const insets = useSafeInsets();
  const { selectedSample, activeForm, closeForm, checkInSample, settings } = useSamples();

  const [condition, setCondition] = useState<ReturnCondition>('normal');
  const [note, setNote] = useState('');
  const [returnedBy, setReturnedBy] = useState('');
  const [slotConfirmed, setSlotConfirmed] = useState(false);

  const isVisible = Boolean(selectedSample) && activeForm === 'checkin';

  useEffect(() => {
    if (isVisible && selectedSample) {
      setCondition('normal');
      setNote('');
      setReturnedBy(selectedSample.currentLoan?.borrowerName ?? 'Kỹ thuật viên Kho');
      setSlotConfirmed(false);
    }
  }, [isVisible, selectedSample]);

  if (!selectedSample || activeForm !== 'checkin') {
    return null;
  }

  const tray = selectedSample.trayId ? getTrayById(selectedSample.trayId) : null;
  const hasTraySlot = Boolean(tray && selectedSample.slotCode);

  const handleConfirm = () => {
    if (!slotConfirmed) return;
    void triggerScanSuccessHaptic(settings.hapticsEnabled);
    checkInSample(selectedSample.id, {
      condition,
      note,
      confirmedSlot: selectedSample.locationCode,
      returnedBy,
    });
  };

  return (
    <Modal visible={isVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeForm}>
      <KeyboardAvoidingView
        style={[styles.root, { backgroundColor: colors.groupedBackground }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Navigation Bar */}
        <View
          style={[
            styles.navBar,
            {
              paddingTop: Platform.OS === 'ios' ? 16 : Math.max(insets.top, 14),
              borderBottomColor: colors.separator,
              backgroundColor: colors.surface,
            },
          ]}
        >
          <Pressable onPress={closeForm} hitSlop={8}>
            <Text style={[styles.navBtnText, { color: colors.tint }]}>Huỷ</Text>
          </Pressable>
          <Text style={[styles.navTitle, { color: colors.text }]}>
            {selectedSample.status === 'maintenance'
              ? 'Hoàn tất Bảo trì'
              : 'Phiếu Trả Mẫu'}
          </Text>
          <Pressable onPress={handleConfirm} disabled={!slotConfirmed} hitSlop={8}>
            <Text
              style={[
                styles.navBtnText,
                styles.navBtnBold,
                { color: slotConfirmed ? colors.success : colors.textTertiary },
              ]}
            >
              Lưu
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Sample Info */}
          <View
            style={[
              styles.summaryCard,
              { backgroundColor: colors.surface, borderColor: colors.separator },
            ]}
          >
            <View style={[styles.locBadge, { backgroundColor: colors.trayBlue }]}>
              <Text style={styles.locBadgeText}>{selectedSample.locationCode}</Text>
            </View>
            <View style={styles.summaryInfo}>
              <Text style={[styles.summaryName, { color: colors.text }]} numberOfLines={2}>
                {selectedSample.name}
              </Text>
              <Text style={[styles.summaryPart, { color: colors.textSecondary }]}>
                P/N: {selectedSample.partNumber}
              </Text>
            </View>
          </View>

          {/* Returned By */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            NGƯỜI BÀN GIAO / TRẢ MẪU
          </Text>
          <TextInput
            value={returnedBy}
            onChangeText={setReturnedBy}
            placeholder="Nhập tên người trả mẫu"
            placeholderTextColor={colors.textTertiary}
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />

          {/* Condition Selector */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            TÌNH TRẠNG VẬT MẪU KHI TRẢ *
          </Text>
          <View style={styles.conditionsList}>
            {CONDITIONS.map((item) => {
              const selected = condition === item.value;
              const tone =
                item.value === 'normal'
                  ? colors.success
                  : item.value === 'needs_maintenance'
                    ? colors.warning
                    : colors.danger;
              return (
                <Pressable
                  key={item.value}
                  onPress={() => {
                    void triggerSelectionHaptic(settings.hapticsEnabled);
                    setCondition(item.value);
                  }}
                  style={[
                    styles.conditionCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: selected ? tone : colors.separator,
                      borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Ionicons name={item.icon} size={22} color={tone} />
                  <View style={styles.conditionBody}>
                    <View style={styles.conditionTop}>
                      <Text style={[styles.conditionTitle, { color: colors.text }]}>
                        {item.label}
                      </Text>
                      <Text style={[styles.conditionTarget, { color: tone }]}>
                        {item.targetStatusText}
                      </Text>
                    </View>
                    <Text style={[styles.conditionDesc, { color: colors.textSecondary }]}>
                      {item.desc}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Note */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            GHI CHÚ KIỂM TRA (TUỲ CHỌN)
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Ghi nhận tình trạng bề mặt, bao bì..."
            placeholderTextColor={colors.textTertiary}
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />

          {/* Shelf Slot Confirmation */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            XÁC NHẬN ĐÚNG VỊ TRÍ LƯU TRỮ *
          </Text>
          <View style={[styles.slotConfirmTray, { backgroundColor: colors.trayBlue }]}>
            {hasTraySlot && tray ? (
              <>
                <View style={styles.slotTrayHeader}>
                  <Text style={styles.slotTrayTitle}>
                    {tray.title.toUpperCase()} • {tray.label}
                  </Text>
                  <Text style={styles.slotTrayHint}>
                    Chạm vào ô {selectedSample.slotCode} để xác nhận
                  </Text>
                </View>

                <View style={styles.miniSlotsRow}>
                  {SLOT_ORDER.map((slot) => {
                    const isTarget = slot === selectedSample.slotCode;
                    const isDone = isTarget && slotConfirmed;
                    return (
                      <Pressable
                        key={slot}
                        disabled={!isTarget}
                        onPress={() => {
                          void triggerScanSuccessHaptic(settings.hapticsEnabled);
                          setSlotConfirmed((v) => !v);
                        }}
                        style={[
                          styles.miniSlot,
                          {
                            backgroundColor: isDone
                              ? colors.success
                              : isTarget
                                ? '#FFFFFF'
                                : 'rgba(255,255,255,0.16)',
                            borderColor: isTarget ? '#FFD60A' : 'rgba(255,255,255,0.28)',
                            borderWidth: isTarget ? 2 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.miniSlotText,
                            {
                              color: isDone
                                ? '#FFFFFF'
                                : isTarget
                                  ? '#0F3770'
                                  : 'rgba(255,255,255,0.72)',
                            },
                          ]}
                        >
                          {slot}
                        </Text>
                        {isTarget && (
                          <Ionicons
                            name={isDone ? 'checkmark-circle' : 'locate-outline'}
                            size={13}
                            color={isDone ? '#FFFFFF' : '#1D5FB8'}
                          />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : (
              <View style={styles.slotTrayHeader}>
                <Text style={styles.slotTrayTitle}>
                  VỊ TRÍ BẢO QUẢN: {selectedSample.storageLocation.toUpperCase()}
                </Text>
                <Text style={styles.slotTrayHint}>
                  Xác nhận đã đặt mẫu {selectedSample.appId} đúng vị trí tủ/kệ quy định
                </Text>
              </View>
            )}

            <Pressable
              onPress={() => {
                void triggerSelectionHaptic(settings.hapticsEnabled);
                setSlotConfirmed((v) => !v);
              }}
              style={styles.confirmCheckboxRow}
            >
              <Ionicons
                name={slotConfirmed ? 'checkbox' : 'square-outline'}
                size={22}
                color={slotConfirmed ? '#4ADE80' : '#FFFFFF'}
              />
              <Text style={styles.confirmCheckboxText}>
                Tôi xác nhận đã đặt vật mẫu đúng vào vị trí{' '}
                <Text style={{ fontWeight: '800' }}>{selectedSample.locationCode}</Text>
              </Text>
            </Pressable>
          </View>

          {/* Submit */}
          <Pressable
            onPress={handleConfirm}
            disabled={!slotConfirmed}
            style={({ pressed }) => [
              styles.submitBtn,
              {
                backgroundColor: slotConfirmed
                  ? condition === 'normal'
                    ? colors.success
                    : colors.warning
                  : colors.border,
                opacity: pressed && slotConfirmed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="checkmark-done" size={20} color="#FFFFFF" />
            <Text style={styles.submitBtnText}>
              {slotConfirmed
                ? 'Xác nhận trả mẫu về kệ'
                : `Vui lòng chạm xác nhận ô ${selectedSample.locationCode}`}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  navBar: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  navBtnText: {
    fontSize: 16,
  },
  navBtnBold: {
    fontWeight: '700',
  },
  content: {
    padding: 16,
    gap: 10,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  locBadge: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  locBadgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  summaryInfo: {
    flex: 1,
    gap: 2,
  },
  summaryName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  summaryPart: {
    fontSize: 12,
    fontFamily: 'monospace',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 8,
    marginLeft: 2,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  conditionsList: {
    gap: 8,
  },
  conditionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
  },
  conditionBody: {
    flex: 1,
    gap: 2,
  },
  conditionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  conditionTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  conditionTarget: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  conditionDesc: {
    fontSize: 12.5,
  },
  slotConfirmTray: {
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  slotTrayHeader: {
    gap: 2,
  },
  slotTrayTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  slotTrayHint: {
    color: 'rgba(255,255,255,0.84)',
    fontSize: 12,
  },
  miniSlotsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  miniSlot: {
    flex: 1,
    height: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  miniSlotText: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  confirmCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
  },
  confirmCheckboxText: {
    color: '#FFFFFF',
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  submitBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
});
