export type RegisterType = 'command' | 'announcement' | 'memo' | 'general';

export type SecurityLevel = 'ปกติ' | 'ลับ' | 'ลับมาก' | 'ลับที่สุด';

export type UrgencyLevel = 'ปกติ' | 'ด่วน' | 'ด่วนมาก' | 'ด่วนที่สุด';

export type ArchivalStage =
  | 'เก็บระหว่างปฏิบัติ'
  | 'เก็บไว้เพื่อใช้ในการตรวจสอบ'
  | 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ';

export type RetentionPolicy = 'ห้ามทำลาย' | '10 ปี' | '5 ปี' | '1 ปี';

export type FolderGroupingMode =
  | 'year_type_dept'
  | 'year_dept_type'
  | 'year_type';

export type NamingPatternMode =
  | 'year_reg_docno_subject'
  | 'date_type_reg_subject'
  | 'reg_dept_subject';

export interface SarabanDocument {
  id: string;
  registerType: RegisterType;
  fiscalYearBE: number;
  registerNo: string; // เลขจัดเก็บ เช่น "38/2569"
  docNumber: string; // เลขที่เอกสาร / Name จากชีต Newsletters
  docDate: string; // วันที่ลงนาม YYYY-MM-DD (ค.ศ.)
  archivedAt: string; // วันเวลาที่นำเข้าระบบจัดเก็บ "YYYY-MM-DD HH:mm"
  signerName: string; // ชื่อผู้ลงนาม
  signerPosition: string; // ตำแหน่งผู้ลงนาม
  subject: string; // เรื่อง / Title จากชีต Newsletters
  department: string; // กลุ่มงานเจ้าของเรื่อง
  handlerName: string; // เจ้าหน้าที่ผู้จัดเก็บ
  actionNote: string; // สรุปสาระสำคัญ / หมายเหตุ
  securityLevel: SecurityLevel;
  urgencyLevel: UrgencyLevel;
  archivalStage: ArchivalStage;
  retentionPolicy: RetentionPolicy;
  retentionUntilBE: number | null; // null หมายถึง ห้ามทำลาย (ตลอดไป)
  fileName: string;
  fileSizeBytes?: number;
  mimeType?: string;
  driveFolderPath: string;
  driveFileId?: string;
  driveFileUrl?: string;
  driveFileIds?: string[]; // รองรับเอกสารหลายหน้า (คั่นด้วย || ในชีตเดิม)
  pageUrls?: string[]; // URL ของทุกหน้า (รูปภาพหรือลิงก์ PDF)
  pageCount?: number;
  storageSource: 'local' | 'apps_script';
  status: 'active' | 'archived' | 'trashed';
  updatedAt: string;
}

export interface UploadedFileItem {
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
}

export interface CreateDocumentInput {
  registerType: RegisterType;
  fiscalYearBE: number;
  docNumber: string;
  docDate: string;
  signerName: string;
  signerPosition: string;
  subject: string;
  department: string;
  handlerName: string;
  actionNote: string;
  securityLevel: SecurityLevel;
  urgencyLevel: UrgencyLevel;
  archivalStage: ArchivalStage;
  retentionPolicy: RetentionPolicy;
  file?: UploadedFileItem; // เก็บไว้เพื่อความเข้ากันได้แบบไฟล์เดี่ยว
  files?: UploadedFileItem[]; // รองรับหลายไฟล์/หลายหน้าต่อ 1 เอกสาร (เหมือนโค้ดเดิม)
}

export interface UpdateDocumentInput {
  id: string;
  registerType: RegisterType;
  fiscalYearBE: number;
  docNumber: string;
  docDate: string;
  subject: string;
  department: string;
  actionNote: string;
  securityLevel: SecurityLevel;
  urgencyLevel: UrgencyLevel;
  archivalStage: ArchivalStage;
  retentionPolicy: RetentionPolicy;
  fileMode: 'append' | 'replace';
  keepPageUrls: string[];
  keepDriveFileIds: string[];
  removedDriveFileIds: string[];
  newFiles: UploadedFileItem[];
}

export interface GasConfig {
  webAppUrl: string;
  secretToken: string;
  rootFolderId: string;
  rootFolderName: string;
  spreadsheetId: string;
  sheetName: string;
  departmentCode: string;
  organizationName: string;
  fiscalYearBE: number;
  folderGrouping: FolderGroupingMode;
  namingPattern: NamingPatternMode;
  sharingPermission: 'private' | 'domain_view' | 'anyone_link_view';
  autoCreateFolders: boolean;
  useScriptLock: boolean;
  departments: string[];
  accessMode: 'ANYONE_ANONYMOUS' | 'DOMAIN' | 'MYSELF';
}

export interface GasApiResponse<T = unknown> {
  ok: boolean;
  action?: string;
  message?: string;
  data?: T;
  error?: string;
  timestamp?: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number;
  message: string;
  serverInfo?: {
    organization?: string;
    spreadsheetName?: string;
    rootFolderName?: string;
    documentCount?: number;
    scriptVersion?: string;
  };
}

export type ActiveTab =
  | 'register'
  | 'create'
  | 'blueprint'
  | 'standards'
  | 'script'
  | 'settings';
