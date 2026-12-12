import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import * as XLSX from 'xlsx';

import { getLocationCode, SLOT_ORDER } from '@/constants/rack';
import {
  IqcImportOptions,
  SampleItem,
  SampleStatus,
  SlotNumber,
  TrayId,
} from '@/types/sample';
import { formatDateTimeVN, formatDateVN, isSampleExpired } from '@/utils/date';

export const IQC_SHEET_NAME = 'Kho dữ liệu';

export const IQC_EXPORT_HEADERS = [
  'AppID',
  'STT',
  'Mã sản phẩm',
  'Tên sản phẩm',
  'Mã mẫu',
  'Loại hình mẫu',
  'Ngày thiết lập',
  'Ngày hiệu lực',
  'Ngày hết hiệu lực',
  'Người quản lý',
  'Bộ phận nhận',
  'Tình trạng',
  'Vị trí bảo quản',
  'Ghi chú',
  'Ảnh mẫu',
  'Mã QR',
  'Người cập nhật',
  'Ngày cập nhật',
] as const;

export interface ExcelInvalidRow {
  rowNumber: number;
  appId?: string;
  name?: string;
  reason: string;
}

export interface ExcelRowWarning {
  rowNumber: number;
  appId: string;
  message: string;
}

export interface ExcelParseResult {
  fileName: string;
  sheetName: string;
  totalRows: number;
  validRows: SampleItem[];
  invalidRows: ExcelInvalidRow[];
  warnings: ExcelRowWarning[];
  expiredCount: number;
  missingConditionCount: number;
  duplicateSampleCodeCount: number;
}

type IqcColumnKey =
  | 'appId'
  | 'stt'
  | 'partNumber'
  | 'name'
  | 'sampleCode'
  | 'sampleType'
  | 'createdDate'
  | 'effectiveDate'
  | 'expiryDate'
  | 'manager'
  | 'receivingDept'
  | 'qcCondition'
  | 'storageLocation'
  | 'notes'
  | 'imageUrl'
  | 'qrCode'
  | 'updatedBy'
  | 'updatedAt';

const IQC_HEADER_ALIASES: Record<IqcColumnKey, string[]> = {
  appId: ['appid', 'app id', 'ma app', 'id mau'],
  stt: ['stt', 'so thu tu', 'no'],
  partNumber: ['ma san pham', 'ma sp', 'ma linh kien', 'part number', 'part no', 'p/n', 'pn'],
  name: ['ten san pham', 'ten sp', 'ten mau', 'ten vat mau', 'product name', 'name'],
  sampleCode: ['ma mau', 'sample code', 'code'],
  sampleType: ['loai hinh mau', 'loai mau', 'sample type', 'type'],
  createdDate: ['ngay thiet lap', 'created date', 'ngay tao'],
  effectiveDate: ['ngay hieu luc', 'effective date', 'tu ngay'],
  expiryDate: ['ngay het hieu luc', 'ngay het han', 'expiry date', 'han hieu luc'],
  manager: ['nguoi quan ly', 'quan ly', 'manager', 'pic'],
  receivingDept: ['bo phan nhan', 'nguoi nhan', 'phong ban', 'receiving dept', 'department'],
  qcCondition: ['tinh trang', 'condition', 'qc condition', 'ket qua'],
  storageLocation: ['vi tri bao quan', 'vi tri', 'storage location', 'location', 'tu ke'],
  notes: ['ghi chu', 'notes', 'note', 'mo ta'],
  imageUrl: ['anh mau', 'hinh anh', 'image', 'image url', 'anh'],
  qrCode: ['ma qr', 'qr code', 'qrcode', 'qr'],
  updatedBy: ['nguoi cap nhat', 'updated by'],
  updatedAt: ['ngay cap nhat', 'updated at', 'thoi gian cap nhat'],
};

