import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeInsets } from '@/hooks/useSafeInsets';

import { StatusBadge } from '@/components/StatusBadge';
import { TRAYS } from '@/constants/rack';
import { STATUS_META } from '@/constants/theme';
import { useSamples } from '@/context/SampleContext';
import { useAppTheme } from '@/context/ThemeContext';
import { SampleStatus } from '@/types/sample';
import { formatDateTimeVN, formatDateVN, getOverdueDays, isSampleExpired } from '@/utils/date';
import { triggerSelectionHaptic } from '@/utils/feedback';

const STATUS_WIDGET_ORDER: SampleStatus[] = [
  'in_stock',
  'checked_out',
  'overdue',
  'maintenance',
];

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeInsets();
  const { colors, isDark, toggleTheme } = useAppTheme();
  const {
    samples,
    stats,
    settings,
    openSampleDetail,
    openCheckInForm,
    openImportModal,
    setRackFilter,
  } = useSamples();

  const [searchQuery, setSearchQuery] = useState('');

  const topPadding = Math.max(insets.top + 8, 16);
  const bottomPadding = 68 + Math.max(insets.bottom, 8) + 18;

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { items: [], totalMatches: 0 };
    const matched = samples.filter(
      (s) =>
        s.appId.toLowerCase().includes(q) ||
        s.sampleCode.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.partNumber.toLowerCase().includes(q) ||
        s.locationCode.toLowerCase().includes(q) ||
        s.storageLocation.toLowerCase().includes(q) ||
        s.manager.toLowerCase().includes(q)
    );
    return {
      items: matched.slice(0, 12),
      totalMatches: matched.length,
    };
  }, [samples, searchQuery]);

  const overdueSamples = useMemo(
    () =>
      samples
        .filter((s) => s.status === 'overdue')
        .sort(
          (a, b) =>
            getOverdueDays(b.currentLoan?.dueDate) -
            getOverdueDays(a.currentLoan?.dueDate)
        ),
    [samples]
  );

  const recentAuditEvents = useMemo(() => {
    const flat = samples.flatMap((s) =>
      s.history.slice(0, 3).map((evt) => ({
        ...evt,
        sampleId: s.id,
        sampleName: s.name,
        appId: s.appId,
      }))
    );
    return flat
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 5);
  }, [samples]);

  const navigateToRack = (opts: {
    trayId?: 1 | 2 | 3 | 4 | 'all';
    status?: SampleStatus | 'all';
    onlyExpired?: boolean;
    query?: string;
  }) => {
    void triggerSelectionHaptic(settings.hapticsEnabled);
    setRackFilter({
      trayId: opts.trayId ?? 'all',
      status: opts.status ?? 'all',
      query: opts.query ?? '',
      manager: 'all',
      receivingDept: 'all',
      onlyExpired: opts.onlyExpired ?? false,
      storageLocation: 'all',
    });
    router.push('/rack');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.groupedBackground }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPadding, paddingBottom: bottomPadding },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Large iOS Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerTitles}>
            <Text style={[styles.kicker, { color: colors.tint }]}>
              HỆ THỐNG MẪU CHUẨN IQC
            </Text>
            <Text style={[styles.largeTitle, { color: colors.text }]}>
              Quản lý Vật mẫu
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => {
                void triggerSelectionHaptic(settings.hapticsEnabled);
                openImportModal();
              }}
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  backgroundColor: colors.surface,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: colors.separator,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons name="cloud-upload-outline" size={19} color={colors.tint} />
            </Pressable>

            <Pressable
              onPress={() => {
                void triggerSelectionHaptic(settings.hapticsEnabled);
                router.push('/scanner');
              }}
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  backgroundColor: colors.tintSoft,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons name="qr-code-outline" size={20} color={colors.tint} />
            </Pressable>

            <Pressable
              onPress={() => {
                void triggerSelectionHaptic(settings.hapticsEnabled);
                toggleTheme();
              }}
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  backgroundColor: colors.surface,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: colors.separator,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons
                name={isDark ? 'sunny' : 'moon'}
                size={19}
                color={isDark ? '#FFD60A' : colors.text}
              />
            </Pressable>
          </View>
        </View>

        {/* Search Bar */}
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.surface,
              borderColor: colors.separator,
            },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.textTertiary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Tìm AppID, Mã mẫu, Mã SP, Tên, Tủ/Khay..."
            placeholderTextColor={colors.textTertiary}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </Pressable>
          )}
        </View>

        {/* Live Search Results */}
        {searchQuery.trim().length > 0 && (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.separator },
            ]}
          >
            {searchMatches.items.length === 0 ? (
              <View style={styles.emptySearchRow}>
                <Text style={[styles.emptySearchText, { color: colors.textSecondary }]}>
                  Không tìm thấy vật mẫu phù hợp "{searchQuery.trim()}"
                </Text>
              </View>
            ) : (
              <>
                {searchMatches.items.map((item, idx) => (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      void triggerSelectionHaptic(settings.hapticsEnabled);
                      openSampleDetail(item.id);
                    }}
                    style={({ pressed }) => [
                      styles.searchResultRow,
                      idx < searchMatches.items.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.separator,
                      },
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <View style={[styles.miniLocPill, { backgroundColor: colors.trayBlue }]}>
                      <Text style={styles.miniLocText}>{item.appId}</Text>
                    </View>
                    <View style={styles.searchResultInfo}>
                      <Text style={[styles.searchResultTitle, { color: colors.text }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={[styles.searchResultPart, { color: colors.textSecondary }]} numberOfLines={1}>
                        {item.sampleCode} • {item.partNumber} • {item.locationCode}
                      </Text>
                    </View>
                    <StatusBadge status={item.status} compact />
                  </Pressable>
                ))}
                {searchMatches.totalMatches > 12 && (
                  <Pressable
                    onPress={() => navigateToRack({ query: searchQuery.trim() })}
                    style={[styles.moreSearchBtn, { borderTopColor: colors.separator }]}
                  >
                    <Text style={[styles.moreSearchText, { color: colors.tint }]}>
                      Xem tất cả {searchMatches.totalMatches} kết quả trong Kệ mẫu →
                    </Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        )}

        {/* Status Widgets Grid (2x2) + Expired Pill */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Thống kê ({stats.total} mẫu)
          </Text>
          <View style={styles.headerRightLinks}>
            {stats.expired > 0 && (
              <Pressable
                onPress={() => navigateToRack({ onlyExpired: true })}
                style={[
                  styles.expiredHeaderPill,
                  { backgroundColor: colors.status.overdue.softBg },
                ]}
              >
                <Ionicons name="time" size={12} color={colors.danger} />
                <Text style={[styles.expiredHeaderText, { color: colors.danger }]}>
                  {stats.expired} hết hiệu lực
                </Text>
              </Pressable>
            )}
            <Pressable onPress={() => navigateToRack({})}>
              <Text style={[styles.sectionLink, { color: colors.tint }]}>Xem tất cả</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.widgetsGrid}>
          {STATUS_WIDGET_ORDER.map((status) => {
            const meta = STATUS_META[status];
            const palette = colors.status[status];
            const count = stats[status];
            const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;

            return (
              <Pressable
                key={status}
                onPress={() => navigateToRack({ status })}
                style={({ pressed }) => [
                  styles.widgetCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor:
                      status === 'overdue' && count > 0
                        ? palette.border
                        : colors.separator,
                    borderWidth: status === 'overdue' && count > 0 ? 1.5 : StyleSheet.hairlineWidth,
                    opacity: pressed ? 0.85 : 1,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                ]}
              >
                <View style={styles.widgetTop}>
                  <View
                    style={[
                      styles.widgetIconBox,
                      { backgroundColor: palette.softBg },
                    ]}
                  >
                    <Ionicons name={meta.icon} size={20} color={palette.color} />
                  </View>
                  <Text style={[styles.widgetPct, { color: colors.textTertiary }]}>
                    {pct}%
                  </Text>
                </View>

                <Text style={[styles.widgetCount, { color: colors.text }]}>{count}</Text>
                <View style={styles.widgetBottom}>
                  <Text style={[styles.widgetLabel, { color: colors.textSecondary }]}>
                    {meta.label}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={14}
                    color={colors.textTertiary}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Quick Tray Access Strip */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Truy cập nhanh 4 Khay kệ
          </Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.traysStrip}
        >
          {TRAYS.map((tray) => {
            const count = samples.filter((s) => s.trayId === tray.id).length;
            const overdueInTray = samples.filter(
              (s) => s.trayId === tray.id && (s.status === 'overdue' || isSampleExpired(s.expiryDate))
            ).length;
            return (
              <Pressable
                key={tray.id}
                onPress={() => navigateToRack({ trayId: tray.id })}
                style={({ pressed }) => [
                  styles.trayChip,
                  {
                    backgroundColor: colors.trayBlue,
                    borderColor: colors.trayBlueBorder,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}
              >
                <View style={styles.trayChipTop}>
                  <Text style={styles.trayChipCode}>{tray.title.toUpperCase()}</Text>
                  <Text style={styles.trayChipCount}>{count} mẫu</Text>
                </View>
                <Text style={styles.trayChipName} numberOfLines={1}>
                  {tray.label}
                </Text>
                {overdueInTray > 0 ? (
                  <Text style={styles.trayChipAlert}>
                    {overdueInTray} cần chú ý
                  </Text>
                ) : (
                  <Text style={styles.trayChipOk}>Trạng thái ổn định</Text>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Overdue Quick Action List */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Mẫu quá hạn cần xử lý nhanh
          </Text>
          {overdueSamples.length > 0 && (
            <View
              style={[
                styles.overdueCountBadge,
                { backgroundColor: colors.status.overdue.softBg },
              ]}
            >
              <Text
                style={[
                  styles.overdueCountText,
                  { color: colors.status.overdue.textOnSoft },
                ]}
              >
                {overdueSamples.length} cảnh báo
              </Text>
            </View>
          )}
        </View>

        {overdueSamples.length === 0 ? (
          <View
            style={[
              styles.emptyOverdueCard,
              { backgroundColor: colors.surface, borderColor: colors.separator },
            ]}
          >
            <Ionicons name="checkmark-circle" size={28} color={colors.success} />
            <Text style={[styles.emptyOverdueTitle, { color: colors.text }]}>
              Không có vật mẫu quá hạn
            </Text>
            <Text style={[styles.emptyOverdueSub, { color: colors.textSecondary }]}>
              Tất cả mẫu đang mượn đều nằm trong thời hạn quy định.
            </Text>
          </View>
        ) : (
          <View style={styles.overdueList}>
            {overdueSamples.slice(0, 6).map((item) => {
              const days = getOverdueDays(item.currentLoan?.dueDate);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    void triggerSelectionHaptic(settings.hapticsEnabled);
                    openSampleDetail(item.id);
                  }}
                  style={({ pressed }) => [
                    styles.overdueCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.status.overdue.border,
                      opacity: pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  <View style={styles.overdueTopRow}>
                    <View style={styles.overdueLeftTop}>
                      <View
                        style={[
                          styles.miniLocPill,
                          { backgroundColor: colors.trayBlue },
                        ]}
                      >
                        <Text style={styles.miniLocText}>{item.appId}</Text>
                      </View>
                      <Text
                        style={[styles.overduePart, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        {item.locationCode}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.daysChip,
                        { backgroundColor: colors.status.overdue.softBg },
                      ]}
                    >
                      <Ionicons name="time" size={12} color={colors.danger} />
                      <Text style={[styles.daysChipText, { color: colors.danger }]}>
                        {days > 0 ? `Quá hạn ${days} ngày` : 'Hết hiệu lực'}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.overdueName, { color: colors.text }]} numberOfLines={2}>
                    {item.name}
                  </Text>

                  {item.currentLoan && (
                    <Text style={[styles.overdueMeta, { color: colors.textSecondary }]}>
                      Người mượn: {item.currentLoan.borrowerName} ({item.currentLoan.department}) • Hạn:{' '}
                      {formatDateVN(item.currentLoan.dueDate)}
                    </Text>
                  )}

                  <View style={styles.overdueActions}>
                    <Pressable
                      onPress={() => {
                        void triggerSelectionHaptic(settings.hapticsEnabled);
                        openCheckInForm(item.id);
                      }}
                      style={({ pressed }) => [
                        styles.quickReturnBtn,
                        { backgroundColor: colors.danger, opacity: pressed ? 0.85 : 1 },
                      ]}
                    >
                      <Ionicons name="return-down-back" size={16} color="#FFFFFF" />
                      <Text style={styles.quickReturnText}>Thu hồi / Trả mẫu</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        void triggerSelectionHaptic(settings.hapticsEnabled);
                        openSampleDetail(item.id);
                      }}
                      style={({ pressed }) => [
                        styles.quickDetailBtn,
                        {
                          backgroundColor: colors.surfaceSecondary,
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.quickDetailText, { color: colors.text }]}>
                        Chi tiết
                      </Text>
                    </Pressable>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Recent Audit Trail */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Nhật ký gần đây
          </Text>
        </View>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.separator },
          ]}
        >
          {recentAuditEvents.map((evt, idx) => (
            <Pressable
              key={evt.id}
              onPress={() => openSampleDetail(evt.sampleId)}
              style={({ pressed }) => [
                styles.auditRow,
                idx < recentAuditEvents.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.separator,
                },
                { opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <View style={[styles.miniLocPill, { backgroundColor: colors.tintSoft }]}>
                <Text style={[styles.miniLocText, { color: colors.tint }]}>
                  {evt.appId}
                </Text>
              </View>
              <View style={styles.auditBody}>
                <Text style={[styles.auditTitle, { color: colors.text }]} numberOfLines={1}>
                  {evt.sampleName}
                </Text>
                <Text style={[styles.auditSub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {evt.actor}: {evt.note}
                </Text>
              </View>
              <Text style={[styles.auditTime, { color: colors.textTertiary }]}>
                {formatDateTimeVN(evt.timestamp).split(' ')[0]}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 2,
  },
  headerTitles: {
    flex: 1,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 2,
  },
  largeTitle: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 7,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    padding: 0,
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  emptySearchRow: {
    padding: 16,
    alignItems: 'center',
  },
  emptySearchText: {
    fontSize: 13.5,
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  searchResultInfo: {
    flex: 1,
    gap: 2,
  },
  searchResultTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  searchResultPart: {
    fontSize: 11.5,
    fontFamily: 'monospace',
  },
  moreSearchBtn: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 11,
    alignItems: 'center',
  },
  moreSearchText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 8,
  },
  headerRightLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  expiredHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  expiredHeaderText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  sectionLink: {
    fontSize: 14,
    fontWeight: '600',
  },
  widgetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  widgetCard: {
    width: '48.4%',
    flexGrow: 1,
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  widgetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  widgetIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetPct: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  widgetCount: {
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  widgetBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  widgetLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  traysStrip: {
    gap: 10,
    paddingRight: 8,
  },
  trayChip: {
    width: 172,
    borderRadius: 15,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  trayChipTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  trayChipCode: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '700',
  },
  trayChipCount: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  trayChipName: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  trayChipAlert: {
    color: '#FFD60A',
    fontSize: 11.5,
    fontWeight: '700',
  },
  trayChipOk: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11.5,
  },
  overdueCountBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  overdueCountText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyOverdueCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyOverdueTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyOverdueSub: {
    fontSize: 13,
    textAlign: 'center',
  },
  overdueList: {
    gap: 10,
  },
  overdueCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    gap: 8,
  },
  overdueTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  overdueLeftTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  miniLocPill: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 7,
  },
  miniLocText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  overduePart: {
    fontSize: 12,
    flexShrink: 1,
  },
  daysChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  daysChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  overdueName: {
    fontSize: 15,
    fontWeight: '700',
  },
  overdueMeta: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  overdueActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  quickReturnBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 11,
  },
  quickReturnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  quickDetailBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickDetailText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  auditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  auditBody: {
    flex: 1,
    gap: 2,
  },
  auditTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  auditSub: {
    fontSize: 12,
  },
  auditTime: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
});
