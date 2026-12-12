import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';
import { detectWebEnvironment, SimulatedFrameProvider } from '@/hooks/useSafeInsets';

export function MobileFrameWrapper({ children }: { children: React.ReactNode }) {
  const [frameEnabled, setFrameEnabled] = useState(true);
  const { isDark } = useAppTheme();
  const { width } = useWindowDimensions();

  // On real iOS/Android native apps, render full-screen immediately.
  if (Platform.OS !== 'web') {
    return <SimulatedFrameProvider active={false}>{children}</SimulatedFrameProvider>;
  }

  // On mobile viewports, iPhone/Android Safari, or Standalone PWA, always render 100% full-screen.
  const { isMobileWeb, isStandalonePwa } = detectWebEnvironment(width);
  if (isMobileWeb || isStandalonePwa) {
    return (
      <SimulatedFrameProvider active={false}>
        <View style={styles.fullScreen}>{children}</View>
      </SimulatedFrameProvider>
    );
  }

  // Desktop browser preview with optional iPhone frame toggle
  const showingFrame = frameEnabled;

  return (
    <SimulatedFrameProvider active={showingFrame}>
      <View
        style={[
          styles.webRoot,
          { backgroundColor: isDark ? '#0B0D12' : '#DCE3EE' },
        ]}
      >
        <Pressable
          onPress={() => setFrameEnabled((v) => !v)}
          style={({ pressed }) => [
            styles.togglePill,
            {
              backgroundColor: isDark ? 'rgba(28,28,30,0.92)' : 'rgba(255,255,255,0.95)',
              borderColor: isDark ? '#38383A' : '#C7C7CC',
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Ionicons
            name={frameEnabled ? 'expand-outline' : 'phone-portrait-outline'}
            size={16}
            color={isDark ? '#0A84FF' : '#007AFF'}
          />
          <Text style={[styles.toggleText, { color: isDark ? '#FFFFFF' : '#1C1C1E' }]}>
            {frameEnabled ? 'Toàn màn hình' : 'Khung iPhone'}
          </Text>
        </Pressable>

        {showingFrame ? (
          <View
            style={[
              styles.phoneBezel,
              {
                backgroundColor: '#121316',
                borderColor: isDark ? '#3A3A3F' : '#8E8E93',
              },
            ]}
          >
            {/* Dynamic Island */}
            <View style={styles.dynamicIslandRow} pointerEvents="none">
              <View style={styles.dynamicIsland} />
            </View>

            <View style={styles.phoneScreen}>{children}</View>

            {/* Home Indicator */}
            <View style={styles.homeIndicatorRow} pointerEvents="none">
              <View
                style={[
                  styles.homeIndicator,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.28)' },
                ]}
              />
            </View>
          </View>
        ) : (
          <View style={styles.fullScreen}>{children}</View>
        )}
      </View>
    </SimulatedFrameProvider>
  );
}

const styles = StyleSheet.create({
  webRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
  },
  togglePill: {
    position: 'absolute',
    top: 14,
    right: 16,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  phoneBezel: {
    width: 393,
    height: 832,
    maxHeight: '94%',
    borderRadius: 50,
    padding: 11,
    borderWidth: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.35,
    shadowRadius: 32,
    overflow: 'hidden',
  },
  phoneScreen: {
    flex: 1,
    borderRadius: 40,
    overflow: 'hidden',
  },
  dynamicIslandRow: {
    position: 'absolute',
    top: 20,
    left: 0,
    right: 0,
    zIndex: 50,
    alignItems: 'center',
  },
  dynamicIsland: {
    width: 112,
    height: 28,
    borderRadius: 16,
    backgroundColor: '#000000',
  },
  homeIndicatorRow: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    zIndex: 50,
    alignItems: 'center',
  },
  homeIndicator: {
    width: 128,
    height: 5,
    borderRadius: 3,
  },
  fullScreen: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});