const EXCEL_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function normalizeKey(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function collapseSpaces(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function normalizePersonOrDept(value: unknown): string {
  const cleaned = collapseSpaces(value);
  if (!cleaned) return '';
  // Preserve short uppercase codes like QC, IQC, QA, R&D
  if (cleaned.length <= 5 && cleaned === cleaned.toUpperCase()) {
    return cleaned;
  }
  return cleaned
    .split(' ')
    .map((word) => {
      if (!word) return '';
      if (word.length <= 4 && word === word.toUpperCase() && /[A-Z]/.test(word)) {
        return word;
      }
      return word.charAt(0).toLocaleUpperCase('vi-VN') + word.slice(1);
    })
    .join(' ');
}

function normalizeStorageLocation(value: unknown): string {
  const cleaned = collapseSpaces(value);
  if (!cleaned) return 'Tủ mẫu IQC';
  return cleaned.charAt(0).toLocaleUpperCase('vi-VN') + cleaned.slice(1);
}

function matchHeader(cell: unknown): IqcColumnKey | null {
  const norm = normalizeKey(cell)
    .replace(/[(*)]/g, '')
    .replace(/[:_-]+/g, ' ')
    .trim();
  if (!norm) return null;

  for (const [key, aliases] of Object.entries(IQC_HEADER_ALIASES) as [
    IqcColumnKey,
    string[],
  ][]) {
    if (aliases.some((alias) => norm === alias)) {
      return key;
    }
  }
  for (const [key, aliases] of Object.entries(IQC_HEADER_ALIASES) as [
    IqcColumnKey,
    string[],
  ][]) {
    if (aliases.some((alias) => norm.startsWith(`${alias} `))) {
      return key;
    }
  }
  return null;
}

function parseExcelDate(raw: unknown): string | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const d = new Date(raw);
    d.setHours(12, 0, 0, 0);
    return d.toISOString();
  }

  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 15000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const d = new Date(
        parsed.y,
        parsed.m - 1,
        parsed.d,
        parsed.H || 12,
        parsed.M || 0,
        parsed.S || 0
      );
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    }
  }

  const text = collapseSpaces(raw);
  if (!text) return undefined;

  // DD/MM/YYYY or DD-MM-YYYY (with optional HH:mm)
  const dmyMatch = text.match(
    /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/
  );
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const hour = dmyMatch[4] ? Number(dmyMatch[4]) : 12;
    const min = dmyMatch[5] ? Number(dmyMatch[5]) : 0;
    const d = new Date(year, month - 1, day, hour, min, 0, 0);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = text.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const d = new Date(year, month - 1, day, 12, 0, 0, 0);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }

  const fallback = new Date(text);
  if (!Number.isNaN(fallback.getTime())) {
    return fallback.toISOString();
  }

  return undefined;
}

function extractTrayAndSlot(storageLocation: string): {
  trayId: TrayId | null;
  slotCode: SlotNumber | null;
} {
  const upper = storageLocation.toUpperCase();

  // Direct K1-01 .. K4-06 pattern
  const kMatch = upper.match(/\bK([1-4])\s*[-_:\s]\s*0?([1-7])\b/);
  if (kMatch) {
    const trayId = Number(kMatch[1]) as TrayId;
    const slotPadded = kMatch[2].padStart(2, '0') as SlotNumber;
    return {
      trayId,
      slotCode: SLOT_ORDER.includes(slotPadded) ? slotPadded : null,
    };
  }

  // "Khay 1..4" (only 1..4 exist on the 4-tray physical rack; Khay 7 etc. remain null)
  const trayMatch = normalizeKey(storageLocation).match(/\bkhay\s*(\d+)\b/);
  if (trayMatch) {
    const num = Number(trayMatch[1]);
    if (num >= 1 && num <= 4) {
      const slotMatch = upper.match(/\b(?:O|Ô|SLOT)\s*0?([1-7])\b/);
      const slotPadded = slotMatch
        ? (slotMatch[1].padStart(2, '0') as SlotNumber)
        : null;
      return {
        trayId: num as TrayId,
        slotCode: slotPadded && SLOT_ORDER.includes(slotPadded) ? slotPadded : null,
      };
    }
  }

  return { trayId: null, slotCode: null };
}

