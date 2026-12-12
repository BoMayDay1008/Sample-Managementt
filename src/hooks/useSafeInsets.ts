import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface SafeInsetsResult {
  top: number;
  bottom: number;
  left: number;
  right: number;
  isMobileWeb: boolean;
  isStandalonePwa: boolean;
  isSimulatedFrame: boolean;
}

const SimulatedFrameContext = createContext<boolean>(false);

export function SimulatedFrameProvider({
  active,
  children,
}: {
  active: boolean;
  children: React.ReactNode;
}) {
  return React.createElement(
    SimulatedFrameContext.Provider,
    { value: active },
    children
  );
}

export function detectWebEnvironment(width: number): {
  isMobileWeb: boolean;
  isStandalonePwa: boolean;
} {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return { isMobileWeb: false, isStandalonePwa: false };
  }

  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isStandalonePwa =
    Boolean(nav.standalone) ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches);

  const uaMobile = /iPhone|iPad|iPod|Android|Mobile/i.test(nav.userAgent || '');
  const isMobileWeb = width <= 768 || isStandalonePwa || uaMobile;

  return { isMobileWeb, isStandalonePwa };
}

function measureCssSafeArea(): { top: number; bottom: number; left: number; right: number } {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
  try {
    const probe = document.createElement('div');
    probe.style.position = 'fixed';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.paddingTop = 'env(safe-area-inset-top, 0px)';
    probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
    probe.style.paddingLeft = 'env(safe-area-inset-left, 0px)';
    probe.style.paddingRight = 'env(safe-area-inset-right, 0px)';
    document.body.appendChild(probe);
    const computed = window.getComputedStyle(probe);
    const top = parseFloat(computed.paddingTop) || 0;
    const bottom = parseFloat(computed.paddingBottom) || 0;
    const left = parseFloat(computed.paddingLeft) || 0;
    const right = parseFloat(computed.paddingRight) || 0;
    document.body.removeChild(probe);
    return { top, bottom, left, right };
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

export function useSafeInsets(): SafeInsetsResult {
  const nativeInsets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isSimulatedFrame = useContext(SimulatedFrameContext);
  const [cssInsets, setCssInsets] = useState({ top: 0, bottom: 0, left: 0, right: 0 });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const update = () => setCssInsets(measureCssSafeArea());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  if (Platform.OS !== 'web') {
    return {
      top: nativeInsets.top,
      bottom: nativeInsets.bottom,
      left: nativeInsets.left,
      right: nativeInsets.right,
      isMobileWeb: false,
      isStandalonePwa: false,
      isSimulatedFrame: false,
    };
  }

  const { isMobileWeb, isStandalonePwa } = detectWebEnvironment(width);

  if (isSimulatedFrame) {
    return {
      top: 38,
      bottom: 20,
      left: 0,
      right: 0,
      isMobileWeb: false,
      isStandalonePwa: false,
      isSimulatedFrame: true,
    };
  }

  return {
    top: Math.max(cssInsets.top, nativeInsets.top, isStandalonePwa ? 12 : 0),
    bottom: Math.max(cssInsets.bottom, nativeInsets.bottom),
    left: Math.max(cssInsets.left, nativeInsets.left),
    right: Math.max(cssInsets.right, nativeInsets.right),
    isMobileWeb,
    isStandalonePwa,
    isSimulatedFrame: false,
  };
}
