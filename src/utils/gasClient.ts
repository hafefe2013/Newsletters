import {
  ConnectionTestResult,
  CreateDocumentInput,
  GasApiResponse,
  GasConfig,
  RegisterType,
  SarabanDocument,
} from '../types/document';

const STORAGE_DOCS_KEY = 'saraban_signed_docs_v2';
const STORAGE_CONFIG_KEY = 'saraban_gas_config_v3';
const ALLOWED_REGISTER_TYPES: RegisterType[] = ['command', 'announcement', 'memo', 'general'];
const MULTI_VALUE_DELIMITER = '||';
const PLACEHOLDER_URL = 'placehold.co';

export function loadSavedConfig(fallback: GasConfig): GasConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GasConfig>;
    return {
      ...fallback,
      ...parsed,
      departments:
        Array.isArray(parsed.departments) && parsed.departments.length > 0
          ? parsed.departments
          : fallback.departments,
    };
  } catch {
    return fallback;
  }
}

export function saveConfig(config: GasConfig): void {
  try {
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadSavedDocuments(fallback: SarabanDocument[]): SarabanDocument[] {
  try {
    const raw = localStorage.getItem(STORAGE_DOCS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    return parsed.filter(
      (item): item is SarabanDocument =>
        item &&
        typeof item === 'object' &&
        ALLOWED_REGISTER_TYPES.includes(item.registerType)
    );
  } catch {
    return fallback;
  }
}

export function saveDocuments(docs: SarabanDocument[]): void {
  try {
    localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docs));
  } catch {
    // Ignore storage quota issues
  }
}

export function isValidGasUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec(\?.*)?$/i.test(trimmed);
}

function parseMultiValue(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((v) => String(v || '').trim()).filter((v) => v.length > 0 && !v.includes(PLACEHOLDER_URL));
  }
  return String(value)
    .split(MULTI_VALUE_DELIMITER)
    .map((v) => v.trim())
    .filter((v) => v.length > 0 && !v.includes(PLACEHOLDER_URL));
}

function inferTypeFromText(text: string): RegisterType {
  if (text.includes('คำสั่ง')) return 'command';
  if (text.includes('ประกาศ') || text.includes('ระเบียบ')) return 'announcement';
  if (text.includes('บันทึก')) return 'memo';
  return 'general';
}

/**
 * แปลงข้อมูลทั้งจากรูปแบบใหม่ (SarabanDocument) และรูปแบบเดิมของชีต Newsletters
 * (ID, Name, Title, Date, ImageUrl/ImageUrls, DriveFileId/DriveFileIds) ให้เป็นรูปแบบเดียวกัน
 */
function normalizeRemoteDocument(raw: Record<string, unknown>, fallbackYearBE: number): SarabanDocument {
  // รูปแบบใหม่จาก Code.gs ที่อัปเดตแล้ว
  if (typeof raw.subject === 'string' && raw.id !== undefined) {
    const rType = String(raw.registerType || '');
    const registerType: RegisterType = ALLOWED_REGISTER_TYPES.includes(rType as RegisterType)
      ? (rType as RegisterType)
      : inferTypeFromText(`${raw.docNumber || ''} ${raw.subject}`);
    const pageUrls = parseMultiValue(raw.pageUrls ?? raw.driveFileUrl);
    const driveFileIds = parseMultiValue(raw.driveFileIds ?? raw.driveFileId);
    return {
      ...(raw as unknown as SarabanDocument),
      id: String(raw.id),
      registerType,
      pageUrls: pageUrls.length > 0 ? pageUrls : undefined,
      driveFileIds: driveFileIds.length > 0 ? driveFileIds : undefined,
      pageCount: Number(raw.pageCount) || pageUrls.length,
      storageSource: 'apps_script',
    };
  }

  // รูปแบบเดิมจาก getNewsletters ของ Code.gs เดิม
  const id = String(raw.ID ?? raw.id ?? Date.now());
  const name = String(raw.Name ?? '');
  const title = String(raw.Title ?? name);
  const dateStr = String(raw.Date ?? '').slice(0, 10);
  const yearMatch = dateStr.match(/^(\d{4})-/);
  const fiscalYearBE = yearMatch ? Number(yearMatch[1]) + 543 : fallbackYearBE;
  const pageUrls = parseMultiValue(raw.ImageUrls ?? raw.ImageUrl);
  const driveFileIds = parseMultiValue(raw.DriveFileIds ?? raw.DriveFileId);
  const firstUrl = pageUrls[0] || '';
  const isPdf = firstUrl.includes('drive.google.com/file');

  return {
    id,
    registerType: inferTypeFromText(`${name} ${title}`),
    fiscalYearBE,
    registerNo: `${id}/${fiscalYearBE}`,
    docNumber: name || id,
    docDate: dateStr,
    archivedAt: dateStr,
    signerName: '',
    signerPosition: '',
    subject: title || name,
    department: 'ทั่วไป',
    handlerName: '',
    actionNote: '',
    securityLevel: 'ปกติ',
    urgencyLevel: 'ปกติ',
    archivalStage: 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ',
    retentionPolicy: '10 ปี',
    retentionUntilBE: fiscalYearBE + 10,
    fileName: name || `document-${id}`,
    mimeType: isPdf ? 'application/pdf' : 'image/jpeg',
    driveFolderPath: 'Newsletters (Google Drive)',
    driveFileId: driveFileIds[0] || '',
    driveFileUrl: firstUrl,
    driveFileIds,
    pageUrls,
    pageCount: Number(raw.PageCount) || pageUrls.length,
    storageSource: 'apps_script',
    status: 'archived',
    updatedAt: dateStr,
  };
}