function inferTrayByKeyword(item: SampleItem): TrayId | null {
  const haystack = normalizeKey(
    `${item.name} ${item.sampleType} ${item.storageLocation} ${item.notes ?? ''}`
  );
  if (
    haystack.includes('air/c') ||
    haystack.includes('air cleaner') ||
    haystack.includes('air c') ||
    haystack.includes('loc gio') ||
    haystack.includes('duct') ||
    haystack.includes('ong hut')
  ) {
    return 2;
  }
  if (
    haystack.includes('case') ||
    haystack.includes('cover') ||
    haystack.includes('loc may') ||
    haystack.includes('nap noi') ||
    haystack.includes('crankcase')
  ) {
    return 3;
  }
  if (
    haystack.includes('ngoai quan') ||
    haystack.includes('mat na') ||
    haystack.includes('op ') ||
    haystack.includes('chan bun') ||
    haystack.includes('visor') ||
    haystack.includes('son ')
  ) {
    return 1;
  }
  if (
    haystack.includes('ecu') ||
    haystack.includes('cam bien') ||
    haystack.includes('sensor') ||
    haystack.includes('stator') ||
    haystack.includes('bugi') ||
    haystack.includes('kim phun') ||
    haystack.includes('dong co')
  ) {
    return 4;
  }
  return null;
}

export function applyIqcImportOptions(
  items: SampleItem[],
  options: IqcImportOptions
): SampleItem[] {
  return items.map((item) => {
    let nextStatus: SampleStatus = item.status;
    if (options.autoFlagExpired && isSampleExpired(item.expiryDate)) {
      nextStatus = 'overdue';
    }

    let nextTrayId = item.trayId;
    if (options.autoAssignTrays && nextTrayId === null) {
      nextTrayId = inferTrayByKeyword(item);
    }

    const nextLocationCode =
      nextTrayId && item.slotCode
        ? getLocationCode(nextTrayId, item.slotCode)
        : nextTrayId
          ? `Khay ${nextTrayId} • ${item.storageLocation}`
          : item.storageLocation;

    return {
      ...item,
      status: nextStatus,
      trayId: nextTrayId,
      locationCode: nextLocationCode,
    };
  });
}

function findTargetSheetName(workbook: XLSX.WorkBook): string | null {
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) return null;
  const preferredNorm = normalizeKey(IQC_SHEET_NAME);
  const found = workbook.SheetNames.find(
    (name) => normalizeKey(name) === preferredNorm
  );
  return found ?? workbook.SheetNames[0];
}

