import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { STATUS_META } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import { SampleStatus } from '@/types/sample';

interface StatusBadgeProps {
  status: SampleStatus;
  compact?: boolean;
}

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const { colors } = useAppTheme();
  const statusPalette = colors.status[status];
  const meta = STATUS_META[status];

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.8);

  useEffect(() => {
    if (status === 'overdue') {
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.9, { duration: 850, easing: Easing.out(Easing.ease) }),
          withTiming(1, { duration: 400 })
        ),
        -1,
        false
      );
      pulseOpacity.value = withRepeat(
        withSequence(
          withTiming(0, { duration: 850, easing: Easing.out(Easing.ease) }),
          withTiming(0.85, { duration: 400 })
        ),
        -1,
        false
      );
    } else {
      pulseScale.value = 1;
      pulseOpacity.value = 0;
    }
  }, [status, pulseScale, pulseOpacity]);

  const pulseRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  return (
    <View
      style={[
        styles.pill,
        compact && styles.pillCompact,
        {
          backgroundColor: statusPalette.softBg,
          borderColor: statusPalette.border,
        },
      ]}
    >
      <View style={styles.dotWrap}>
        {status === 'overdue' && (
          <Animated.View
            style={[
              styles.pulseRing,
              { backgroundColor: statusPalette.color },
              pulseRingStyle,
            ]}
          />
        )}
        <View style={[styles.dot, { backgroundColor: statusPalette.color }]} />
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          compact && styles.labelCompact,
          { color: statusPalette.textOnSoft },
        ]}
      >
        {meta.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  pillCompact: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    gap: 5,
  },
  dotWrap: {
    width: 8,
    height: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pulseRing: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  labelCompact: {
    fontSize: 10.5,
  },
});
