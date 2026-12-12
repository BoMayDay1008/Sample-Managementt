import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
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

import { RackTrayView } from '@/components/RackTrayView';
import { StatusBadge } from '@/components/StatusBadge';
import { SLOT_ORDER, TRAYS, TrayDefinition } from '@/constants/rack';
import { STATUS_META } from '@/constants/theme';
import { useSamples } from '@/context/SampleContext';
import { useAppTheme } from '@/context/ThemeContext';
import { SampleItem, SampleStatus, SlotNumber, TrayId } from '@/types/sample';
import { formatDateVN, isSampleExpired } from '@/utils/date';
import { triggerSelectionHaptic } from '@/utils/feedback';

type RackViewMode = 'trays' | 'cabinets';

const STATUS_FILTERS: { key: SampleStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'Tất cả trạng thái' },
  { key: 'in_stock', label: STATUS_META.in_stock.label },
  { key: 'checked_out', label: STATUS_META.checked_out.label },
  { key: 'overdue', label: STATUS_META.overdue.label },
  { key: 'maintenance', label: STATUS_META.maintenance.label },
];

export default function RackScreen() {
  const insets = useSafeInsets();
  const { colors, isDark } = useAppTheme();
  const {
    samples,
    rackFilter,
    setRackFilter,
    resetRackFilter,
    openSampleDetail,
    openImportModal,
    settings,
  } = useSamples();

  const [viewMode, setViewMode] = useState<RackViewMode>('trays');
  const [slotModalData, setSlotModalData] = useState<{
    title: string;
    subtitle: string;
    items: SampleItem[];
  } | null>(null);

  const topPadding = Math.max(insets.top + 8, 16);
  const bottomPadding = 68 + Math.max(insets.bottom, 8) + 18;

  const hasActiveFilter =
    rackFilter.trayId !== 'all' ||
    rackFilter.status !== 'all' ||
    rackFilter.query.trim().length > 0 ||
    rackFilter.manager !== 'all' ||
    rackFilter.receivingDept !== 'all' ||
    rackFilter.onlyExpired ||
    rackFilter.storageLocation !== 'all';

  const { managers, receivingDepts, storageGroups, nonTrayCount } = useMemo(() => {
    const mgrSet = new Set<string>();
    const deptSet = new Set<string>();
    const locMap = new Map<string, number>();
    let nonTray = 0;

    for (const s of samples) {
      if (s.manager) mgrSet.add(s.manager);
      if (s.receivingDept) deptSet.add(s.receivingDept);
      const loc = s.storageLocation || 'Tủ mẫu IQC';
      locMap.set(loc, (locMap.get(loc) ?? 0) + 1);
      if (s.trayId === null) nonTray += 1;
    }

    const sortedLocs = Array.from(locMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    return {
      managers: Array.from(mgrSet).sort(),
      receivingDepts: Array.from(deptSet).sort(),
      storageGroups: sortedLocs,
      nonTrayCount: nonTray,
    };
  }, [samples]);

  const filteredSamples = useMemo(() => {
    const q = rackFilter.query.trim().toLowerCase();
    return samples.filter((s) => {
      if (rackFilter.trayId !== 'all' && s.trayId !== rackFilter.trayId) return false;
      if (rackFilter.status !== 'all' && s.status !== rackFilter.status) return false;
      if (rackFilter.manager !== 'all' && s.manager !== rackFilter.manager) return false;
      if (rackFilter.receivingDept !== 'all' && s.receivingDept !== rackFilter.receivingDept) {
        return false;
      }
      if (rackFilter.onlyExpired && !isSampleExpired(s.expiryDate)) return false;
      if (
        rackFilter.storageLocation !== 'all' &&
        s.storageLocation !== rackFilter.storageLocation
      ) {
        return false;
      }
      if (q.length > 0) {
        const hit =
          s.appId.toLowerCase().includes(q) ||
          s.sampleCode.toLowerCase().includes(q) ||
          s.partNumber.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.storageLocation.toLowerCase().includes(q) ||
          s.locationCode.toLowerCase().includes(q) ||
          s.manager.toLowerCase().includes(q) ||
          s.receivingDept.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [samples, rackFilter]);

  const visibleTrays = useMemo(
    () =>
      rackFilter.trayId === 'all'
        ? TRAYS
        : TRAYS.filter((t) => t.id === rackFilter.trayId),
    [rackFilter.trayId]
  );

  const openMultiSlotModal = (
    tray: TrayDefinition,
    slot: SlotNumber,
    items: SampleItem[]
  ) => {
    setSlotModalData({
      title: `${tray.title} • Ô ${slot} (${items.length} mẫu)`,
      subtitle: `${tray.label} • ${tray.code}-${slot}`,
      items,
    });
  };

  const openUnassignedTrayModal = (tray: TrayDefinition, items: SampleItem[]) => {
    setSlotModalData({
      title: `${tray.title} • Chưa phân ô (${items.length} mẫu)`,
      subtitle: tray.label,
      items,
    });
  };

  const renderFilterHeader = () => (
    <View style={styles.headerBlock}>
      {/* Title & Excel Import Action */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, { color: colors.tint }]}>
            QUẢN LÝ KỆ & TỦ MẪU IQC
          </Text>
          <Text style={[styles.title, { color: colors.text }]}>
            Kệ Vật mẫu ({samples.length})
          </Text>
        </View>

        <View style={styles.headerActions}>
          {hasActiveFilter && (
            <Pressable
              onPress={() => {
                void triggerSelectionHaptic(settings.hapticsEnabled);
                resetRackFilter();
              }}
              style={[styles.clearBtn, { backgroundColor: colors.tintSoft }]}
            >
              <Ionicons name="refresh" size={14} color={colors.tint} />
              <Text style={[styles.clearBtnText, { color: colors.tint }]}>
                Đặt lại
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => {
              void triggerSelectionHaptic(settings.hapticsEnabled);
              openImportModal();
            }}
            style={({ pressed }) => [
              styles.importBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.separator,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <Ionicons name="cloud-upload-outline" size={16} color={colors.tint} />
            <Text style={[styles.importBtnText, { color: colors.tint }]}>Excel</Text>
          </Pressable>
        </View>
      </View>

      {/* Segmented View Mode Switch */}
      <View
        style={[
          styles.segmentedBar,
          { backgroundColor: colors.surfaceSecondary },
        ]}
      >
        <Pressable
          onPress={() => {
            void triggerSelectionHaptic(settings.hapticsEnabled);
            setViewMode('trays');
          }}
          style={[
            styles.segmentBtn,
            viewMode === 'trays' && {
              backgroundColor: colors.surface,
              shadowColor: '#000',
              shadowOpacity: 0.08,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 1 },
            },
          ]}
        >
          <Ionicons
            name="layers-outline"
            size={15}
            color={viewMode === 'trays' ? colors.tint : colors.textSecondary}
          />
          <Text
            style={[
              styles.segmentText,
              { color: viewMode === 'trays' ? colors.text : colors.textSecondary },
            ]}
          >
            Sơ đồ 4 Khay
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            void triggerSelectionHaptic(settings.hapticsEnabled);
            setViewMode('cabinets');
          }}
          style={[
            styles.segmentBtn,
            viewMode === 'cabinets' && {
              backgroundColor: colors.surface,
              shadowColor: '#000',
              shadowOpacity: 0.08,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 1 },
            },
          ]}
        >
          <Ionicons
            name="list-outline"
            size={15}
            color={viewMode === 'cabinets' ? colors.tint : colors.textSecondary}
          />
          <Text
            style={[
              styles.segmentText,
              { color: viewMode === 'cabinets' ? colors.text : colors.textSecondary },
            ]}
          >
            Danh sách theo Tủ/Vị trí
          </Text>
        </Pressable>
      </View>

      {/* Search Bar */}
      <View
        style={[
          styles.searchBar,
          { backgroundColor: colors.surface, borderColor: colors.separator },
        ]}
      >
        <Ionicons name="search" size={18} color={colors.textTertiary} />
        <TextInput
          value={rackFilter.query}
          onChangeText={(q) => setRackFilter((prev) => ({ ...prev, query: q }))}
          placeholder="Tìm AppID, Mã mẫu, Mã SP, Tên, Tủ/Vị trí..."
          placeholderTextColor={colors.textTertiary}
          style={[styles.searchInput, { color: colors.text }]}
        />
        {rackFilter.query.length > 0 && (
          <Pressable
            onPress={() => setRackFilter((prev) => ({ ...prev, query: '' }))}
            hitSlop={8}
          >
            <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
          </Pressable>
        )}
      </View>

      {/* Row 1: Tray or Cabinet Location Filter */}
      {viewMode === 'trays' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => {
              void triggerSelectionHaptic(settings.hapticsEnabled);
              setRackFilter((prev) => ({ ...prev, trayId: 'all' }));
            }}
            style={[
              styles.chip,
              {
                backgroundColor:
                  rackFilter.trayId === 'all' ? colors.tint : colors.surface,
                borderColor:
                  rackFilter.trayId === 'all' ? colors.tint : colors.separator,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: rackFilter.trayId === 'all' ? '#FFFFFF' : colors.text },
              ]}
            >
              Tất cả 4 khay
            </Text>
          </Pressable>

          {TRAYS.map((t) => {
            const active = rackFilter.trayId === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  void triggerSelectionHaptic(settings.hapticsEnabled);
                  setRackFilter((prev) => ({ ...prev, trayId: t.id as TrayId }));
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.trayBlue : colors.surface,
                    borderColor: active ? colors.trayBlue : colors.separator,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? '#FFFFFF' : colors.text },
                  ]}
                >
                  {t.title}: {t.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => {
              void triggerSelectionHaptic(settings.hapticsEnabled);
              setRackFilter((prev) => ({ ...prev, storageLocation: 'all' }));
            }}
            style={[
              styles.chip,
              {
                backgroundColor:
                  rackFilter.storageLocation === 'all' ? colors.tint : colors.surface,
                borderColor:
                  rackFilter.storageLocation === 'all' ? colors.tint : colors.separator,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    rackFilter.storageLocation === 'all' ? '#FFFFFF' : colors.text,
                },
              ]}
            >
              Tất cả tủ/vị trí ({samples.length})
            </Text>
          </Pressable>

          {storageGroups.map((grp) => {
            const active = rackFilter.storageLocation === grp.name;
            return (
              <Pressable
                key={grp.name}
                onPress={() => {
                  void triggerSelectionHaptic(settings.hapticsEnabled);
                  setRackFilter((prev) => ({
                    ...prev,
                    storageLocation: active ? 'all' : grp.name,
                  }));
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.trayBlue : colors.surface,
                    borderColor: active ? colors.trayBlue : colors.separator,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? '#FFFFFF' : colors.text },
                  ]}
                >
                  {grp.name} ({grp.count})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* Row 2: Status + Expired Filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        <Pressable
          onPress={() => {
            void triggerSelectionHaptic(settings.hapticsEnabled);
            setRackFilter((prev) => ({ ...prev, onlyExpired: !prev.onlyExpired }));
          }}
          style={[
            styles.chip,
            {
              backgroundColor: rackFilter.onlyExpired ? colors.danger : colors.surface,
              borderColor: rackFilter.onlyExpired ? colors.danger : colors.separator,
            },
          ]}
        >
          <Ionicons
            name="time-outline"
            size={14}
            color={rackFilter.onlyExpired ? '#FFFFFF' : colors.danger}
          />
          <Text
            style={[
              styles.chipText,
              { color: rackFilter.onlyExpired ? '#FFFFFF' : colors.danger },
            ]}
          >
            Hết hiệu lực
          </Text>
        </Pressable>

        {STATUS_FILTERS.map((f) => {
          const active = rackFilter.status === f.key;
          const dotColor =
            f.key === 'all' ? colors.tint : colors.status[f.key].color;
          return (
            <Pressable
              key={f.key}
              onPress={() => {
                void triggerSelectionHaptic(settings.hapticsEnabled);
                setRackFilter((prev) => ({ ...prev, status: f.key }));
              }}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? dotColor : colors.surface,
                  borderColor: active ? dotColor : colors.separator,
                },
              ]}
            >
              {f.key !== 'all' && (
                <View
                  style={[
                    styles.filterDot,
                    { backgroundColor: active ? '#FFFFFF' : dotColor },
                  ]}
                />
              )}
              <Text
                style={[
                  styles.chipText,
                  { color: active ? '#FFFFFF' : colors.text },
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Row 3: Manager & Receiving Dept Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {managers.map((m) => {
          const active = rackFilter.manager === m;
          return (
            <Pressable
              key={`mgr-${m}`}
              onPress={() => {
                void triggerSelectionHaptic(settings.hapticsEnabled);
                setRackFilter((prev) => ({
                  ...prev,
                  manager: active ? 'all' : m,
                }));
              }}
              style={[
                styles.miniChip,
                {
                  backgroundColor: active ? colors.tintSoft : colors.surface,
                  borderColor: active ? colors.tint : colors.separator,
                },
              ]}
            >
              <Ionicons
                name="person-outline"
                size={12}
                color={active ? colors.tint : colors.textSecondary}
              />
              <Text
                style={[
                  styles.miniChipText,
                  { color: active ? colors.tint : colors.textSecondary },
                ]}
              >
                QL: {m}
              </Text>
            </Pressable>
          );
        })}

        {receivingDepts.map((d) => {
          const active = rackFilter.receivingDept === d;
          return (
            <Pressable
              key={`dept-${d}`}
              onPress={() => {
                void triggerSelectionHaptic(settings.hapticsEnabled);
                setRackFilter((prev) => ({
                  ...prev,
                  receivingDept: active ? 'all' : d,
                }));
              }}
              style={[
                styles.miniChip,
                {
                  backgroundColor: active ? colors.tintSoft : colors.surface,
                  borderColor: active ? colors.tint : colors.separator,
                },
              ]}
            >
              <Ionicons
                name="people-outline"
                size={12}
                color={active ? colors.tint : colors.textSecondary}
              />
              <Text
                style={[
                  styles.miniChipText,
                  { color: active ? colors.tint : colors.textSecondary },
                ]}
              >
                Nhận: {d}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Legend & Result Count */}
      <View style={styles.legendRow}>
        <Text style={[styles.legendText, { color: colors.textSecondary }]}>
          Khớp {filteredSamples.length}/{samples.length} mẫu
          {viewMode === 'trays' ? ` • Ô: ${SLOT_ORDER.join('-')}` : ''}
        </Text>
        {viewMode === 'trays' && nonTrayCount > 0 && (
          <Pressable onPress={() => setViewMode('cabinets')}>
            <Text style={[styles.jumpCabinetsLink, { color: colors.tint }]}>
              +{nonTrayCount} mẫu ở tủ IQC →
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  const renderSampleCard = ({ item }: { item: SampleItem }) => {
    const expired = isSampleExpired(item.expiryDate);
    return (
      <Pressable
        onPress={() => {
          void triggerSelectionHaptic(settings.hapticsEnabled);
          openSampleDetail(item.id);
        }}
        style={({ pressed }) => [
          styles.listCard,
          {
            backgroundColor: colors.surface,
            borderColor: expired ? colors.status.overdue.border : colors.separator,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <View style={styles.listTopRow}>
          <View style={styles.listPills}>
            <View
              style={[
                styles.appIdPill,
                { backgroundColor: isDark ? '#174D99' : colors.trayBlue },
              ]}
            >
              <Text style={styles.appIdText}>{item.appId}</Text>
            </View>
            <View
              style={[
                styles.locTagPill,
                { backgroundColor: colors.surfaceSecondary },
              ]}
            >
              <Text style={[styles.locTagText, { color: colors.text }]} numberOfLines={1}>
                {item.locationCode}
              </Text>
            </View>
          </View>
          <StatusBadge status={item.status} compact />
        </View>

        <Text style={[styles.listName, { color: colors.text }]} numberOfLines={2}>
          {item.name}
        </Text>

        <View style={styles.listMetaRow}>
          <Text style={[styles.listMono, { color: colors.textSecondary }]} numberOfLines={1}>
            {item.sampleCode} • {item.partNumber}
          </Text>
          {expired && (
            <View
              style={[
                styles.expiredMiniBadge,
                { backgroundColor: colors.status.overdue.softBg },
              ]}
            >
              <Text style={[styles.expiredMiniText, { color: colors.danger }]}>
                Hết hiệu lực ({formatDateVN(item.expiryDate)})
              </Text>
            </View>
          )}
        </View>

        <View style={[styles.listFooter, { borderTopColor: colors.separator }]}>
          <Text style={[styles.listFooterText, { color: colors.textSecondary }]} numberOfLines={1}>
            Bảo quản: {item.storageLocation}
          </Text>
          <Text style={[styles.listFooterText, { color: colors.textTertiary }]} numberOfLines={1}>
            QL: {item.manager} • Nhận: {item.receivingDept}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.groupedBackground }]}>
      {viewMode === 'trays' ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: topPadding, paddingBottom: bottomPadding },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {renderFilterHeader()}

          {visibleTrays.map((tray) => {
            const allTraySamples = samples.filter((s) => s.trayId === tray.id);
            const filteredTraySamples = filteredSamples.filter(
              (s) => s.trayId === tray.id
            );
            return (
              <RackTrayView
                key={tray.id}
                tray={tray}
                allTraySamples={allTraySamples}
                filteredTraySamples={filteredTraySamples}
                hasActiveFilter={hasActiveFilter}
                onPressMultiSlot={openMultiSlotModal}
                onPressUnassignedTray={openUnassignedTrayModal}
              />
            );
          })}
        </ScrollView>
      ) : (
        <FlatList
          data={filteredSamples}
          keyExtractor={(item) => item.id}
          renderItem={renderSampleCard}
          ListHeaderComponent={renderFilterHeader}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.separator },
              ]}
            >
              <Ionicons name="cube-outline" size={32} color={colors.textTertiary} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Không có mẫu nào khớp bộ lọc
              </Text>
            </View>
          }
          contentContainerStyle={[
            styles.flatContent,
            { paddingTop: topPadding, paddingBottom: bottomPadding },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={16}
          maxToRenderPerBatch={20}
          windowSize={7}
          removeClippedSubviews={Platform.OS !== 'web'}
        />
      )}

      {/* Multi-Sample Slot / Unassigned Tray Modal (Virtualized FlatList) */}
      <Modal
        visible={Boolean(slotModalData)}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSlotModalData(null)}
      >
        <View style={[styles.modalRoot, { backgroundColor: colors.groupedBackground }]}>
          <View
            style={[
              styles.modalNavBar,
              {
                paddingTop: Platform.OS === 'ios' ? 16 : Math.max(insets.top, 14),
                borderBottomColor: colors.separator,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={1}>
                {slotModalData?.title}
              </Text>
              <Text style={[styles.modalSub, { color: colors.textSecondary }]} numberOfLines={1}>
                {slotModalData?.subtitle}
              </Text>
            </View>
            <Pressable
              onPress={() => setSlotModalData(null)}
              hitSlop={8}
              style={[styles.modalCloseBtn, { backgroundColor: colors.surfaceSecondary }]}
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          <FlatList
            data={slotModalData?.items ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.modalList,
              { paddingBottom: Math.max(insets.bottom, 24) },
            ]}
            initialNumToRender={16}
            maxToRenderPerBatch={20}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  setSlotModalData(null);
                  openSampleDetail(item.id);
                }}
                style={({ pressed }) => [
                  styles.listCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.separator,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <View style={styles.listTopRow}>
                  <View
                    style={[
                      styles.appIdPill,
                      { backgroundColor: colors.trayBlue },
                    ]}
                  >
                    <Text style={styles.appIdText}>{item.appId}</Text>
                  </View>
                  <StatusBadge status={item.status} compact />
                </View>
                <Text style={[styles.listName, { color: colors.text }]} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={[styles.listMono, { color: colors.textSecondary }]}>
                  {item.sampleCode} • {item.partNumber} • QL: {item.manager}
                </Text>
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  flatContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  headerBlock: {
    gap: 10,
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  clearBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  importBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  segmentedBar: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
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
  filterRow: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  miniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  miniChipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    gap: 8,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
  },
  jumpCabinetsLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  listCard: {
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 6,
  },
  listTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  listPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  appIdPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  appIdText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  locTagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    flexShrink: 1,
  },
  locTagText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  listName: {
    fontSize: 14.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  listMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  listMono: {
    fontSize: 12,
    fontFamily: 'monospace',
  },
  expiredMiniBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  expiredMiniText: {
    fontSize: 11,
    fontWeight: '700',
  },
  listFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  listFooterText: {
    fontSize: 11.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  modalRoot: {
    flex: 1,
  },
  modalNavBar: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalList: {
    padding: 16,
    gap: 10,
  },
});
