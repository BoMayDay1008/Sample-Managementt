import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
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

import { useSamples } from '@/context/SampleContext';
import { useAppTheme } from '@/context/ThemeContext';
import { formatDateVN } from '@/utils/date';
import { triggerScanSuccessHaptic, triggerSelectionHaptic } from '@/utils/feedback';

const DEPARTMENTS = ['QA/QC', 'R&D', 'Sản xuất', 'Kỹ thuật', 'Khuôn mẫu'];

function addDays(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(17, 0, 0, 0);
  return d;
}

export function CheckOutFormModal() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeInsets();
  const {
    selectedSample,
    activeForm,
    closeForm,
    checkOutSample,
    settings,
  } = useSamples();

  const [borrowerName, setBorrowerName] = useState('');
  const [department, setDepartment] = useState('QA/QC');
  const [purpose, setPurpose] = useState('');
  const [dueDate, setDueDate] = useState<Date>(() => addDays(3));
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isVisible = Boolean(selectedSample) && activeForm === 'checkout';

  useEffect(() => {
    if (isVisible) {
      setBorrowerName('');
      setDepartment('QA/QC');
      setPurpose('');
      setDueDate(addDays(3));
      setShowAndroidPicker(false);
      setErrorMsg(null);
    }
  }, [isVisible]);

  if (!selectedSample || activeForm !== 'checkout') {
    return null;
  }

  const handleDateChange = (_event: DateTimePickerEvent, picked?: Date) => {
    if (Platform.OS === 'android') {
      setShowAndroidPicker(false);
    }
    if (picked) {
      picked.setHours(17, 0, 0, 0);
      setDueDate(picked);
    }
  };

  const handleSubmit = () => {
    if (!borrowerName.trim()) {
      setErrorMsg('Vui lòng nhập họ tên người mượn.');
      return;
    }
    if (!department.trim()) {
      setErrorMsg('Vui lòng chọn hoặc nhập phòng ban.');
      return;
    }
    if (!purpose.trim()) {
      setErrorMsg('Vui lòng nhập mục đích sử dụng vật mẫu.');
      return;
    }

    void triggerScanSuccessHaptic(settings.hapticsEnabled);
    checkOutSample(selectedSample.id, {
      borrowerName,
      department,
      purpose,
      dueDate: dueDate.toISOString(),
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
          <Text style={[styles.navTitle, { color: colors.text }]}>Phiếu Mượn Mẫu</Text>
          <Pressable onPress={handleSubmit} hitSlop={8}>
            <Text style={[styles.navBtnText, styles.navBtnBold, { color: colors.tint }]}>
              Xác nhận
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
          {/* Sample Header Summary */}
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
                {selectedSample.appId} • {selectedSample.sampleCode} • P/N: {selectedSample.partNumber}
              </Text>
            </View>
          </View>

          {errorMsg && (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: colors.status.overdue.softBg,
                  borderColor: colors.status.overdue.border,
                },
              ]}
            >
              <Ionicons name="alert-circle" size={18} color={colors.danger} />
              <Text style={[styles.errorText, { color: colors.danger }]}>{errorMsg}</Text>
            </View>
          )}

          {/* Borrower Name */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            TÊN NGƯỜI MƯỢN *
          </Text>
          <TextInput
            value={borrowerName}
            onChangeText={(t) => {
              setBorrowerName(t);
              setErrorMsg(null);
            }}
            placeholder="Ví dụ: Nguyễn Văn An"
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

          {/* Department */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            PHÒNG BAN *
          </Text>
          <View style={styles.chipsRow}>
            {DEPARTMENTS.map((dept) => {
              const active = department === dept;
              return (
                <Pressable
                  key={dept}
                  onPress={() => {
                    void triggerSelectionHaptic(settings.hapticsEnabled);
                    setDepartment(dept);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.tint : colors.surface,
                      borderColor: active ? colors.tint : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? '#FFFFFF' : colors.text },
                    ]}
                  >
                    {dept}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            value={department}
            onChangeText={setDepartment}
            placeholder="Hoặc nhập tên phòng ban khác..."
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

          {/* Purpose */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            MỤC ĐÍCH SỬ DỤNG *
          </Text>
          <TextInput
            value={purpose}
            onChangeText={(t) => {
              setPurpose(t);
              setErrorMsg(null);
            }}
            placeholder="Ví dụ: Đo CMM kiểm tra kích thước lô sản xuất mới"
            placeholderTextColor={colors.textTertiary}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            style={[
              styles.input,
              styles.textArea,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />

          {/* Due Date Picker */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            HẠN TRẢ MẪU ({formatDateVN(dueDate.toISOString())})
          </Text>
          <View style={styles.chipsRow}>
            {[1, 3, 7, 14].map((d) => (
              <Pressable
                key={d}
                onPress={() => {
                  void triggerSelectionHaptic(settings.hapticsEnabled);
                  setDueDate(addDays(d));
                }}
                style={[
                  styles.chip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.chipText, { color: colors.tint }]}>+{d} ngày</Text>
              </Pressable>
            ))}
          </View>

          <View
            style={[
              styles.pickerCard,
              { backgroundColor: colors.surface, borderColor: colors.separator },
            ]}
          >
            {Platform.OS === 'ios' ? (
              <DateTimePicker
                value={dueDate}
                mode="date"
                display="inline"
                minimumDate={new Date()}
                themeVariant={isDark ? 'dark' : 'light'}
                onChange={handleDateChange}
              />
            ) : Platform.OS === 'android' ? (
              <View style={styles.androidDateRow}>
                <Pressable
                  onPress={() => setShowAndroidPicker(true)}
                  style={[styles.androidDateBtn, { borderColor: colors.tint }]}
                >
                  <Ionicons name="calendar-outline" size={18} color={colors.tint} />
                  <Text style={[styles.androidDateText, { color: colors.tint }]}>
                    Chọn ngày trả: {formatDateVN(dueDate.toISOString())}
                  </Text>
                </Pressable>
                {showAndroidPicker && (
                  <DateTimePicker
                    value={dueDate}
                    mode="date"
                    display="default"
                    minimumDate={new Date()}
                    onChange={handleDateChange}
                  />
                )}
              </View>
            ) : (
              <View style={styles.webDateRow}>
                <Ionicons name="calendar-outline" size={18} color={colors.tint} />
                <Text style={[styles.webDateLabel, { color: colors.text }]}>
                  Ngày hẹn trả dự kiến: {formatDateVN(dueDate.toISOString())}
                </Text>
              </View>
            )}
          </View>

          {/* Submit CTA */}
          <Pressable
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.submitBtn,
              { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
            <Text style={styles.submitBtnText}>Xác nhận mượn mẫu</Text>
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
    marginBottom: 4,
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 6,
    marginLeft: 2,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  textArea: {
    minHeight: 84,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  pickerCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 8,
    overflow: 'hidden',
  },
  androidDateRow: {
    padding: 6,
  },
  androidDateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  androidDateText: {
    fontSize: 14,
    fontWeight: '600',
  },
  webDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
  },
  webDateLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  submitBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
