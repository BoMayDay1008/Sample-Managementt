import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CheckInFormModal } from '@/components/CheckInFormModal';
import { CheckOutFormModal } from '@/components/CheckOutFormModal';
import { ExcelImportModal } from '@/components/ExcelImportModal';
import { MobileFrameWrapper } from '@/components/MobileFrameWrapper';
import { SampleDetailModal } from '@/components/SampleDetailModal';
import { SampleProvider } from '@/context/SampleContext';
import { ThemeProvider, useAppTheme } from '@/context/ThemeContext';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootShell() {
  const { isDark, colors } = useAppTheme();

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void SplashScreen.hideAsync().catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, []);

  return (
    <MobileFrameWrapper>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      <SampleDetailModal />
      <CheckOutFormModal />
      <CheckInFormModal />
      <ExcelImportModal />
    </MobileFrameWrapper>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <SampleProvider>
            <RootShell />
          </SampleProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