export function parseWorkbookToResult(
  workbook: XLSX.WorkBook,
  fileName: string
): ExcelParseResult {
  const sheetName = findTargetSheetName(workbook);
  if (!sheetName) {
    return {
      fileName,
      sheetName: '(Trống)',
      totalRows: 0,
      validRows: [],
      invalidRows: [{ rowNumber: 1, reason: 'File Excel không có sheet dữ liệu nào.' }],
      warnings: [],
      expiredCount: 0,
      missingConditionCount: 0,
      duplicateSampleCodeCount: 0,
    };
  }

  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (matrix.length === 0) {
    return {
      fileName,
      sheetName,
      totalRows: 0,
      validRows: [],
      invalidRows: [{ rowNumber: 1, reason: `Sheet "${sheetName}" đang trống.` }],
      warnings: [],
      expiredCount: 0,
      missingConditionCount: 0,
      duplicateSampleCodeCount: 0,
    };
  }

  let headerRowIdx = -1;
  let colMap: Partial<Record<IqcColumnKey, number>> = {};

  for (let i = 0; i < Math.min(matrix.length, 10); i++) {
    const row = matrix[i] ?? [];
    const candidate: Partial<Record<IqcColumnKey, number>> = {};
    let hits = 0;
    row.forEach((cell, colIdx) => {
      const matched = matchHeader(cell);
      if (matched && candidate[matched] === undefined) {
        candidate[matched] = colIdx;
        hits += 1;
      }
    });
    if (hits >= 3) {
      headerRowIdx = i;
      colMap = candidate;
      break;
    }
  }

  if (headerRowIdx === -1) {
    return {
      fileName,
      sheetName,
      totalRows: 0,
      validRows: [],
      invalidRows: [
        {
          rowNumber: 1,
          reason:
            'Không nhận diện được dòng tiêu đề chuẩn IQC (AppID, Mã sản phẩm, Tên sản phẩm, Mã mẫu...).',
        },
      ],
      warnings: [],
      expiredCount: 0,
      missingConditionCount: 0,
      duplicateSampleCodeCount: 0,
    };
  }

  const validRows: SampleItem[] = [];
  const invalidRows: ExcelInvalidRow[] = [];
  const warnings: ExcelRowWarning[] = [];
  const seenSampleCodes = new Set<string>();
  const nowIso = new Date().toISOString();

  let totalRows = 0;
  let expiredCount = 0;
  let missingConditionCount = 0;
  let duplicateSampleCodeCount = 0;
  let autoIdSeq = 1;

  const getCell = (row: unknown[], key: IqcColumnKey): unknown => {
    const idx = colMap[key];
    return idx === undefined ? '' : row[idx];
  };

  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] ?? [];
    const hasAnyValue = row.some((c) => collapseSpaces(c).length > 0);
    if (!hasAnyValue) continue;

    totalRows += 1;
    const excelRowNum = r + 1;

    const rawAppId = collapseSpaces(getCell(row, 'appId')).toUpperCase();
    const rawStt = Number(getCell(row, 'stt'));
    const partNumber = collapseSpaces(getCell(row, 'partNumber'));
    const name = collapseSpaces(getCell(row, 'name'));
    const sampleCode = collapseSpaces(getCell(row, 'sampleCode'));
    const sampleType = collapseSpaces(getCell(row, 'sampleType')) || 'Mẫu chuẩn IQC';

    if (!name && !partNumber && !sampleCode) {
      invalidRows.push({
        rowNumber: excelRowNum,
        appId: rawAppId || undefined,
        reason: 'Thiếu đồng thời Tên sản phẩm, Mã sản phẩm và Mã mẫu',
      });
      continue;
    }

    const appId =
      rawAppId || `MAU-${String(autoIdSeq++).padStart(6, '0')}`;
    const stt = Number.isFinite(rawStt) && rawStt > 0 ? rawStt : totalRows;

    const createdDate = parseExcelDate(getCell(row, 'createdDate'));
    const effectiveDate = parseExcelDate(getCell(row, 'effectiveDate'));
    const expiryDate = parseExcelDate(getCell(row, 'expiryDate'));

    const manager = normalizePersonOrDept(getCell(row, 'manager')) || 'IQC';
    const receivingDept = normalizePersonOrDept(getCell(row, 'receivingDept')) || 'IQC';
    const qcCondition = collapseSpaces(getCell(row, 'qcCondition'));
    const storageLocation = normalizeStorageLocation(getCell(row, 'storageLocation'));
    const notes = collapseSpaces(getCell(row, 'notes')) || undefined;
    const imageUrl = collapseSpaces(getCell(row, 'imageUrl')) || undefined;
    const qrCode = collapseSpaces(getCell(row, 'qrCode')) || appId;
    const updatedBy = normalizePersonOrDept(getCell(row, 'updatedBy')) || undefined;
    const updatedAt = parseExcelDate(getCell(row, 'updatedAt')) ?? nowIso;

    const { trayId, slotCode } = extractTrayAndSlot(storageLocation);
    const locationCode =
      trayId && slotCode
        ? getLocationCode(trayId, slotCode)
        : trayId
          ? `Khay ${trayId} • ${storageLocation}`
          : storageLocation;

    // Warnings tracking (non-blocking!)
    if (isSampleExpired(expiryDate)) {
      expiredCount += 1;
      warnings.push({
        rowNumber: excelRowNum,
        appId,
        message: `Hết hiệu lực (${formatDateVN(expiryDate)}) — ${name || partNumber}`,
      });
    }
    if (!qcCondition) {
      missingConditionCount += 1;
    }
    if (sampleCode) {
      const scKey = sampleCode.toUpperCase();
      if (seenSampleCodes.has(scKey)) {
        duplicateSampleCodeCount += 1;
        warnings.push({
          rowNumber: excelRowNum,
          appId,
          message: `Trùng Mã mẫu "${sampleCode}" (${name || partNumber})`,
        });
      } else {
        seenSampleCodes.add(scKey);
      }
    }

    const item: SampleItem = {
      id: `iqc-${appId.toLowerCase()}`,
      appId,
      stt,
      partNumber: partNumber || sampleCode || appId,
      name: name || sampleCode || partNumber,
      sampleCode: sampleCode || appId,
      sampleType,
      createdDate,
      effectiveDate,
      expiryDate,
      manager,
      receivingDept,
      qcCondition,
      storageLocation,
      notes,
      imageUrl,
      qrCode,
      updatedBy: updatedBy ?? manager,
      updatedAt,
      trayId,
      slotCode,
      locationCode,
      status: 'in_stock',
      specs: {
        model: sampleType,
        material: qcCondition ? `Tình trạng IQC: ${qcCondition}` : 'Chưa xác định',
        revision: sampleCode || 'IQC',
        weight: '--',
        supplier: receivingDept,
        standard: 'IQC Standard',
        notes,
      },
      history: [],
    };

    validRows.push(item);
  }

  return {
    fileName,
    sheetName,
    totalRows,
    validRows,
    invalidRows,
    warnings,
    expiredCount,
    missingConditionCount,
    duplicateSampleCodeCount,
  };
}

