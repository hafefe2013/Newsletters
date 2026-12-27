import {
  ConnectionTestResult,
  CreateDocumentInput,
  GasApiResponse,
  GasConfig,
  RegisterType,
  SarabanDocument,
  UpdateDocumentInput,
} from '../types/document';

const STORAGE_DOCS_KEY = 'saraban_signed_docs_v2';
const STORAGE_CONFIG_KEY = 'saraban_gas_config_v3';
const LEGACY_SESSION_AUTH_TOKEN_KEY = 'saraban_officer_token_v1';
const ALLOWED_REGISTER_TYPES: RegisterType[] = ['command', 'announcement', 'memo', 'general'];
const MULTI_VALUE_DELIMITER = '||';
const PLACEHOLDER_URL = 'placehold.co';

// เก็บรหัสผ่านเจ้าหน้าที่เฉพาะในหน่วยความจำของหน้าเว็บ (ไม่เขียนลง localStorage/sessionStorage)
let inMemoryOfficerToken = '';

// ลบคีย์เก่าจาก sessionStorage หากมีหลงเหลืออยู่จากการเปิดเวอร์ชันก่อน
try {
  sessionStorage.removeItem(LEGACY_SESSION_AUTH_TOKEN_KEY);
} catch {
  // Ignore storage issues
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function readSharedApiUrlFromLocation(): string {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const fromSearch = searchParams.get('api')?.trim() || '';
    if (fromSearch && isValidGasUrl(fromSearch)) return fromSearch;
    if (window.location.hash.includes('api=')) {
      const hashQuery = window.location.hash.replace(/^#\/?/, '').split('?').pop() || '';
      const fromHash = new URLSearchParams(hashQuery).get('api')?.trim() || '';
      if (fromHash && isValidGasUrl(fromHash)) return fromHash;
    }
  } catch {
    // Ignore URL parsing errors
  }
  return '';
}

export function buildViewerShareUrl(webAppUrl: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  if (!webAppUrl.trim()) return base;
  return `${base}?api=${encodeURIComponent(webAppUrl.trim())}`;
}

export function loadOfficerSessionToken(): string {
  return inMemoryOfficerToken;
}

export function saveOfficerSessionToken(token: string): void {
  inMemoryOfficerToken = token.trim();
  try {
    sessionStorage.removeItem(LEGACY_SESSION_AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage issues
  }
}

export function loadSavedConfig(fallback: GasConfig): GasConfig {
  const envUrl =
    typeof import.meta.env?.VITE_GAS_WEBAPP_URL === 'string'
      ? import.meta.env.VITE_GAS_WEBAPP_URL.trim()
      : '';
  const sharedUrl = readSharedApiUrlFromLocation();
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) {
      return {
        ...fallback,
        webAppUrl: sharedUrl || (isValidGasUrl(envUrl) ? envUrl : fallback.webAppUrl),
        secretToken: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<GasConfig>;
    return {
      ...fallback,
      ...parsed,
      // ลำดับความสำคัญ: ?api=... > VITE_GAS_WEBAPP_URL (จาก GitHub Pages) > ค่าที่เคยบันทึกในเครื่อง
      // ป้องกันกรณีเบราว์เซอร์เดิมยังจำ URL เก่าที่ถูก Archive ไปแล้ว
      webAppUrl:
        sharedUrl ||
        (isValidGasUrl(envUrl) ? envUrl : parsed.webAppUrl || fallback.webAppUrl),
      // ไม่เก็บรหัสผ่านไว้ถาวรใน localStorage เพื่อความปลอดภัยบนเครื่องที่แชร์
      secretToken: '',
      departments:
        Array.isArray(parsed.departments) && parsed.departments.length > 0
          ? parsed.departments
          : fallback.departments,
    };
  } catch {
    return {
      ...fallback,
      webAppUrl: sharedUrl || (isValidGasUrl(envUrl) ? envUrl : fallback.webAppUrl),
      secretToken: '',
    };
  }
}

export function saveConfig(config: GasConfig): void {
  try {
    // ไม่บันทึก secretToken ลง localStorage
    const safeConfig: GasConfig = { ...config, secretToken: '' };
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(safeConfig));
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
  return /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec(\?.*)?$/i.test(trimmed);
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
        ...(data && typeof data === 'object' && action === 'list' ? (data as Record<string, unknown>) : { data }),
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
    if (err instanceof TypeError) {
      throw new Error(
        'ไม่สามารถเชื่อมต่อ Web App URL ได้ (ตรวจสอบว่าลิงก์ปัจจุบันยังไม่ถูก Archive, ตั้งสิทธิ์ผู้เข้าถึงเป็น "ทุกคน/Anyone" และ Build เว็บใหม่หลังเปลี่ยน VITE_GAS_WEBAPP_URL)'
      );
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
    const result = await callGasPost<Record<string, unknown>[]>(
      config,
      'list',
      config.secretToken.trim() ? { includeTrashed: true } : undefined
    );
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

export async function verifyOfficerAuth(
  config: GasConfig,
  token: string
): Promise<{ ok: boolean; authConfigured?: boolean; message: string }> {
  if (!isValidGasUrl(config.webAppUrl)) {
    return { ok: false, message: 'ยังไม่ได้ตั้งค่า Web App URL ที่ถูกต้อง' };
  }
  const testConfig: GasConfig = { ...config, secretToken: token.trim() };
  try {
    const result = await callGasPost<{ authConfigured?: boolean }>(
      testConfig,
      'verifyAuth',
      undefined,
      15000
    );
    if (result.ok) {
      return {
        ok: true,
        authConfigured: result.data?.authConfigured,
        message: result.message || 'เข้าสู่ระบบเจ้าหน้าที่สำเร็จ',
      };
    }

    // รองรับกรณีผู้ใช้ยังใช้ Code.gs เวอร์ชัน 2.1 เดิมที่ยังไม่มี action: verifyAuth
    // (ใน v2.1 คำสั่ง ping จะตรวจสอบ SECRET_TOKEN ฝั่งเซิร์ฟเวอร์ให้)
    if (String(result.error || '').includes('verifyAuth')) {
      const pingCheck = await callGasPost<{ authConfigured?: boolean }>(
        testConfig,
        'ping',
        undefined,
        15000
      );
      if (pingCheck.ok) {
        return {
          ok: true,
          authConfigured: pingCheck.data?.authConfigured,
          message:
            'เข้าสู่ระบบเจ้าหน้าที่สำเร็จ (แนะนำให้อัปเดต Code.gs เวอร์ชันล่าสุดจากเมนู "โค้ด Apps Script")',
        };
      }
      return {
        ok: false,
        message: pingCheck.error || 'รหัสผ่านเจ้าหน้าที่ไม่ถูกต้อง',
      };
    }

    return {
      ok: false,
      message: result.error || 'รหัสผ่านเจ้าหน้าที่ไม่ถูกต้อง',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'ไม่สามารถตรวจสอบสิทธิ์กับ Google Apps Script ได้',
    };
  }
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

export async function updateDocumentInGas(
  config: GasConfig,
  input: UpdateDocumentInput,
  existingDoc?: SarabanDocument
): Promise<{ doc: SarabanDocument; scriptOutdated?: boolean }> {
  const hasFileChanges =
    input.newFiles.length > 0 ||
    input.fileMode === 'replace' ||
    input.removedDriveFileIds.length > 0;

  const result = await callGasPost<Record<string, unknown>>(config, 'update', input, 60000);
  if (!result.ok || !result.data) {
    throw new Error(result.error || 'ไม่สามารถแก้ไขข้อมูลและอัปเดตไฟล์ใน Google Drive ได้');
  }

  const raw = result.data;
  const hasFullDoc =
    typeof raw.subject === 'string' ||
    typeof raw.Title === 'string' ||
    raw.pageUrls !== undefined ||
    raw.ImageUrl !== undefined;

  if (!hasFullDoc) {
    // Code.gs เดิมที่ยังไม่ได้อัปเดตคืนมาแค่ { id } — ห้ามทับข้อมูลเดิมด้วยค่าว่าง!
    if (hasFileChanges) {
      throw new Error(
        'สคริปต์ Code.gs บน Google Apps Script ยังเป็นเวอร์ชันเดิม จึงยังไม่รองรับการเพิ่ม/เปลี่ยน/ลบไฟล์ กรุณาคัดลอก Code.gs ล่าสุดจากเมนู "โค้ด Apps Script" ไปวางทับและ Deploy เวอร์ชันใหม่ก่อนครับ'
      );
    }
    const base = existingDoc;
    if (!base) {
      throw new Error('กรุณากด "ดึงข้อมูลล่าสุด" เพื่อรีเฟรชรายการจาก Google Sheets');
    }
    return {
      scriptOutdated: true,
      doc: {
        ...base,
        registerType: input.registerType,
        fiscalYearBE: input.fiscalYearBE,
        docNumber: input.docNumber,
        docDate: input.docDate || base.docDate,
        subject: input.subject,
        actionNote: input.actionNote,
        securityLevel: input.securityLevel,
        urgencyLevel: input.urgencyLevel,
        archivalStage: input.archivalStage,
        retentionPolicy: input.retentionPolicy,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  return {
    doc: normalizeRemoteDocument(raw, config.fiscalYearBE),
  };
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
    let str = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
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
