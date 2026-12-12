import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeInsets } from '@/hooks/useSafeInsets';

import { useSamples } from '@/context/SampleContext';
import { useAppTheme } from '@/context/ThemeContext';

export default function TabsLayout() {
  const { colors, isDark } = useAppTheme();
  const { stats } = useSamples();
  const insets = useSafeInsets();

  const bottomInset = Math.max(insets.bottom, 8);
  const tabBarHeight = 54 + bottomInset;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.tint,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginBottom: 2,
        },
        tabBarStyle: {
          position: 'absolute',
          height: tabBarHeight,
          paddingTop: 6,
          paddingBottom: bottomInset,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.separator,
          backgroundColor: 'transparent',
          elevation: 0,
        },
        tabBarBackground: () =>
          Platform.OS === 'web' ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: isDark
                    ? 'rgba(28, 28, 30, 0.84)'
                    : 'rgba(249, 249, 251, 0.88)',
                },
                Platform.OS === 'web'
                  ? ({ backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' } as object)
                  : null,
              ]}
            />
          ) : (
            <BlurView
              tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
              intensity={88}
              style={StyleSheet.absoluteFill}
            />
          ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tổng quan',
          tabBarBadge: stats.overdue > 0 ? stats.overdue : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.danger,
            color: '#FFFFFF',
            fontSize: 10,
            fontWeight: '700',
          },
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'grid' : 'grid-outline'}
              size={22}
              color={focused ? colors.tint : colors.textTertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="rack"
        options={{
          title: 'Kệ mẫu',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'layers' : 'layers-outline'}
              size={22}
              color={focused ? colors.tint : colors.textTertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="scanner"
        options={{
          title: 'Quét QR',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'qr-code' : 'qr-code-outline'}
              size={22}
              color={focused ? colors.tint : colors.textTertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Cài đặt',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'settings' : 'settings-outline'}
              size={22}
              color={focused ? colors.tint : colors.textTertiary}
            />
          ),
        }}
      />
    </Tabs>
  );
}