export async function pickAndParseExcelFile(): Promise<ExcelParseResult | null> {
  const pickerTypes =
    Platform.OS === 'web'
      ? [
          '.xlsx',
          '.xls',
          '.csv',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
          'application/csv',
          'text/comma-separated-values',
        ]
      : [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
          'application/csv',
          'text/comma-separated-values',
        ];

  const result = await DocumentPicker.getDocumentAsync({
    type: pickerTypes,
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  const fileName = asset.name || 'iqc_import.xlsx';
  const lowerName = fileName.toLowerCase();

  if (
    !lowerName.endsWith('.xlsx') &&
    !lowerName.endsWith('.xls') &&
    !lowerName.endsWith('.csv')
  ) {
    throw new Error('Vui lòng chọn tệp có định dạng .xlsx, .xls hoặc .csv.');
  }

  let workbook: XLSX.WorkBook;

  if (lowerName.endsWith('.csv')) {
    let csvText: string;
    if (Platform.OS === 'web') {
      if (asset.file) {
        csvText = await asset.file.text();
      } else {
        const res = await fetch(asset.uri);
        csvText = await res.text();
      }
    } else {
      const file = new File(asset.uri);
      csvText = await file.text();
    }
    workbook = XLSX.read(csvText, { type: 'string' });
  } else if (Platform.OS === 'web') {
    let arrayBuffer: ArrayBuffer;
    if (asset.file) {
      arrayBuffer = await asset.file.arrayBuffer();
    } else {
      const res = await fetch(asset.uri);
      arrayBuffer = await res.arrayBuffer();
    }
    workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: false });
  } else {
    const file = new File(asset.uri);
    const base64 = await file.base64();
    workbook = XLSX.read(base64, { type: 'base64', cellDates: false });
  }

  return parseWorkbookToResult(workbook, fileName);
}

