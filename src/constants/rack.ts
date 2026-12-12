import { SlotNumber, TrayId } from '@/types/sample';

export const SLOT_ORDER: readonly SlotNumber[] = ['01', '04', '07', '02', '05', '03', '06'] as const;

export interface TrayDefinition {
  id: TrayId;
  code: string;
  title: string;
  label: string;
  subtitle: string;
}

export const TRAYS: readonly TrayDefinition[] = [
  {
    id: 1,
    code: 'K1',
    title: 'Khay 1',
    label: 'MẪU NGOẠI QUAN',
    subtitle: 'Vỏ nhựa, ốp thân xe, mặt nạ & bề mặt sơn chuẩn',
  },
  {
    id: 2,
    code: 'K2',
    title: 'Khay 2',
    label: 'AIR/C CLEANER',
    subtitle: 'Bộ lọc gió, hộp lọc khí, ống dẫn nạp',
  },
  {
    id: 3,
    code: 'K3',
    title: 'Khay 3',
    label: 'CASE, COVER HVN',
    subtitle: 'Lốc máy, nắp nồi, vỏ hộp số tiêu chuẩn HVN',
  },
  {
    id: 4,
    code: 'K4',
    title: 'Khay 4',
    label: 'LINH KIỆN ĐỘNG CƠ / ĐIỆN',
    subtitle: 'Cảm biến, ECU, cuộn phát, chi tiết động cơ',
  },
] as const;

export function getLocationCode(trayId: TrayId, slot: SlotNumber): string {
  return `K${trayId}-${slot}`;
}

export function getTrayById(trayId: TrayId): TrayDefinition {
  return TRAYS.find((t) => t.id === trayId) ?? TRAYS[0];
}