async function callGasPost<T>(
  config: GasConfig,
  action: string,
  data?: unknown,
  timeoutMs = 25000
): Promise<GasApiResponse<T>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(config.webAppUrl.trim(), {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action,
        token: config.secretToken.trim(),
        data,
      }),
      signal: controller.signal,
      redirect: 'follow',
    });

    if (!response.ok) {
      throw new Error(`เซิร์ฟเวอร์ตอบกลับสถานะ HTTP ${response.status}`);
    }

    const text = await response.text();
    let parsed: GasApiResponse<T>;
    try {
      parsed = JSON.parse(text) as GasApiResponse<T>;
    } catch {
      throw new Error(
        'การตอบกลับไม่ใช่ JSON — กรุณาอัปเดต Code.gs เวอร์ชันล่าสุดและ Deploy เป็น Web App (/exec)'
      );
    }

    return parsed;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('หมดเวลาการเชื่อมต่อกับ Google Apps Script (เกินกำหนด)');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function testGasConnection(config: GasConfig): Promise<ConnectionTestResult> {
  if (!isValidGasUrl(config.webAppUrl)) {
    return {
      ok: false,
      latencyMs: 0,
      message:
        'รูปแบบ URL ไม่ถูกต้อง ต้องขึ้นต้นด้วย https://script.google.com/macros/s/ และลงท้ายด้วย /exec',
    };
  }

  const startedAt = performance.now();
  try {
    const result = await callGasPost<ConnectionTestResult['serverInfo']>(
      config,
      'ping',
      undefined,
      15000
    );
    const latencyMs = Math.round(performance.now() - startedAt);

    if (result.ok) {
      return {
        ok: true,
        latencyMs,
        message: result.message || 'เชื่อมต่อ Google Apps Script สำเร็จ',
        serverInfo: result.data,
      };
    }

    // Fallback check: หากผู้ใช้ยังใช้ Code.gs เดิมที่ยังไม่ได้อัปเดต ลองเรียก action=getNewsletters
    const sep = config.webAppUrl.includes('?') ? '&' : '?';
    const legacyRes = await fetch(`${config.webAppUrl.trim()}${sep}action=getNewsletters`);
    const legacyJson = await legacyRes.json();
    if (Array.isArray(legacyJson)) {
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - startedAt),
        message:
          'เชื่อมต่อโค้ด Apps Script เดิมสำเร็จ (อ่านข้อมูลได้แล้ว แนะนำให้อัปเดต Code.gs ใหม่เพื่อรองรับการบันทึกและลบจากเว็บแอปนี้)',
        serverInfo: {
          documentCount: legacyJson.length,
          scriptVersion: 'legacy-getNewsletters',
        },
      };
    }

    return {
      ok: false,
      latencyMs,
      message: result.error || 'เชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบ SECRET_TOKEN และสิทธิ์การเข้าถึง',
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startedAt);
    return {
      ok: false,
      latencyMs,
      message:
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างเชื่อมต่อไปยัง Google Apps Script',
    };
  }
}

