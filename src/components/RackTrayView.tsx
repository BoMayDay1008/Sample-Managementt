import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { StatusBadge } from '@/components/StatusBadge';
import { SLOT_ORDER, TrayDefinition } from '@/constants/rack';
import { useSamples } from '@/context/SampleContext';
import { useAppTheme } from '@/context/ThemeContext';
import { SampleItem, SlotNumber } from '@/types/sample';
import { getOverdueDays, isSampleExpired } from '@/utils/date';
import { triggerSelectionHaptic } from '@/utils/feedback';

interface RackTrayViewProps {
  tray: TrayDefinition;
  allTraySamples: SampleItem[];
  filteredTraySamples: SampleItem[];
  hasActiveFilter: boolean;
  onPressMultiSlot: (tray: TrayDefinition, slot: SlotNumber, items: SampleItem[]) => void;
  onPressUnassignedTray: (tray: TrayDefinition, items: SampleItem[]) => void;
}

export function RackTrayView({
  tray,
  allTraySamples,
  filteredTraySamples,
  hasActiveFilter,
  onPressMultiSlot,
  onPressUnassignedTray,
}: RackTrayViewProps) {
  const { colors, isDark } = useAppTheme();
  const { openSampleDetail, settings } = useSamples();

  const { bySlot, unassigned } = useMemo(() => {
    const map = new Map<SlotNumber, SampleItem[]>();
    SLOT_ORDER.forEach((s) => map.set(s, []));
    const noSlot: SampleItem[] = [];

    const source = hasActiveFilter ? filteredTraySamples : allTraySamples;
    for (const item of source) {
      if (item.slotCode && map.has(item.slotCode)) {
        map.get(item.slotCode)!.push(item);
      } else {
        noSlot.push(item);
      }
    }
    return { bySlot: map, unassigned: noSlot };
  }, [allTraySamples, filteredTraySamples, hasActiveFilter]);

  const totalSamplesInTray = (hasActiveFilter ? filteredTraySamples : allTraySamples).length;
  const overdueCount = (hasActiveFilter ? filteredTraySamples : allTraySamples).filter(
    (s) => s.status === 'overdue'
  ).length;

  return (
    <View
      style={[
        styles.trayShell,
        {
          backgroundColor: colors.trayBlue,
          borderColor: colors.trayBlueBorder,
        },
      ]}
    >
      {/* Industrial Blue Tray Header */}
      <View style={[styles.trayHeader, { backgroundColor: colors.trayBlueDark }]}>
        <View style={styles.trayHeaderLeft}>
          <View style={styles.trayCodeBadge}>
            <Text style={styles.trayCodeText}>{tray.code}</Text>
          </View>
          <View style={styles.trayTitleWrap}>
            <Text style={styles.trayLabel} numberOfLines={1}>
              {tray.title.toUpperCase()} • {tray.label}
            </Text>
            <Text style={styles.traySubtitle} numberOfLines={1}>
              {tray.subtitle}
            </Text>
          </View>
        </View>

        <View style={styles.trayHeaderRight}>
          {overdueCount > 0 && (
            <View style={styles.overdueChip}>
              <Ionicons name="warning" size={11} color="#FFFFFF" />
              <Text style={styles.overdueChipText}>{overdueCount}</Text>
            </View>
          )}
          <View style={styles.countChip}>
            <Text style={styles.countChipText}>{totalSamplesInTray} mẫu</Text>
          </View>
        </View>
      </View>

      {/* Blue Tray Surface with 7 physical slots in exact order: 01, 04, 07, 02, 05, 03, 06 */}
      <View style={[styles.trayDeck, { backgroundColor: colors.trayBlueSurface }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.slotsRow}
          decelerationRate="fast"
        >
          {SLOT_ORDER.map((slot) => {
            const slotItems = bySlot.get(slot) ?? [];

            if (slotItems.length === 0) {
              return (
                <View
                  key={slot}
                  style={[
                    styles.slotCard,
                    styles.emptySlotCard,
                    {
                      backgroundColor: colors.traySlotEmptyBg,
                      borderColor: colors.traySlotBorder,
                      opacity: hasActiveFilter ? 0.45 : 0.9,
                    },
                  ]}
                >
                  <View style={styles.slotTopRow}>
                    <View style={styles.slotNumPillEmpty}>
                      <Text style={styles.slotNumEmptyText}>Ô {slot}</Text>
                    </View>
                    <Text style={styles.emptyLocText}>
                      {tray.code}-{slot}
                    </Text>
                  </View>
                  <View style={styles.emptyCenter}>
                    <Ionicons name="cube-outline" size={24} color="rgba(255,255,255,0.58)" />
                    <Text style={styles.emptyLabel}>Vị trí trống</Text>
                  </View>
                </View>
              );
            }

            const primary = slotItems[0];
            const isMulti = slotItems.length > 1;
            const anyOverdue = slotItems.some((s) => s.status === 'overdue');
            const anyExpired = slotItems.some((s) => isSampleExpired(s.expiryDate));
            const statusColor = colors.status[anyOverdue ? 'overdue' : primary.status].color;
            const overdueDays =
              primary.status === 'overdue' ? getOverdueDays(primary.currentLoan?.dueDate) : 0;

            return (
              <Pressable
                key={slot}
                onPress={() => {
                  void triggerSelectionHaptic(settings.hapticsEnabled);
                  if (isMulti) {
                    onPressMultiSlot(tray, slot, slotItems);
                  } else {
                    openSampleDetail(primary.id);
                  }
                }}
                style={({ pressed }) => [
                  styles.slotCard,
                  {
                    backgroundColor: colors.traySlotBg,
                    borderColor: anyOverdue
                      ? statusColor
                      : isDark
                        ? 'rgba(130, 177, 255, 0.38)'
                        : 'rgba(255, 255, 255, 0.92)',
                    borderWidth: anyOverdue ? 2 : 1.5,
                    opacity: pressed ? 0.86 : 1,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  },
                ]}
              >
                {/* Top Slot Number + Multi-count or Status */}
                <View style={styles.slotTopRow}>
                  <View
                    style={[
                      styles.slotNumPill,
                      { backgroundColor: isDark ? '#123A78' : '#E8F1FF' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.slotNumText,
                        { color: isDark ? '#8AB8FF' : '#0F3770' },
                      ]}
                    >
                      {slot}
                    </Text>
                  </View>

                  {isMulti ? (
                    <View
                      style={[
                        styles.multiCountPill,
                        { backgroundColor: anyOverdue ? colors.danger : colors.tint },
                      ]}
                    >
                      <Text style={styles.multiCountText}>
                        {slotItems.length} mẫu
                      </Text>
                    </View>
                  ) : (
                    <StatusBadge status={primary.status} compact />
                  )}
                </View>

                {/* Sample Title & Part Number / Sample Code */}
                <View style={styles.slotMiddle}>
                  <Text
                    numberOfLines={2}
                    style={[styles.sampleName, { color: colors.text }]}
                  >
                    {primary.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.partNumber, { color: colors.textSecondary }]}
                  >
                    {isMulti
                      ? `+${slotItems.length - 1} mẫu khác trong ô`
                      : `${primary.sampleCode} • ${primary.partNumber}`}
                  </Text>
                </View>

                {/* Bottom Metadata Strip */}
                <View
                  style={[
                    styles.slotFooter,
                    { borderTopColor: colors.separator },
                  ]}
                >
                  <Text
                    style={[styles.locTag, { color: colors.tint }]}
                    numberOfLines={1}
                  >
                    {isMulti ? `${tray.code}-${slot}` : primary.appId}
                  </Text>
                  {anyExpired ? (
                    <Text
                      numberOfLines={1}
                      style={[styles.footerRightText, { color: colors.danger }]}
                    >
                      Hết hiệu lực
                    </Text>
                  ) : primary.currentLoan ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.footerRightText,
                        {
                          color:
                            primary.status === 'overdue'
                              ? colors.danger
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      {primary.status === 'overdue'
                        ? `Trễ ${overdueDays}d`
                        : primary.currentLoan.borrowerName.split(' ').slice(-1)[0]}
                    </Text>
                  ) : (
                    <Text
                      numberOfLines={1}
                      style={[styles.footerRightText, { color: colors.textTertiary }]}
                    >
                      {primary.manager}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Unassigned slot items inside this tray */}
        {unassigned.length > 0 && (
          <Pressable
            onPress={() => {
              void triggerSelectionHaptic(settings.hapticsEnabled);
              onPressUnassignedTray(tray, unassigned);
            }}
            style={({ pressed }) => [
              styles.unassignedBar,
              { opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <View style={styles.unassignedLeft}>
              <Ionicons name="albums-outline" size={14} color="#FFFFFF" />
              <Text style={styles.unassignedText}>
                {tray.title} (chưa phân ô cụ thể): {unassigned.length} mẫu
              </Text>
            </View>
            <View style={styles.scrollHintRow}>
              <Text style={styles.unassignedAction}>Xem danh sách</Text>
              <Ionicons name="chevron-forward" size={13} color="#FFFFFF" />
            </View>
          </Pressable>
        )}

        {/* Bottom Physical Tray Lip / Slot Sequence Indicator */}
        <View style={styles.sequenceBar}>
          <Text style={styles.sequenceText}>
            Thứ tự ô kệ: {SLOT_ORDER.join('  •  ')}
          </Text>
          <View style={styles.scrollHintRow}>
            <Text style={styles.scrollHintText}>Vuốt ngang</Text>
            <Ionicons name="chevron-forward" size={12} color="rgba(255,255,255,0.75)" />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  trayShell: {
    borderRadius: 18,
    borderWidth: 1.5,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#0A2558',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 4,
  },
  trayHeader: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  trayHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  trayCodeBadge: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  trayCodeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  trayTitleWrap: {
    flex: 1,
  },
  trayLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  traySubtitle: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11.5,
    marginTop: 1,
  },
  trayHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  overdueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FF3B30',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  overdueChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  countChip: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countChipText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  trayDeck: {
    paddingTop: 12,
    paddingBottom: 8,
  },
  slotsRow: {
    paddingHorizontal: 12,
    gap: 10,
  },
  slotCard: {
    width: 162,
    height: 152,
    borderRadius: 14,
    padding: 10,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  emptySlotCard: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    shadowOpacity: 0,
  },
  slotTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  slotNumPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  slotNumText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  multiCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  multiCountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  slotNumPillEmpty: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  slotNumEmptyText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyLocText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: '600',
  },
  emptyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    fontWeight: '600',
  },
  slotMiddle: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  sampleName: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 17,
  },
  partNumber: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  slotFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  locTag: {
    fontSize: 10.5,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  footerRightText: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  unassignedBar: {
    marginTop: 10,
    marginHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  unassignedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  unassignedText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  unassignedAction: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  sequenceBar: {
    marginTop: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sequenceText: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 10.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  scrollHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  scrollHintText: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 10.5,
    fontWeight: '600',
  },
});
