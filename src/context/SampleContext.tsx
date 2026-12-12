import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { getLocationCode } from '@/constants/rack';
import { createSeedSamples } from '@/data/seedData';
import {
  AppSettings,
  AuditEvent,
  CheckInPayload,
  CheckOutPayload,
  ImportMode,
  ImportSummary,
  RackFilter,
  SampleItem,
  SampleStatus,
  SlotNumber,
  TrayId,
} from '@/types/sample';
import { isSampleExpired, reconcileSampleStatus } from '@/utils/date';

const SAMPLES_STORAGE_KEY = '@sample_manager/samples_v2';
const SETTINGS_STORAGE_KEY = '@sample_manager/settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  defaultSimulatorOnWeb: Platform.OS === 'web',
};

const DEFAULT_FILTER: RackFilter = {
  trayId: 'all',
  status: 'all',
  query: '',
  manager: 'all',
  receivingDept: 'all',
  onlyExpired: false,
  storageLocation: 'all',
};

export interface SampleStats {
  total: number;
  in_stock: number;
  checked_out: number;
  overdue: number;
  maintenance: number;
  expired: number;
}

export interface UpdateLocationPayload {
  trayId: TrayId | null;
  slotCode: SlotNumber | null;
  storageLocation: string;
  updatedBy?: string;
}

interface SampleContextValue {
  samples: SampleItem[];
  isLoading: boolean;
  stats: SampleStats;
  selectedSampleId: string | null;
  selectedSample: SampleItem | null;
  activeForm: 'checkout' | 'checkin' | null;
  importModalVisible: boolean;
  rackFilter: RackFilter;
  settings: AppSettings;
  openSampleDetail: (sampleId: string) => void;
  closeSampleDetail: () => void;
  openCheckOutForm: (sampleId: string) => void;
  openCheckInForm: (sampleId: string) => void;
  closeForm: () => void;
  openImportModal: () => void;
  closeImportModal: () => void;
  setRackFilter: React.Dispatch<React.SetStateAction<RackFilter>>;
  resetRackFilter: () => void;
  checkOutSample: (sampleId: string, payload: CheckOutPayload) => void;
  checkInSample: (sampleId: string, payload: CheckInPayload) => void;
  sendToMaintenance: (sampleId: string, note: string) => void;
  updateSampleLocation: (sampleId: string, payload: UpdateLocationPayload) => void;
  importSamples: (incoming: SampleItem[], mode: ImportMode) => ImportSummary;
  findSampleByQr: (rawCode: string) => SampleItem | null;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetDemoData: () => Promise<void>;
}

const SampleContext = createContext<SampleContextValue | null>(null);

