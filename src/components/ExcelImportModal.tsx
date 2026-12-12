import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeInsets } from '@/hooks/useSafeInsets';

import { StatusBadge } from '@/components/StatusBadge';
import { useSamples } from '@/context/SampleContext';
import { useAppTheme } from '@/context/ThemeContext';
import { ImportMode, ImportSummary } from '@/types/sample';
import { isSampleExpired } from '@/utils/date';
import {
  applyIqcImportOptions,
  downloadSampleTemplateExcel,
  ExcelParseResult,
  IQC_EXPORT_HEADERS,
  pickAndParseExcelFile,
} from '@/utils/excelImportExport';
import {
  triggerErrorHaptic,
  triggerScanSuccessHaptic,
  triggerSelectionHaptic,
} from '@/utils/feedback';

export function ExcelImportModal() {
  const insets = useSafeInsets();
  const { colors, isDark } = useAppTheme();
  const { importModalVisible, closeImportModal, importSamples, settings } = useSamples();

  const [picking, setPicking] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [parseResult, setParseResult] = useState<ExcelParseResult | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [autoFlagExpired, setAutoFlagExpired] = useState(false);
  const [autoAssignTrays, setAutoAssignTrays] = useState(false);
  const [showWarnings, setShowWarnings] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmReplaceWeb, setConfirmReplaceWeb] = useState(false);
  const [doneSummary, setDoneSummary] = useState<ImportSummary | null>(null);

  useEffect(() => {
    if (importModalVisible) {
      setParseResult(null);
      setImportMode('merge');
      setAutoFlagExpired(false);
      setAutoAssignTrays(false);
      setShowWarnings(false);
      setShowErrors(false);
      setErrorMsg(null);
      setConfirmReplaceWeb(false);
      setDoneSummary(null);
    }
  }, [importModalVisible]);

  const previewItems = useMemo(() => {
    if (!parseResult) return [];
    return applyIqcImportOptions(parseResult.validRows, {
      autoFlagExpired,
      autoAssignTrays,
    });
  }, [parseResult, autoFlagExpired, autoAssignTrays]);

  const previewTop10 = useMemo(() => previewItems.slice(0, 10), [previewItems]);

  const handlePickFile = async () => {
    void triggerSelectionHaptic(settings.hapticsEnabled);
    setErrorMsg(null);
    setDoneSummary(null);
    setConfirmReplaceWeb(false);
    setPicking(true);
    try {
      const result = await pickAndParseExcelFile();
      if (result) {
        setParseResult(result);
        setShowErrors(result.validRows.length === 0 && result.invalidRows.length > 0);
        setShowWarnings(false);
        if (result.validRows.length > 0) {
          void triggerScanSuccessHaptic(settings.hapticsEnabled);
        } else {
          void triggerErrorHaptic(settings.hapticsEnabled);
        }
      }
    } catch (err) {
      void triggerErrorHaptic(settings.hapticsEnabled);
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể đọc tệp Excel đã chọn.'
      );
    } finally {
      setPicking(false);
    }
  };

  const handleDownloadTemplate = async () => {
    void triggerSelectionHaptic(settings.hapticsEnabled);
    setErrorMsg(null);
    setDownloadingTemplate(true);
    try {
      await downloadSampleTemplateExcel();
      void triggerScanSuccessHaptic(settings.hapticsEnabled);
    } catch (err) {
      void triggerErrorHaptic(settings.hapticsEnabled);
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tạo tệp Excel mẫu IQC.'
      );
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const executeImport = () => {
    if (previewItems.length === 0) return;
    const summary = importSamples(previewItems, importMode);
    void triggerScanSuccessHaptic(settings.hapticsEnabled);
    setDoneSummary(summary);
    setConfirmReplaceWeb(false);

    if (Platform.OS !== 'web') {
      const detailText =
        summary.mode === 'replace'
          ? `Đã thay thế toàn bộ danh sách với ${summary.totalImported} mẫu chuẩn IQC.`
          : `Đã thêm mới ${summary.added} mẫu và cập nhật ${summary.updated} mẫu theo AppID.`;
      Alert.alert('Nhập Excel IQC thành công', detailText, [
        { text: 'Đóng', onPress: closeImportModal },
      ]);
    }
  };

  const handleConfirmPress = () => {
    if (previewItems.length === 0) return;
    void triggerSelectionHaptic(settings.hapticsEnabled);

    if (importMode === 'replace') {
      if (Platform.OS === 'web') {
        if (!confirmReplaceWeb) {
          setConfirmReplaceWeb(true);
          return;
        }
        executeImport();
        return;
      }

      Alert.alert(
        'Xác nhận thay thế toàn bộ',
        `Thao tác này sẽ xóa toàn bộ danh sách hiện tại và nạp ${previewItems.length} mẫu từ sheet "${parseResult?.sheetName}". Bạn có chắc chắn?`,
        [
          { text: 'Huỷ', style: 'cancel' },
          { text: 'Thay thế toàn bộ', style: 'destructive', onPress: executeImport },
        ]
      );
      return;
    }

    executeImport();
  };

  if (!importModalVisible) {
    return null;
  }

  const warningTotal =
    (parseResult?.expiredCount ?? 0) +
    (parseResult?.missingConditionCount ?? 0) +
    (parseResult?.duplicateSampleCodeCount ?? 0);

  return (
    <Modal
      visible={importModalVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={closeImportModal}
    >
      <View style={[styles.root, { backgroundColor: colors.groupedBackground }]}>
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
          <Pressable onPress={closeImportModal} hitSlop={8}>
            <Text style={[styles.navBtnText, { color: colors.tint }]}>Đóng</Text>
          </Pressable>
          <Text style={[styles.navTitle, { color: colors.text }]}>
            Nhập Excel Chuẩn IQC
          </Text>
          {parseResult && !doneSummary ? (
            <Pressable onPress={handlePickFile} disabled={picking} hitSlop={8}>
              <Text style={[styles.navBtnText, { color: colors.tint }]}>Chọn lại</Text>
            </Pressable>
          ) : (
            <View style={{ width: 52 }} />
          )}
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 26) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {errorMsg && (
            <View
              style={[
                styles.banner,
                {
                  backgroundColor: colors.status.overdue.softBg,
                  borderColor: colors.status.overdue.border,
                },
              ]}
            >
              <Ionicons name="alert-circle" size={20} color={colors.danger} />
              <Text style={[styles.bannerText, { color: colors.danger }]}>
                {errorMsg}
              </Text>
            </View>
          )}

          {doneSummary ? (
            /* Step 3: Completion Card */
            <View
              style={[
                styles.successCard,
                { backgroundColor: colors.surface, borderColor: colors.status.in_stock.border },
              ]}
            >
              <View
                style={[
                  styles.successIconCircle,
                  { backgroundColor: colors.status.in_stock.softBg },
                ]}
              >
                <Ionicons name="checkmark-circle" size={44} color={colors.success} />
              </View>
              <Text style={[styles.successTitle, { color: colors.text }]}>
                Nhập dữ liệu IQC thành công!
              </Text>
              <Text style={[styles.successDesc, { color: colors.textSecondary }]}>
                {doneSummary.mode === 'replace'
                  ? `Đã thay thế toàn bộ danh sách với ${doneSummary.totalImported} mẫu chuẩn IQC.`
                  : `Đã thêm mới ${doneSummary.added} mẫu và cập nhật ${doneSummary.updated} mẫu theo AppID.`}
              </Text>
              <Pressable
                onPress={closeImportModal}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1, width: '100%' },
                ]}
              >
                <Text style={styles.primaryBtnText}>Hoàn tất</Text>
              </Pressable>
            </View>
          ) : !parseResult ? (
            /* Step 1: Select File & Download 18-Column IQC Template */
            <>
              <View
                style={[
                  styles.heroCard,
                  { backgroundColor: colors.surface, borderColor: colors.separator },
                ]}
              >
                <View style={[styles.heroIcon, { backgroundColor: colors.tintSoft }]}>
                  <Ionicons name="document-attach-outline" size={32} color={colors.tint} />
                </View>
                <Text style={[styles.heroTitle, { color: colors.text }]}>
                  Nhập file Excel IQC 18 cột
                </Text>
                <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
                  Tự động ưu tiên đọc sheet "Kho dữ liệu" (hoặc sheet đầu tiên) từ file .xlsx, .xls, .csv, tự làm sạch khoảng trắng, chuẩn hóa ngày tháng và hỗ trợ 500+ mẫu mượt mà.
                </Text>

                <Pressable
                  onPress={handlePickFile}
                  disabled={picking}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    {
                      backgroundColor: colors.tint,
                      opacity: pressed || picking ? 0.8 : 1,
                      width: '100%',
                    },
                  ]}
                >
                  {picking ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="folder-open-outline" size={20} color="#FFFFFF" />
                  )}
                  <Text style={styles.primaryBtnText}>
                    {picking ? 'Đang xử lý tệp...' : 'Chọn file Excel (.xlsx, .xls, .csv)'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleDownloadTemplate}
                  disabled={downloadingTemplate}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                      opacity: pressed || downloadingTemplate ? 0.8 : 1,
                      width: '100%',
                    },
                  ]}
                >
                  {downloadingTemplate ? (
                    <ActivityIndicator size="small" color={colors.tint} />
                  ) : (
                    <Ionicons name="download-outline" size={18} color={colors.tint} />
                  )}
                  <Text style={[styles.secondaryBtnText, { color: colors.tint }]}>
                    Tải file Excel mẫu (18 cột chuẩn IQC)
                  </Text>
                </Pressable>
              </View>

              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                18 CỘT CHUẨN IQC ĐƯỢC HỖ TRỢ (SHEET "KHO DỮ LIỆU")
              </Text>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.separator, padding: 14 },
                ]}
              >
                <View style={styles.colsWrap}>
                  {IQC_EXPORT_HEADERS.map((header, idx) => (
                    <View
                      key={header}
                      style={[
                        styles.colTag,
                        { backgroundColor: colors.surfaceSecondary },
                      ]}
                    >
                      <Text style={[styles.colTagText, { color: colors.text }]}>
                        {idx + 1}. {header}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </>
          ) : (
            /* Step 2: Preview & IQC Options */
            <>
              {/* File & Sheet Info */}
              <View
                style={[
                  styles.fileBanner,
                  { backgroundColor: colors.surface, borderColor: colors.separator },
                ]}
              >
                <Ionicons name="document-text" size={22} color={colors.tint} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
                    {parseResult.fileName}
                  </Text>
                  <Text style={[styles.fileSub, { color: colors.textSecondary }]}>
                    Sheet: <Text style={{ fontWeight: '700' }}>{parseResult.sheetName}</Text> • Đọc {parseResult.totalRows} dòng
                  </Text>
                </View>
              </View>

              {/* 3 Summary Metric Cards */}
              <View style={styles.statsRow}>
                <View
                  style={[
                    styles.statBox,
                    {
                      backgroundColor: colors.status.in_stock.softBg,
                      borderColor: colors.status.in_stock.border,
                    },
                  ]}
                >
                  <Text style={[styles.statNum, { color: colors.success }]}>
                    {parseResult.validRows.length}
                  </Text>
                  <Text
                    style={[
                      styles.statLabel,
                      { color: colors.status.in_stock.textOnSoft },
                    ]}
                  >
                    Hợp lệ
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    if (warningTotal > 0) setShowWarnings((v) => !v);
                  }}
                  style={[
                    styles.statBox,
                    {
                      backgroundColor:
                        warningTotal > 0
                          ? colors.status.maintenance.softBg
                          : colors.surface,
                      borderColor:
                        warningTotal > 0
                          ? colors.status.maintenance.border
                          : colors.separator,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statNum,
                      { color: warningTotal > 0 ? colors.warning : colors.textTertiary },
                    ]}
                  >
                    {warningTotal}
                  </Text>
                  <Text
                    style={[
                      styles.statLabel,
                      {
                        color:
                          warningTotal > 0
                            ? colors.status.maintenance.textOnSoft
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    {warningTotal > 0
                      ? showWarnings
                        ? 'Cảnh báo (Ẩn)'
                        : 'Cảnh báo (Xem)'
                      : 'Cảnh báo'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    if (parseResult.invalidRows.length > 0) setShowErrors((v) => !v);
                  }}
                  style={[
                    styles.statBox,
                    {
                      backgroundColor:
                        parseResult.invalidRows.length > 0
                          ? colors.status.overdue.softBg
                          : colors.surface,
                      borderColor:
                        parseResult.invalidRows.length > 0
                          ? colors.status.overdue.border
                          : colors.separator,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statNum,
                      {
                        color:
                          parseResult.invalidRows.length > 0
                            ? colors.danger
                            : colors.textTertiary,
                      },
                    ]}
                  >
                    {parseResult.invalidRows.length}
                  </Text>
                  <Text
                    style={[
                      styles.statLabel,
                      {
                        color:
                          parseResult.invalidRows.length > 0
                            ? colors.status.overdue.textOnSoft
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    {parseResult.invalidRows.length > 0 ? 'Lỗi (Xem)' : 'Dòng lỗi'}
                  </Text>
                </Pressable>
              </View>

              {/* Warnings Breakdown */}
              {showWarnings && warningTotal > 0 && (
                <View
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.status.maintenance.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.errorHeader,
                      { backgroundColor: colors.status.maintenance.softBg },
                    ]}
                  >
                    <Ionicons name="alert-circle" size={16} color={colors.warning} />
                    <Text
                      style={[
                        styles.errorHeaderText,
                        { color: colors.status.maintenance.textOnSoft },
                      ]}
                    >
                      Cảnh báo dữ liệu IQC (vẫn cho phép nhập)
                    </Text>
                  </View>
                  <View style={styles.warningSummaryList}>
                    <Text style={[styles.warningBullet, { color: colors.text }]}>
                      • Quá Ngày hết hiệu lực: <Text style={styles.bold}>{parseResult.expiredCount}</Text> mẫu
                    </Text>
                    <Text style={[styles.warningBullet, { color: colors.text }]}>
                      • Thiếu cột Tình trạng (sẽ hiển thị "Chưa xác định"): <Text style={styles.bold}>{parseResult.missingConditionCount}</Text> mẫu
                    </Text>
                    <Text style={[styles.warningBullet, { color: colors.text }]}>
                      • Trùng Mã mẫu (vẫn giữ theo AppID riêng): <Text style={styles.bold}>{parseResult.duplicateSampleCodeCount}</Text> dòng
                    </Text>
                  </View>
                  {parseResult.warnings.slice(0, 8).map((w, idx) => (
                    <View
                      key={`${w.appId}-${idx}`}
                      style={[
                        styles.errorRow,
                        { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
                      ]}
                    >
                      <Text style={[styles.warningLine, { color: colors.textSecondary }]}>
                        Dòng {w.rowNumber} ({w.appId}): {w.message}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Invalid Rows Breakdown */}
              {showErrors && parseResult.invalidRows.length > 0 && (
                <View
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.status.overdue.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.errorHeader,
                      { backgroundColor: colors.status.overdue.softBg },
                    ]}
                  >
                    <Ionicons name="warning" size={16} color={colors.danger} />
                    <Text
                      style={[
                        styles.errorHeaderText,
                        { color: colors.status.overdue.textOnSoft },
                      ]}
                    >
                      Dòng lỗi bị bỏ qua ({parseResult.invalidRows.length})
                    </Text>
                  </View>
                  {parseResult.invalidRows.map((err, idx) => (
                    <View
                      key={`${err.rowNumber}-${idx}`}
                      style={[
                        styles.errorRow,
                        idx < parseResult.invalidRows.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: colors.separator,
                        },
                      ]}
                    >
                      <Text style={[styles.errorRowTitle, { color: colors.danger }]}>
                        Dòng {err.rowNumber} {err.appId ? `(${err.appId})` : ''}
                      </Text>
                      <Text style={[styles.errorRowReason, { color: colors.textSecondary }]}>
                        {err.reason}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {previewItems.length > 0 && (
                <>
                  {/* IQC Import Smart Options */}
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                    TUỲ CHỌN XỬ LÝ KHI NHẬP
                  </Text>
                  <View
                    style={[
                      styles.card,
                      { backgroundColor: colors.surface, borderColor: colors.separator },
                    ]}
                  >
                    <View
                      style={[
                        styles.switchRow,
                        { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
                      ]}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.switchTitle, { color: colors.text }]}>
                          Tự động gắn nhãn Quá hạn khi hết hiệu lực
                        </Text>
                        <Text style={[styles.switchSub, { color: colors.textSecondary }]}>
                          {autoFlagExpired
                            ? 'Mẫu quá Ngày hết hiệu lực chuyển sang "Quá hạn"'
                            : 'Giữ trạng thái Trong kho + hiện huy hiệu "Hết hiệu lực"'}
                        </Text>
                      </View>
                      <Switch
                        value={autoFlagExpired}
                        onValueChange={setAutoFlagExpired}
                        trackColor={{ false: colors.border, true: colors.danger }}
                      />
                    </View>

                    <View style={styles.switchRow}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.switchTitle, { color: colors.text }]}>
                          Tự động gợi ý phân Khay 1–4 theo từ khóa
                        </Text>
                        <Text style={[styles.switchSub, { color: colors.textSecondary }]}>
                          AIR/C → Khay 2, CASE/COVER → Khay 3, Ngoại quan → Khay 1; còn lại giữ nguyên Vị trí bảo quản
                        </Text>
                      </View>
                      <Switch
                        value={autoAssignTrays}
                        onValueChange={setAutoAssignTrays}
                        trackColor={{ false: colors.border, true: colors.tint }}
                      />
                    </View>
                  </View>

                  {/* Import Mode */}
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                    CHẾ ĐỘ NHẬP DỮ LIỆU
                  </Text>
                  <View style={styles.modeGroup}>
                    <Pressable
                      onPress={() => {
                        void triggerSelectionHaptic(settings.hapticsEnabled);
                        setImportMode('merge');
                        setConfirmReplaceWeb(false);
                      }}
                      style={[
                        styles.modeCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor:
                            importMode === 'merge' ? colors.tint : colors.separator,
                          borderWidth: importMode === 'merge' ? 2 : StyleSheet.hairlineWidth,
                        },
                      ]}
                    >
                      <Ionicons
                        name={importMode === 'merge' ? 'radio-button-on' : 'radio-button-off'}
                        size={20}
                        color={importMode === 'merge' ? colors.tint : colors.textTertiary}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.modeTitle, { color: colors.text }]}>
                          Gộp & Cập nhật theo AppID (Mặc định)
                        </Text>
                        <Text style={[styles.modeDesc, { color: colors.textSecondary }]}>
                          Trùng AppID sẽ cập nhật từ Excel (giữ nguyên lịch sử mượn/trả cũ); chưa có sẽ thêm mới.
                        </Text>
                      </View>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        void triggerSelectionHaptic(settings.hapticsEnabled);
                        setImportMode('replace');
                        setConfirmReplaceWeb(false);
                      }}
                      style={[
                        styles.modeCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor:
                            importMode === 'replace' ? colors.danger : colors.separator,
                          borderWidth: importMode === 'replace' ? 2 : StyleSheet.hairlineWidth,
                        },
                      ]}
                    >
                      <Ionicons
                        name={
                          importMode === 'replace' ? 'radio-button-on' : 'radio-button-off'
                        }
                        size={20}
                        color={importMode === 'replace' ? colors.danger : colors.textTertiary}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.modeTitle, { color: colors.text }]}>
                          Thay thế toàn bộ dữ liệu
                        </Text>
                        <Text style={[styles.modeDesc, { color: colors.textSecondary }]}>
                          Xóa danh sách hiện tại và nạp mới toàn bộ từ file Excel này.
                        </Text>
                      </View>
                    </Pressable>
                  </View>

                  {confirmReplaceWeb && importMode === 'replace' && (
                    <View
                      style={[
                        styles.banner,
                        {
                          backgroundColor: colors.status.overdue.softBg,
                          borderColor: colors.status.overdue.border,
                        },
                      ]}
                    >
                      <Ionicons name="warning" size={20} color={colors.danger} />
                      <Text style={[styles.bannerText, { color: colors.danger }]}>
                        Cảnh báo: Toàn bộ danh sách hiện tại sẽ bị thay bằng {previewItems.length} mẫu mới. Nhấn lại nút bên dưới để xác nhận.
                      </Text>
                    </View>
                  )}

                  {/* First 10 Rows Preview */}
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                    XEM TRƯỚC 10 DÒNG ĐẦU TIÊN ({previewItems.length} MẪU)
                  </Text>
                  <View
                    style={[
                      styles.card,
                      { backgroundColor: colors.surface, borderColor: colors.separator },
                    ]}
                  >
                    {previewTop10.map((item, idx) => {
                      const expired = isSampleExpired(item.expiryDate);
                      return (
                        <View
                          key={`${item.appId}-${idx}`}
                          style={[
                            styles.previewRow,
                            idx < previewTop10.length - 1 && {
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: colors.separator,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.locPill,
                              { backgroundColor: isDark ? '#174D99' : colors.trayBlue },
                            ]}
                          >
                            <Text style={styles.locPillText}>{item.appId}</Text>
                          </View>
                          <View style={styles.previewInfo}>
                            <Text
                              style={[styles.previewName, { color: colors.text }]}
                              numberOfLines={1}
                            >
                              {item.name}
                            </Text>
                            <Text
                              style={[styles.previewPart, { color: colors.textSecondary }]}
                              numberOfLines={1}
                            >
                              {item.sampleCode} • {item.partNumber} • {item.locationCode}
                            </Text>
                            {expired && (
                              <Text style={[styles.expiredMini, { color: colors.danger }]}>
                                Hết hiệu lực
                              </Text>
                            )}
                          </View>
                          <StatusBadge status={item.status} compact />
                        </View>
                      );
                    })}

                    {previewItems.length > 10 && (
                      <View
                        style={[
                          styles.moreFooter,
                          { borderTopColor: colors.separator },
                        ]}
                      >
                        <Text style={[styles.moreFooterText, { color: colors.textSecondary }]}>
                          ... và {previewItems.length - 10} mẫu khác sẵn sàng nhập
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Final Confirm CTA */}
                  <Pressable
                    onPress={handleConfirmPress}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      {
                        backgroundColor:
                          importMode === 'replace' ? colors.danger : colors.success,
                        opacity: pressed ? 0.85 : 1,
                        marginTop: 6,
                      },
                    ]}
                  >
                    <Ionicons name="checkmark-done-circle" size={20} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      {confirmReplaceWeb && importMode === 'replace'
                        ? `Xác nhận xóa cũ & nhập ${previewItems.length} mẫu`
                        : `Xác nhận nhập ${previewItems.length} mẫu IQC`}
                    </Text>
                  </Pressable>
                </>
              )}
            </>
          )}
        </ScrollView>
      </View>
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
    fontWeight: '600',
  },
  content: {
    padding: 16,
    gap: 12,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  bannerText: {
    fontSize: 13.5,
    fontWeight: '600',
    flex: 1,
    lineHeight: 18,
  },
  heroCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  heroSub: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 6,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 6,
    marginLeft: 4,
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  colsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  colTag: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  colTagText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  fileBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  fileName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  fileSub: {
    fontSize: 12,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  statNum: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorHeaderText: {
    fontSize: 13,
    fontWeight: '700',
  },
  warningSummaryList: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  warningBullet: {
    fontSize: 13,
    lineHeight: 18,
  },
  bold: {
    fontWeight: '700',
  },
  warningLine: {
    fontSize: 12,
  },
  errorRow: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 3,
  },
  errorRowTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  errorRowReason: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  switchSub: {
    fontSize: 12,
    lineHeight: 16,
  },
  modeGroup: {
    gap: 8,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 14,
  },
  modeTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  modeDesc: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  locPill: {
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 8,
  },
  locPillText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  previewInfo: {
    flex: 1,
    gap: 2,
  },
  previewName: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  previewPart: {
    fontSize: 11.5,
    fontFamily: 'monospace',
  },
  expiredMini: {
    fontSize: 11,
    fontWeight: '700',
  },
  moreFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    alignItems: 'center',
  },
  moreFooterText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  successCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  successIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  successDesc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 6,
  },
});
