import { SampleStatus } from '@/types/sample';

export interface StatusColorSet {
  color: string;
  softBg: string;
  border: string;
  textOnSoft: string;
}

export interface ThemeColors {
  background: string;
  groupedBackground: string;
  surface: string;
  surfaceElevated: string;
  surfaceSecondary: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  separator: string;
  tint: string;
  tintSoft: string;
  trayBlue: string;
  trayBlueDark: string;
  trayBlueSurface: string;
  trayBlueBorder: string;
  traySlotBg: string;
  traySlotEmptyBg: string;
  traySlotBorder: string;
  danger: string;
  warning: string;
  success: string;
  status: Record<SampleStatus, StatusColorSet>;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#F2F2F7',
  groupedBackground: '#F2F2F7',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceSecondary: '#E5E5EA',
  text: '#000000',
  textSecondary: '#636366',
  textTertiary: '#8E8E93',
  border: '#D1D1D6',
  separator: 'rgba(60, 60, 67, 0.16)',
  tint: '#007AFF',
  tintSoft: 'rgba(0, 122, 255, 0.12)',
  trayBlue: '#1D5FB8',
  trayBlueDark: '#124185',
  trayBlueSurface: '#1854A6',
  trayBlueBorder: '#0F3770',
  traySlotBg: '#FFFFFF',
  traySlotEmptyBg: 'rgba(255, 255, 255, 0.14)',
  traySlotBorder: 'rgba(255, 255, 255, 0.32)',
  danger: '#FF3B30',
  warning: '#FF9500',
  success: '#34C759',
  status: {
    in_stock: {
      color: '#34C759',
      softBg: 'rgba(52, 199, 89, 0.14)',
      border: 'rgba(52, 199, 89, 0.35)',
      textOnSoft: '#1E8E3E',
    },
    checked_out: {
      color: '#007AFF',
      softBg: 'rgba(0, 122, 255, 0.14)',
      border: 'rgba(0, 122, 255, 0.35)',
      textOnSoft: '#0062CC',
    },
    overdue: {
      color: '#FF3B30',
      softBg: 'rgba(255, 59, 48, 0.14)',
      border: 'rgba(255, 59, 48, 0.42)',
      textOnSoft: '#D7281E',
    },
    maintenance: {
      color: '#FF9500',
      softBg: 'rgba(255, 149, 0, 0.15)',
      border: 'rgba(255, 149, 0, 0.40)',
      textOnSoft: '#B25E00',
    },
  },
};

export const DARK_COLORS: ThemeColors = {
  background: '#000000',
  groupedBackground: '#000000',
  surface: '#1C1C1E',
  surfaceElevated: '#2C2C2E',
  surfaceSecondary: '#2C2C2E',
  text: '#FFFFFF',
  textSecondary: '#AEAEB2',
  textTertiary: '#8E8E93',
  border: '#38383A',
  separator: 'rgba(84, 84, 88, 0.65)',
  tint: '#0A84FF',
  tintSoft: 'rgba(10, 132, 255, 0.18)',
  trayBlue: '#174D99',
  trayBlueDark: '#0D326B',
  trayBlueSurface: '#123F80',
  trayBlueBorder: '#2C6EC9',
  traySlotBg: '#1E2533',
  traySlotEmptyBg: 'rgba(255, 255, 255, 0.08)',
  traySlotBorder: 'rgba(130, 177, 255, 0.28)',
  danger: '#FF453A',
  warning: '#FF9F0A',
  success: '#30D158',
  status: {
    in_stock: {
      color: '#30D158',
      softBg: 'rgba(48, 209, 88, 0.18)',
      border: 'rgba(48, 209, 88, 0.42)',
      textOnSoft: '#4ADE80',
    },
    checked_out: {
      color: '#0A84FF',
      softBg: 'rgba(10, 132, 255, 0.20)',
      border: 'rgba(10, 132, 255, 0.45)',
      textOnSoft: '#60A5FA',
    },
    overdue: {
      color: '#FF453A',
      softBg: 'rgba(255, 69, 58, 0.22)',
      border: 'rgba(255, 69, 58, 0.50)',
      textOnSoft: '#FF6961',
    },
    maintenance: {
      color: '#FF9F0A',
      softBg: 'rgba(255, 159, 10, 0.20)',
      border: 'rgba(255, 159, 10, 0.45)',
      textOnSoft: '#FFB340',
    },
  },
};

export interface StatusMeta {
  label: string;
  shortLabel: string;
  icon: 'checkmark-circle' | 'arrow-up-circle' | 'alert-circle' | 'construct';
}

export const STATUS_META: Record<SampleStatus, StatusMeta> = {
  in_stock: {
    label: 'Trong kho',
    shortLabel: 'Trong kho',
    icon: 'checkmark-circle',
  },
  checked_out: {
    label: 'Đang mượn',
    shortLabel: 'Đang mượn',
    icon: 'arrow-up-circle',
  },
  overdue: {
    label: 'Quá hạn',
    shortLabel: 'Quá hạn',
    icon: 'alert-circle',
  },
  maintenance: {
    label: 'Bảo trì',
    shortLabel: 'Bảo trì',
    icon: 'construct',
  },
};