function makeEventId(): string {
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function SampleProvider({ children }: { children: React.ReactNode }) {
  const [samples, setSamples] = useState<SampleItem[]>(() => createSeedSamples());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [activeForm, setActiveForm] = useState<'checkout' | 'checkin' | null>(null);
  const [importModalVisible, setImportModalVisible] = useState<boolean>(false);
  const [rackFilter, setRackFilter] = useState<RackFilter>(DEFAULT_FILTER);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      try {
        const [rawSamples, rawSettings] = await Promise.all([
          AsyncStorage.getItem(SAMPLES_STORAGE_KEY),
          AsyncStorage.getItem(SETTINGS_STORAGE_KEY),
        ]);

        if (!mounted) return;

        if (rawSamples) {
          const parsed = JSON.parse(rawSamples) as SampleItem[];
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.appId) {
            setSamples(parsed.map(reconcileSampleStatus));
          } else {
            const seeded = createSeedSamples();
            setSamples(seeded);
            await AsyncStorage.setItem(SAMPLES_STORAGE_KEY, JSON.stringify(seeded));
          }
        } else {
          const seeded = createSeedSamples();
          setSamples(seeded);
          await AsyncStorage.setItem(SAMPLES_STORAGE_KEY, JSON.stringify(seeded));
        }

        if (rawSettings) {
          const parsedSettings = JSON.parse(rawSettings) as Partial<AppSettings>;
          setSettings({ ...DEFAULT_SETTINGS, ...parsedSettings });
        }
      } catch {
        // Fallback to seeded in-memory state
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    void hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  const persistSamples = useCallback((next: SampleItem[]) => {
    setSamples(next);
    AsyncStorage.setItem(SAMPLES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const stats = useMemo<SampleStats>(() => {
    const counts: SampleStats = {
      total: samples.length,
      in_stock: 0,
      checked_out: 0,
      overdue: 0,
      maintenance: 0,
      expired: 0,
    };
    for (const item of samples) {
      counts[item.status] += 1;
      if (isSampleExpired(item.expiryDate)) {
        counts.expired += 1;
      }
    }
    return counts;
  }, [samples]);

  const selectedSample = useMemo(
    () => samples.find((s) => s.id === selectedSampleId) ?? null,
    [samples, selectedSampleId]
  );

  const openSampleDetail = useCallback((sampleId: string) => {
    setSelectedSampleId(sampleId);
    setActiveForm(null);
  }, []);

  const closeSampleDetail = useCallback(() => {
    setSelectedSampleId(null);
    setActiveForm(null);
  }, []);

  const openCheckOutForm = useCallback((sampleId: string) => {
    setSelectedSampleId(sampleId);
    setActiveForm('checkout');
  }, []);

  const openCheckInForm = useCallback((sampleId: string) => {
    setSelectedSampleId(sampleId);
    setActiveForm('checkin');
  }, []);

  const closeForm = useCallback(() => {
    setActiveForm(null);
  }, []);

  const openImportModal = useCallback(() => {
    setImportModalVisible(true);
  }, []);

  const closeImportModal = useCallback(() => {
    setImportModalVisible(false);
  }, []);

  const resetRackFilter = useCallback(() => {
    setRackFilter(DEFAULT_FILTER);
  }, []);

  const checkOutSample = useCallback(
    (sampleId: string, payload: CheckOutPayload) => {
      const nowIso = new Date().toISOString();
      const actor = payload.borrowerName.trim();
      const next = samples.map((item) => {
        if (item.id !== sampleId) return item;
        const event: AuditEvent = {
          id: makeEventId(),
          action: 'check_out',
          timestamp: nowIso,
          actor,
          department: payload.department.trim(),
          note: payload.purpose.trim(),
        };
        const updated: SampleItem = {
          ...item,
          status: 'checked_out',
          currentLoan: {
            borrowerName: actor,
            department: payload.department.trim(),
            purpose: payload.purpose.trim(),
            checkedOutAt: nowIso,
            dueDate: payload.dueDate,
          },
          history: [event, ...item.history],
          updatedBy: actor,
          updatedAt: nowIso,
        };
        return reconcileSampleStatus(updated);
      });
      persistSamples(next);
      setActiveForm(null);
    },
    [samples, persistSamples]
  );

  const checkInSample = useCallback(
    (sampleId: string, payload: CheckInPayload) => {
      const nowIso = new Date().toISOString();
      const nextStatus: SampleStatus =
        payload.condition === 'normal' ? 'in_stock' : 'maintenance';

      const next = samples.map((item) => {
        if (item.id !== sampleId) return item;
        const conditionText =
          payload.condition === 'normal'
            ? 'Tình trạng bình thường'
            : payload.condition === 'damaged'
              ? 'Phát hiện hư hỏng'
              : 'Cần bảo trì / hiệu chuẩn';

        const isFinishingMaintenance = item.status === 'maintenance';
        const defaultNote = isFinishingMaintenance
          ? `Hoàn tất bảo trì (${conditionText}), đặt về ${payload.confirmedSlot}`
          : `Trả mẫu (${conditionText}) • Đã xác nhận vị trí ${payload.confirmedSlot}`;

        const actor =
          payload.returnedBy.trim() ||
          item.currentLoan?.borrowerName ||
          'Kỹ thuật viên Kho';

        const event: AuditEvent = {
          id: makeEventId(),
          action: isFinishingMaintenance && nextStatus === 'in_stock' ? 'maintenance_done' : 'check_in',
          timestamp: nowIso,
          actor,
          department: item.currentLoan?.department ?? 'IQC',
          note: payload.note.trim() ? `${defaultNote} — ${payload.note.trim()}` : defaultNote,
          condition: payload.condition,
          confirmedSlot: payload.confirmedSlot,
        };

        return {
          ...item,
          status: nextStatus,
          qcCondition: payload.condition === 'normal' ? item.qcCondition || 'OK' : item.qcCondition,
          currentLoan: undefined,
          history: [event, ...item.history],
          updatedBy: actor,
          updatedAt: nowIso,
        };
      });
      persistSamples(next);
      setActiveForm(null);
    },
    [samples, persistSamples]
  );

  const sendToMaintenance = useCallback(
    (sampleId: string, note: string) => {
      const nowIso = new Date().toISOString();
      const next = samples.map((item) => {
        if (item.id !== sampleId) return item;
        const actor = 'Quản lý Kho mẫu';
        const event: AuditEvent = {
          id: makeEventId(),
          action: 'maintenance_start',
          timestamp: nowIso,
          actor,
          department: 'IQC',
          note: note.trim() || 'Chuyển sang trạng thái bảo trì kiểm tra định kỳ',
          condition: 'needs_maintenance',
        };
        return {
          ...item,
          status: 'maintenance' as SampleStatus,
          currentLoan: undefined,
          history: [event, ...item.history],
          updatedBy: actor,
          updatedAt: nowIso,
        };
      });
      persistSamples(next);
    },
    [samples, persistSamples]
  );

  const updateSampleLocation = useCallback(
    (sampleId: string, payload: UpdateLocationPayload) => {
      const nowIso = new Date().toISOString();
      const actor = payload.updatedBy?.trim() || 'Quản lý IQC';
      const cleanedStorage = payload.storageLocation.trim() || 'Tủ mẫu IQC';
      const computedLoc =
        payload.trayId && payload.slotCode
          ? getLocationCode(payload.trayId, payload.slotCode)
          : payload.trayId
            ? `Khay ${payload.trayId} • ${cleanedStorage}`
            : cleanedStorage;

      const next = samples.map((item) => {
        if (item.id !== sampleId) return item;
        const event: AuditEvent = {
          id: makeEventId(),
          action: 'location_update',
          timestamp: nowIso,
          actor,
          department: 'IQC',
          note: `Cập nhật vị trí lưu trữ thành ${computedLoc} (${cleanedStorage})`,
          confirmedSlot: computedLoc,
        };
        return {
          ...item,
          trayId: payload.trayId,
          slotCode: payload.slotCode,
          storageLocation: cleanedStorage,
          locationCode: computedLoc,
          history: [event, ...item.history],
          updatedBy: actor,
          updatedAt: nowIso,
        };
      });
      persistSamples(next);
    },
    [samples, persistSamples]
  );

  const importSamples = useCallback(
    (incoming: SampleItem[], mode: ImportMode): ImportSummary => {
      const nowIso = new Date().toISOString();
      const normalizedIncoming = incoming.map((item) => reconcileSampleStatus(item));

      if (mode === 'replace') {
        const dedupedByAppId = new Map<string, SampleItem>();
        for (const item of normalizedIncoming) {
          const key = item.appId.trim().toUpperCase();
          const event: AuditEvent = {
            id: makeEventId(),
            action: 'excel_import',
            timestamp: nowIso,
            actor: item.updatedBy || 'Nhập Excel IQC',
            department: `IQC • ${item.receivingDept || 'Kho'}`,
            note: `Nạp mới từ Excel (${item.appId} • ${item.locationCode})`,
            confirmedSlot: item.locationCode,
          };
          dedupedByAppId.set(key, {
            ...item,
            history: [event, ...item.history],
            updatedBy: item.updatedBy || 'Nhập Excel IQC',
            updatedAt: nowIso,
          });
        }
        const nextList = Array.from(dedupedByAppId.values());
        persistSamples(nextList);
        setSelectedSampleId(null);
        setActiveForm(null);
        return {
          totalImported: nextList.length,
          added: nextList.length,
          updated: 0,
          mode,
        };
      }

      // Merge & update strictly by AppID
      const working = [...samples];
      const indexByAppId = new Map<string, number>();
      working.forEach((s, idx) => {
        indexByAppId.set(s.appId.trim().toUpperCase(), idx);
      });

      let added = 0;
      let updated = 0;

      for (const item of normalizedIncoming) {
        const key = item.appId.trim().toUpperCase();
        const existingIdx = indexByAppId.get(key);

        if (existingIdx !== undefined) {
          const existing = working[existingIdx];
          const event: AuditEvent = {
            id: makeEventId(),
            action: 'excel_import',
            timestamp: nowIso,
            actor: item.updatedBy || 'Nhập Excel IQC',
            department: `IQC • ${item.receivingDept || 'Kho'}`,
            note: `Cập nhật từ Excel IQC (${item.appId} • ${item.locationCode})`,
            confirmedSlot: item.locationCode,
          };
          working[existingIdx] = {
            ...item,
            id: existing.id,
            // Preserve active operational loan & status if currently checked out in app
            status:
              existing.status === 'checked_out' || existing.status === 'overdue'
                ? existing.status
                : item.status,
            currentLoan: existing.currentLoan ?? item.currentLoan,
            history: [event, ...existing.history],
            updatedBy: item.updatedBy || 'Nhập Excel IQC',
            updatedAt: nowIso,
          };
          updated += 1;
        } else {
          const event: AuditEvent = {
            id: makeEventId(),
            action: 'excel_import',
            timestamp: nowIso,
            actor: item.updatedBy || 'Nhập Excel IQC',
            department: `IQC • ${item.receivingDept || 'Kho'}`,
            note: `Thêm mới từ Excel IQC (${item.appId} • ${item.locationCode})`,
            confirmedSlot: item.locationCode,
          };
          const inserted: SampleItem = {
            ...item,
            history: [event, ...item.history],
            updatedBy: item.updatedBy || 'Nhập Excel IQC',
            updatedAt: nowIso,
          };
          indexByAppId.set(key, working.length);
          working.push(inserted);
          added += 1;
        }
      }

      persistSamples(working);
      return {
        totalImported: added + updated,
        added,
        updated,
        mode,
      };
    },
    [samples, persistSamples]
  );

  const findSampleByQr = useCallback(
    (rawCode: string): SampleItem | null => {
      const needle = rawCode.trim().toUpperCase();
      if (!needle) return null;

      return (
        samples.find(
          (item) =>
            item.qrCode.toUpperCase() === needle ||
            item.appId.toUpperCase() === needle ||
            item.sampleCode.toUpperCase() === needle ||
            item.partNumber.toUpperCase() === needle ||
            item.locationCode.toUpperCase() === needle ||
            item.id.toUpperCase() === needle
        ) ?? null
      );
    },
    [samples]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    []
  );

  const resetDemoData = useCallback(async () => {
    const fresh = createSeedSamples();
    setSamples(fresh);
    setSelectedSampleId(null);
    setActiveForm(null);
    setRackFilter(DEFAULT_FILTER);
    await AsyncStorage.setItem(SAMPLES_STORAGE_KEY, JSON.stringify(fresh));
  }, []);

  const value = useMemo<SampleContextValue>(
    () => ({
      samples,
      isLoading,
      stats,
      selectedSampleId,
      selectedSample,
      activeForm,
      importModalVisible,
      rackFilter,
      settings,
      openSampleDetail,
      closeSampleDetail,
      openCheckOutForm,
      openCheckInForm,
      closeForm,
      openImportModal,
      closeImportModal,
      setRackFilter,
      resetRackFilter,
      checkOutSample,
      checkInSample,
      sendToMaintenance,
      updateSampleLocation,
      importSamples,
      findSampleByQr,
      updateSettings,
      resetDemoData,
    }),
    [
      samples,
      isLoading,
      stats,
      selectedSampleId,
      selectedSample,
      activeForm,
      importModalVisible,
      rackFilter,
      settings,
      openSampleDetail,
      closeSampleDetail,
      openCheckOutForm,
      openCheckInForm,
      closeForm,
      openImportModal,
      closeImportModal,
      resetRackFilter,
      checkOutSample,
      checkInSample,
      sendToMaintenance,
      updateSampleLocation,
      importSamples,
      findSampleByQr,
      updateSettings,
      resetDemoData,
    ]
  );

  return <SampleContext.Provider value={value}>{children}</SampleContext.Provider>;
}

export function useSamples(): SampleContextValue {
  const ctx = useContext(SampleContext);
  if (!ctx) {
    throw new Error('useSamples must be used inside SampleProvider');
  }
  return ctx;
}