async function saveOrShareWorkbook(
  workbook: XLSX.WorkBook,
  filename: string,
  dialogTitle: string
): Promise<void> {
  if (Platform.OS === 'web') {
    const out = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const blob = new Blob([out], { type: EXCEL_MIME_TYPE });

    const nav =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & {
            share?: (data: ShareData) => Promise<void>;
            canShare?: (data: ShareData) => boolean;
          })
        : undefined;
    const isMobileUa =
      typeof nav?.userAgent === 'string' &&
      /iPhone|iPad|iPod|Android|Mobile/i.test(nav.userAgent);

    if (
      isMobileUa &&
      nav &&
      typeof nav.share === 'function' &&
      typeof globalThis.File === 'function'
    ) {
      try {
        const shareFile = new globalThis.File([blob], filename, {
          type: EXCEL_MIME_TYPE,
        });
        if (!nav.canShare || nav.canShare({ files: [shareFile] })) {
          await nav.share({ files: [shareFile], title: dialogTitle });
          return;
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        // Fallback to anchor download below if Web Share fails
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return;
  }

  const base64 = XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' }) as string;
  const targetFile = new File(Paths.cache, filename);
  targetFile.create({ overwrite: true });
  await targetFile.write(base64, { encoding: 'base64' });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Thiết bị hiện không hỗ trợ chia sẻ hoặc lưu tệp.');
  }

  await Sharing.shareAsync(targetFile.uri, {
    mimeType: EXCEL_MIME_TYPE,
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
    dialogTitle,
  });
}

const IQC_COL_WIDTHS = [
  { wch: 13 }, // AppID
  { wch: 6 },  // STT
  { wch: 18 }, // Mã sản phẩm
  { wch: 34 }, // Tên sản phẩm
  { wch: 15 }, // Mã mẫu
  { wch: 20 }, // Loại hình mẫu
  { wch: 14 }, // Ngày thiết lập
  { wch: 14 }, // Ngày hiệu lực
  { wch: 16 }, // Ngày hết hiệu lực
  { wch: 14 }, // Người quản lý
  { wch: 14 }, // Bộ phận nhận
  { wch: 12 }, // Tình trạng
  { wch: 20 }, // Vị trí bảo quản
  { wch: 28 }, // Ghi chú
  { wch: 18 }, // Ảnh mẫu
  { wch: 14 }, // Mã QR
  { wch: 16 }, // Người cập nhật
  { wch: 18 }, // Ngày cập nhật
];

export async function downloadSampleTemplateExcel(): Promise<void> {
  const exampleRows = [
    [
      'MAU-000001',
      1,
      '17240-K2Z-V00',
      'Duct Air Cleaner (2 pcs)',
      'IQC-SA-011',
      'Mẫu ngoại quan OK',
      '01/03/2026',
      '05/03/2026',
      '05/03/2027',
      'Ngân',
      'Vân',
      'OK',
      'Tủ B Khay 2',
      'Mẫu chuẩn đối chiếu Air Cleaner',
      '',
      'MAU-000001',
      'Ngân',
      '12/12/2026 09:00',
    ],
    [
      'MAU-000002',
      2,
      '11341-K2Z-V00',
      'Nắp lốc máy trái (L. Crankcase Cover)',
      'IQC-SA-012',
      'Mẫu giới hạn',
      '10/01/2026',
      '15/01/2026',
      '15/01/2027',
      'QC',
      'Chung',
      'A',
      'Tủ C Khay 3',
      'Mẫu giới hạn đúc áp lực HVN',
      '',
      'MAU-000002',
      'QC',
      '12/12/2026 09:00',
    ],
    [
      'MAU-000003',
      3,
      '38770-K2Z-V01',
      'Bộ điều khiển trung tâm ECU PGM-FI',
      'IQC-SA-013',
      'Mẫu sx loạt',
      '',
      '01/02/2025',
      '01/02/2026',
      'Minh',
      'Hiền',
      '',
      'Tủ mẫu IQC',
      'Cần kiểm tra gia hạn hiệu lực',
      '',
      'MAU-000003',
      'Minh',
      '12/12/2026 09:00',
    ],
  ];

  const sheet = XLSX.utils.aoa_to_sheet([[...IQC_EXPORT_HEADERS], ...exampleRows]);
  sheet['!cols'] = IQC_COL_WIDTHS;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, IQC_SHEET_NAME);

  await saveOrShareWorkbook(
    wb,
    'Mau_Nhap_IQC_18_Cot.xlsx',
    'Tải file Excel mẫu IQC 18 cột'
  );
}

export async function exportSamplesToExcel(samples: SampleItem[]): Promise<void> {
  const rows = samples.map((s, idx) => [
    s.appId,
    s.stt || idx + 1,
    s.partNumber,
    s.name,
    s.sampleCode,
    s.sampleType,
    s.createdDate ? formatDateVN(s.createdDate) : '',
    s.effectiveDate ? formatDateVN(s.effectiveDate) : '',
    s.expiryDate ? formatDateVN(s.expiryDate) : '',
    s.manager,
    s.receivingDept,
    s.qcCondition,
    s.storageLocation,
    s.notes ?? '',
    s.imageUrl ?? '',
    s.qrCode || s.appId,
    s.updatedBy ?? '',
    s.updatedAt ? formatDateTimeVN(s.updatedAt) : '',
  ]);

  const sheet = XLSX.utils.aoa_to_sheet([[...IQC_EXPORT_HEADERS], ...rows]);
  sheet['!cols'] = IQC_COL_WIDTHS;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, IQC_SHEET_NAME);

  await saveOrShareWorkbook(
    wb,
    'Danh_sach_Mau_chuan_IQC_Export.xlsx',
    'Xuất file Excel IQC chuẩn 18 cột'
  );
}