export async function fetchDocumentsFromGas(config: GasConfig): Promise<SarabanDocument[]> {
  // ลองเรียก POST action=list ก่อน (สำหรับ Code.gs ใหม่)
  try {
    const result = await callGasPost<Record<string, unknown>[]>(config, 'list');
    if (result.ok && Array.isArray(result.data)) {
      return result.data.map((item) => normalizeRemoteDocument(item, config.fiscalYearBE));
    }
  } catch {
    // ลอง fallback ไปใช้ GET getNewsletters ของโค้ดเดิม
  }

  const sep = config.webAppUrl.includes('?') ? '&' : '?';
  const legacyRes = await fetch(`${config.webAppUrl.trim()}${sep}action=getNewsletters`);
  if (!legacyRes.ok) {
    throw new Error('ไม่สามารถดึงรายการเอกสารจาก Google Sheets ได้');
  }
  const legacyJson = await legacyRes.json();
  if (!Array.isArray(legacyJson)) {
    throw new Error(legacyJson?.message || 'รูปแบบข้อมูลจาก Apps Script ไม่ถูกต้อง');
  }
  return legacyJson.map((item) =>
    normalizeRemoteDocument(item as Record<string, unknown>, config.fiscalYearBE)
  );
}

export async function createDocumentInGas(
  config: GasConfig,
  input: CreateDocumentInput
): Promise<SarabanDocument> {
  const result = await callGasPost<Record<string, unknown>>(config, 'create', input, 60000);
  if (!result.ok || !result.data) {
    throw new Error(result.error || 'ไม่สามารถบันทึกข้อมูลและอัปโหลดไฟล์ลง Google Drive ได้');
  }
  return normalizeRemoteDocument(result.data, config.fiscalYearBE);
}

export async function deleteDocumentInGas(config: GasConfig, id: string): Promise<void> {
  const result = await callGasPost(config, 'delete', { id });
  if (!result.ok) {
    throw new Error(result.error || 'ไม่สามารถย้ายไฟล์ลงถังขยะได้');
  }
}

export async function syncFoldersInGas(
  config: GasConfig,
  fiscalYearBE: number
): Promise<{ message: string; foldersChecked?: number }> {
  const result = await callGasPost<{ foldersChecked?: number }>(config, 'syncFolders', {
    fiscalYearBE,
  });
  if (!result.ok) {
    throw new Error(result.error || 'ไม่สามารถสร้างโครงสร้างโฟลเดอร์ได้');
  }
  return {
    message: result.message || 'ซิงก์โครงสร้างโฟลเดอร์สำเร็จ',
    foldersChecked: result.data?.foldersChecked,
  };
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatThaiDate(isoDate?: string): string {
  if (!isoDate) return '-';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  const yearBE = Number(match[1]) + 543;
  const monthNames = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  const monthIdx = Math.max(0, Math.min(11, Number(match[2]) - 1));
  const day = Number(match[3]);
  return `${day} ${monthNames[monthIdx]} ${yearBE}`;
}

export function exportDocumentsToCsv(docs: SarabanDocument[]): void {
  const columns = [
    'รหัสระบบ',
    'ประเภทเอกสาร',
    'ปี พ.ศ.',
    'เลขจัดเก็บ',
    'เลขที่เอกสาร',
    'วันที่ลงนาม',
    'เรื่อง',
    'ชั้นความลับ',
    'ชั้นความเร็ว',
    'ระยะการจัดเก็บ',
    'อายุการเก็บ',
    'เก็บถึง พ.ศ.',
    'จำนวนหน้า',
    'ชื่อไฟล์มาตรฐาน',
    'พาธโฟลเดอร์ Drive',
    'ลิงก์ไฟล์ Drive',
    'สถานะ',
  ];

  const escapeCsv = (val: string | number | boolean | null | undefined) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = docs.map((d) => [
    d.id,
    d.registerType,
    d.fiscalYearBE,
    d.registerNo,
    d.docNumber,
    d.docDate,
    d.subject,
    d.securityLevel,
    d.urgencyLevel,
    d.archivalStage,
    d.retentionPolicy,
    d.retentionUntilBE ?? 'ห้ามทำลาย',
    d.pageCount ?? d.pageUrls?.length ?? (d.driveFileUrl ? 1 : 0),
    d.fileName,
    d.driveFolderPath,
    (d.pageUrls && d.pageUrls.length > 0 ? d.pageUrls.join(MULTI_VALUE_DELIMITER) : d.driveFileUrl) ?? '',
    d.status,
  ]);

  const csvContent =
    '\uFEFF' + [columns, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `signed-documents-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
