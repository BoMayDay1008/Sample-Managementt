export type TrayId = 1 | 2 | 3 | 4;

export type SlotNumber = '01' | '04' | '07' | '02' | '05' | '03' | '06';

export type SampleStatus = 'in_stock' | 'checked_out' | 'overdue' | 'maintenance';

export type ReturnCondition = 'normal' | 'damaged' | 'needs_maintenance';

export type AuditAction =
  | 'created'
  | 'check_out'
  | 'check_in'
  | 'maintenance_start'
  | 'maintenance_done'
  | 'overdue_flag'
  | 'excel_import'
  | 'location_update';

export interface SampleSpecs {
  model: string;
  material: string;
  revision: string;
  weight: string;
  supplier: string;
  standard: string;
  notes?: string;
}

export interface LoanRecord {
  borrowerName: string;
  department: string;
  purpose: string;
  checkedOutAt: string;
  dueDate: string;
}

export interface AuditEvent {
  id: string;
  action: AuditAction;
  timestamp: string;
  actor: string;
  department?: string;
  note: string;
  condition?: ReturnCondition;
  confirmedSlot?: string;
}

export interface SampleItem {
  id: string;
  // 18 IQC columns
  appId: string; // AppID (Khóa chính duy nhất, ví dụ MAU-000001)
  stt: number; // STT
  partNumber: string; // Mã sản phẩm
  name: string; // Tên sản phẩm
  sampleCode: string; // Mã mẫu (ví dụ IQC-SA-011)
  sampleType: string; // Loại hình mẫu
  createdDate?: string; // Ngày thiết lập
  effectiveDate?: string; // Ngày hiệu lực
  expiryDate?: string; // Ngày hết hiệu lực
  manager: string; // Người quản lý
  receivingDept: string; // Bộ phận nhận
  qcCondition: string; // Tình trạng trong Excel (OK, A, hoặc '')
  storageLocation: string; // Vị trí bảo quản nguyên bản (Tủ mẫu IQC, Tủ B Khay 4...)
  notes?: string; // Ghi chú
  imageUrl?: string; // Ảnh mẫu
  qrCode: string; // Mã QR (mặc định bằng AppID)
  updatedBy?: string; // Người cập nhật
  updatedAt: string; // Ngày cập nhật

  // Sơ đồ Kệ 4 khay × 7 ô (nullable nếu ở tủ ngoài hoặc chưa gán ô)
  trayId: TrayId | null;
  slotCode: SlotNumber | null;
  locationCode: string; // K{trayId}-{slotCode} hoặc storageLocation

  // Trạng thái vận hành & Lịch sử
  status: SampleStatus;
  specs: SampleSpecs;
  currentLoan?: LoanRecord;
  history: AuditEvent[];
}

export type Sample = SampleItem;

export interface AppSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  defaultSimulatorOnWeb: boolean;
}

export interface RackFilter {
  trayId: TrayId | 'all';
  status: SampleStatus | 'all';
  query: string;
  manager: string | 'all';
  receivingDept: string | 'all';
  onlyExpired: boolean;
  storageLocation: string | 'all';
}

export interface CheckOutPayload {
  borrowerName: string;
  department: string;
  purpose: string;
  dueDate: string;
}

export interface CheckInPayload {
  condition: ReturnCondition;
  note: string;
  confirmedSlot: string;
  returnedBy: string;
}

export type ImportMode = 'merge' | 'replace';

export interface IqcImportOptions {
  autoFlagExpired: boolean;
  autoAssignTrays: boolean;
}

export interface ImportSummary {
  totalImported: number;
  added: number;
  updated: number;
  mode: ImportMode;
}
