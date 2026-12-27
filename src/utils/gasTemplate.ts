import { GasConfig, RegisterType } from '../types/document';
import { REGISTER_TYPE_META } from '../data/standards';

export function buildDriveFolderPath(
  config: GasConfig,
  fiscalYearBE: number,
  registerType: RegisterType,
  department: string
): string {
  const root = (config.rootFolderName || 'SIGNED_DOC_ARCHIVE').trim();
  if (!config.autoCreateFolders && config.rootFolderId.trim()) {
    return `${root} (Drive Folder ID: ${config.rootFolderId.trim()})`;
  }
  const year = String(fiscalYearBE || config.fiscalYearBE);
  const typeFolder = REGISTER_TYPE_META[registerType].folderName;
  const dept = (department || 'ทั่วไป').trim();

  if (config.folderGrouping === 'year_dept_type') {
    return `${root}/${year}/${dept}/${typeFolder}`;
  }
  if (config.folderGrouping === 'year_type') {
    return `${root}/${year}/${typeFolder}`;
  }
  return `${root}/${year}/${typeFolder}/${dept}`;
}

export function sanitizeFilePart(input: string, maxLen = 40): string {
  const cleaned = input
    .replace(/[\\/:*?"<>|#%{}^~[\]`]/g, '_')
    .replace(/\s+/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, maxLen) || 'document';
}

export function buildStandardFileName(
  config: GasConfig,
  params: {
    fiscalYearBE: number;
    registerType: RegisterType;
    registerNo: string;
    docNumber: string;
    docDate: string;
    department: string;
    subject: string;
    originalFileName?: string;
  }
): string {
  const extMatch = (params.originalFileName || 'file.pdf').match(/\.([a-zA-Z0-9]{1,8})$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'pdf';
  const typeCode = REGISTER_TYPE_META[params.registerType].prefixCode;
  const regNumeric = sanitizeFilePart(params.registerNo.replace(/\/\d{4}$/, ''), 12);
  const docNoPart = sanitizeFilePart(params.docNumber, 20);
  const subjectPart = sanitizeFilePart(params.subject, 36);
  const deptPart = sanitizeFilePart(params.department, 20);
  const compactDate = (params.docDate || '').replace(/-/g, '') || String(params.fiscalYearBE);

  if (config.namingPattern === 'date_type_reg_subject') {
    return `${compactDate}-${typeCode}-${regNumeric}-${subjectPart}.${ext}`;
  }
  if (config.namingPattern === 'reg_dept_subject') {
    return `${params.fiscalYearBE}-${regNumeric}-${deptPart}-${subjectPart}.${ext}`;
  }
  return `${params.fiscalYearBE}-${typeCode}-${regNumeric}-${docNoPart}-${subjectPart}.${ext}`;
}

export function generateCodeGs(config: GasConfig): string {
  const rootFolderIdLiteral = JSON.stringify(
    config.rootFolderId.trim() || '1mdv9hUbZ_40H-fUi_TtUDfMaeoXQGgHT'
  );
  const rootFolderNameLiteral = JSON.stringify(
    config.rootFolderName.trim() || 'SIGNED_DOC_ARCHIVE'
  );
  const spreadsheetIdLiteral = JSON.stringify(
    config.spreadsheetId.trim() || '15q9FifA_JZ6LyN5iYfcG5kj1vWg24nZiJT2K29qu0A4'
  );
  const sheetNameLiteral = JSON.stringify(config.sheetName.trim() || 'Newsletters');
  const secretTokenLiteral = JSON.stringify(config.secretToken.trim());
  const orgNameLiteral = JSON.stringify(config.organizationName.trim() || 'กรมทหารราบที่ 151');
  const deptCodeLiteral = JSON.stringify(config.departmentCode.trim() || 'กห 0490.2');
  const groupingLiteral = JSON.stringify(config.folderGrouping);
  const namingLiteral = JSON.stringify(config.namingPattern);
  const sharingLiteral = JSON.stringify(config.sharingPermission);
  const deptsLiteral = JSON.stringify(config.departments, null, 2);

  return `/**
 * ระบบจัดเก็บเอกสารลงนามภายในหน่วยงาน (Unified Code.gs)
 * หน่วยงาน: ${config.organizationName || 'กรมทหารราบที่ 151'}
 *
 * รองรับการทำงานร่วมกัน 2 รูปแบบโดยใช้ Google Sheet & Drive ชุดเดียวกัน:
 * 1. โค้ดใหม่ (React Web App): REST JSON ผ่าน Content-Type: text/plain;charset=utf-8
 *    action: ping | list | create | update | delete | syncFolders
 * 2. โค้ดเดิม (Index.html / Newsletters): Query/FormData
 *    GET:  getNewsletters | getLatestNewsletters | getImage
 *    POST: addNewsletter | editNewsletter | deleteNewsletter
 *
 * คุณสมบัติสำคัญ:
 * - รองรับชีต Newsletters โครงสร้างเดิม 6 คอลัมน์ (ID, Name, Title, Date, ImageUrl, DriveFileId)
 * - รองรับหลายไฟล์/หลายหน้าต่อ 1 เอกสาร คั่นด้วย "||" (MULTI_VALUE_DELIMITER)
 * - ป้องกันเลข ID / เลขจัดเก็บชนกันด้วย LockService
 * - รองรับทั้ง PDF, JPG, JPEG, PNG
 */

const CONFIG = {
  ORGANIZATION_NAME: ${orgNameLiteral},
  DEPARTMENT_CODE: ${deptCodeLiteral},
  SHEET_ID: ${spreadsheetIdLiteral},
  FOLDER_ID: ${rootFolderIdLiteral},
  ROOT_FOLDER_NAME: ${rootFolderNameLiteral},
  SHEET_NAME: ${sheetNameLiteral},
  SECRET_TOKEN: ${secretTokenLiteral},          // บังคับต้องตั้งรหัสผ่านเจ้าหน้าที่ (หากเว้นว่างจะบล็อกคำสั่งเพิ่ม/แก้ไข/ลบทั้งหมด)
  FOLDER_GROUPING: ${groupingLiteral},          // year_type_dept | year_dept_type | year_type
  NAMING_PATTERN: ${namingLiteral},             // year_reg_docno_subject | date_type_reg_subject | reg_dept_subject
  SHARING_PERMISSION: ${sharingLiteral},        // private | domain_view | anyone_link_view
  USE_SCRIPT_LOCK: ${config.useScriptLock ? 'true' : 'false'},
  AUTO_CREATE_FOLDERS: ${config.autoCreateFolders ? 'true' : 'false'}, // false = เก็บไฟล์ไว้ที่ FOLDER_ID เดิมโดยตรง
  DEFAULT_FISCAL_YEAR_BE: ${config.fiscalYearBE || 2569},
  DEFAULT_DEPARTMENTS: ${deptsLiteral},
  FRONTEND_URL: 'https://hafefe2013.github.io/Newsletters/',
  MAX_FILE_BYTES: 15 * 1024 * 1024,
  MAX_TOTAL_BYTES: 35 * 1024 * 1024
};

const MULTI_VALUE_DELIMITER = '||';
const PLACEHOLDER_IMAGE_URL = 'https://placehold.co/800x1100/1E3A5F/FFFFFF?text=No+File';
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
];

const REGISTER_FOLDERS = {
  command: { folder: '01_คำสั่ง', code: 'CMD', label: 'คำสั่งภายใน' },
  announcement: { folder: '02_ประกาศและระเบียบ', code: 'ANN', label: 'ประกาศและระเบียบ' },
  memo: { folder: '03_บันทึกข้อความ', code: 'MEM', label: 'บันทึกข้อความ' },
  general: { folder: '04_เอกสารลงนามทั่วไป', code: 'SIG', label: 'เอกสารลงนามทั่วไป' }
};

// หัวคอลัมน์มาตรฐานแบบเดิม (6 คอลัมน์) + คอลัมน์ขยายทางเลือก (G-L)
const LEGACY_HEADERS = ['ID', 'Name', 'Title', 'Date', 'ImageUrl', 'DriveFileId'];
const EXTENDED_HEADERS = [
  'RegisterType',
  'SecurityLevel',
  'UrgencyLevel',
  'ArchivalStage',
  'RetentionPolicy',
  'ActionNote',
  'FolderPath',
  'Status'
];

// ============================================================
// Entry Points: doGet & doPost (รองรับทั้งระบบใหม่และระบบเดิม)
// ============================================================

// ปิดการเปิดหน้าเว็บเดิม (Index.html) และ GET endpoints สาธารณะทั้งหมด
// ให้เปิดใช้งานได้ผ่านหน้าเว็บหลักที่ CONFIG.FRONTEND_URL เท่านั้น
function doGet() {
  return buildRedirectPage_();
}

function buildRedirectPage_() {
  const targetUrl = String(CONFIG.FRONTEND_URL || 'https://hafefe2013.github.io/Newsletters/');
  const safeUrl = targetUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeOrg = String(CONFIG.ORGANIZATION_NAME || 'สารบรรณดิจิทัล')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const jsUrl = JSON.stringify(targetUrl);

  const html =
    '<!doctype html><html lang="th"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="refresh" content="0;url=' + safeUrl + '">' +
    '<title>' + safeOrg + ' — ย้ายไปยังหน้าเว็บใหม่</title>' +
    '<style>' +
    'body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F4F2ED;color:#1A2029;font-family:sans-serif;padding:24px;}' +
    '.card{max-width:440px;width:100%;background:#FFFFFF;border:1px solid #E2DDD3;border-radius:4px;padding:32px;text-align:center;}' +
    'h1{margin:0 0 8px;font-size:18px;color:#182B42;}' +
    'p{margin:0 0 20px;font-size:14px;line-height:1.6;color:#525862;}' +
    'a.btn{display:inline-block;background:#182B42;color:#FBF9F4;text-decoration:none;padding:10px 20px;border-radius:4px;font-size:14px;font-weight:600;}' +
    'a.btn:hover{background:#101F31;}' +
    '.url{margin-top:16px;font-size:12px;color:#6B727C;word-break:break-all;}' +
    '</style></head><body>' +
    '<div class="card">' +
    '<h1>' + safeOrg + '</h1>' +
    '<p>ลิงก์นี้ถูกปิดการใช้งานสำหรับเปิดดูโดยตรงแล้ว<br>กำลังพาคุณไปยังระบบสารบรรณดิจิทัลหน้าเว็บใหม่...</p>' +
    '<a class="btn" href="' + safeUrl + '" target="_top" rel="noopener noreferrer">เปิดหน้าเว็บใหม่</a>' +
    '<div class="url">' + safeUrl + '</div>' +
    '</div>' +
    '<script>try{window.top.location.replace(' + jsUrl + ');}catch(e){window.location.replace(' + jsUrl + ');}</script>' +
    '</body></html>';

  return HtmlService.createHtmlOutput(html)
    .setTitle(CONFIG.ORGANIZATION_NAME + ' — ย้ายไปยังหน้าเว็บใหม่')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  const queryAction = (e && e.parameter && e.parameter.action) || '';
  const lock = CONFIG.USE_SCRIPT_LOCK ? LockService.getScriptLock() : null;
  let lockAcquired = false;

  try {
    // 1) รองรับคำสั่งแบบเดิมจาก Index.html (ส่งเป็น FormData / query param)
    if (queryAction === 'addNewsletter' || queryAction === 'editNewsletter' || queryAction === 'deleteNewsletter') {
      const legacyToken = (e && e.parameter && e.parameter.token) || '';
      if (!verifyToken_(legacyToken)) {
        return jsonResponse_({
          success: false,
          ok: false,
          message: 'Unauthorized: กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อนแก้ไข/เพิ่ม/ลบเอกสาร',
          error: 'Unauthorized: กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อนแก้ไข/เพิ่ม/ลบเอกสาร'
        });
      }
      if (lock) {
        lock.waitLock(15000);
        lockAcquired = true;
      }
      if (queryAction === 'addNewsletter') return addNewsletter(e);
      if (queryAction === 'editNewsletter') return editNewsletter(e);
      if (queryAction === 'deleteNewsletter') return deleteNewsletter(e);
    }

    // 2) รองรับคำสั่ง JSON REST จากเว็บแอปใหม่ (Content-Type: text/plain;charset=utf-8)
    let payload = {};
    try {
      const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
      payload = JSON.parse(raw);
    } catch (parseErr) {
      return jsonResponse_({ ok: false, error: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง' });
    }

    const action = payload.action || '';
    const providedToken = String(payload.token || '');

    // อ่านข้อมูลสาธารณะ (ไม่ต้องล็อกอิน เพื่อให้ผู้ชมที่ได้รับลิงก์ดูและพิมพ์เอกสารได้)
    if (action === 'ping') {
      return jsonResponse_(handlePing_());
    }
    if (action === 'list') {
      const canIncludeTrashed = verifyToken_(providedToken) && Boolean(payload.includeTrashed);
      return jsonResponse_(handleList_(payload, canIncludeTrashed));
    }

    // ตรวจสอบรหัสผ่านเจ้าหน้าที่ (Server-side Auth — บังคับต้องตั้ง SECRET_TOKEN ใน Code.gs)
    if (action === 'verifyAuth') {
      const authConfigured = Boolean(CONFIG.SECRET_TOKEN);
      if (!authConfigured) {
        return jsonResponse_({
          ok: false,
          action: 'verifyAuth',
          error: 'ยังไม่ได้ตั้งค่า SECRET_TOKEN ในไฟล์ Code.gs กรุณาตั้งรหัสผ่านก่อนใช้งานสิทธิ์เจ้าหน้าที่',
          data: { authConfigured: false }
        });
      }
      if (!verifyToken_(providedToken)) {
        return jsonResponse_({
          ok: false,
          action: 'verifyAuth',
          error: 'รหัสผ่านเจ้าหน้าที่ไม่ถูกต้อง'
        });
      }
      return jsonResponse_({
        ok: true,
        action: 'verifyAuth',
        message: 'ยืนยันสิทธิ์เจ้าหน้าที่สำเร็จ',
        data: { authConfigured: true }
      });
    }

    // คำสั่งเปลี่ยนแปลงข้อมูลทั้งหมด (create / update / delete / syncFolders) ต้องผ่านการยืนยันตัวตนเท่านั้น
    if (!verifyToken_(providedToken)) {
      return jsonResponse_({
        ok: false,
        error: 'Unauthorized: กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อนแก้ไข/เพิ่ม/ลบเอกสาร'
      });
    }

    if (lock && ['create', 'update', 'delete', 'syncFolders'].indexOf(action) !== -1) {
      lock.waitLock(15000);
      lockAcquired = true;
    }

    switch (action) {
      case 'create':
        return jsonResponse_(handleCreate_(payload.data || {}));
      case 'update':
        return jsonResponse_(handleUpdate_(payload.data || {}));
      case 'delete':
        return jsonResponse_(handleDelete_(payload.data || {}));
      case 'syncFolders':
        return jsonResponse_(handleSyncFolders_(payload.data || {}));
      default:
        return jsonResponse_({ ok: false, error: 'ไม่รู้จัก action: ' + action });
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: String(err && err.message ? err.message : err)
    });
  } finally {
    if (lock && lockAcquired) {
      lock.releaseLock();
    }
  }
}

/**
 * ฟังก์ชันเตรียมชีต (เพิ่มคอลัมน์เสริม G-N ต่อท้ายแบบไม่กระทบคอลัมน์ A-F เดิม)
 * รัน 1 ครั้งใน Apps Script Editor ได้เลยหากต้องการเก็บข้อมูลประเภท/ชั้นความลับ/อายุการเก็บลงชีตด้วย
 */
function setupDatabase() {
  const sheet = getMainSheet_();
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const existingHeaders = sheet.getLastRow() > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];

  if (sheet.getLastRow() === 0) {
    const allHeaders = LEGACY_HEADERS.concat(EXTENDED_HEADERS);
    sheet.appendRow(allHeaders);
    sheet.getRange(1, 1, 1, allHeaders.length)
      .setFontWeight('bold')
      .setBackground('#1E3A5F')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  } else {
    // เพิ่มเฉพาะคอลัมน์เสริมที่ยังไม่มี ต่อท้ายคอลัมน์เดิม
    EXTENDED_HEADERS.forEach(function (h) {
      if (existingHeaders.indexOf(h) === -1) {
        const nextCol = sheet.getLastColumn() + 1;
        sheet.getRange(1, nextCol).setValue(h).setFontWeight('bold');
        existingHeaders.push(h);
      }
    });
  }

  const rootFolder = getRootFolder_();
  if (CONFIG.AUTO_CREATE_FOLDERS) {
    ensureYearFolders_(rootFolder, CONFIG.DEFAULT_FISCAL_YEAR_BE);
  }

  return {
    ok: true,
    spreadsheetName: sheet.getParent().getName(),
    sheetName: sheet.getName(),
    rootFolderId: rootFolder.getId(),
    rootFolderName: rootFolder.getName()
  };
}

// ============================================================
// New Web App REST Handlers
// ============================================================

function handlePing_() {
  const sheet = getMainSheet_();
  const rootFolder = getRootFolder_();
  const rowCount = Math.max(0, sheet.getLastRow() - 1);

  return {
    ok: true,
    action: 'ping',
    message: 'เชื่อมต่อ Google Apps Script และ Google Drive สำเร็จ (รองรับชีต ' + sheet.getName() + ')',
    data: {
      organization: CONFIG.ORGANIZATION_NAME,
      departmentCode: CONFIG.DEPARTMENT_CODE,
      spreadsheetName: sheet.getParent().getName(),
      sheetName: sheet.getName(),
      rootFolderId: rootFolder.getId(),
      rootFolderName: rootFolder.getName(),
      documentCount: rowCount,
      authConfigured: Boolean(CONFIG.SECRET_TOKEN),
      scriptVersion: '2.2.0-auth'
    },
    timestamp: new Date().toISOString()
  };
}

function handleList_(filters, includeTrashed) {
  const docs = readAllDocumentsNormalized_();
  const filtered = docs.filter(function (item) {
    if (!includeTrashed && item.status === 'trashed') {
      return false;
    }
    if (filters && filters.registerType && filters.registerType !== 'all' && item.registerType !== filters.registerType) {
      return false;
    }
    return true;
  });
  return {
    ok: true,
    action: 'list',
    data: filtered,
    timestamp: new Date().toISOString()
  };
}

function handleCreate_(input) {
  const sheet = getMainSheet_();
  const headerMap = getHeaderMap_(sheet);
  const rootFolder = getRootFolder_();

  const registerType = REGISTER_FOLDERS[input.registerType] ? input.registerType : 'command';
  const fiscalYearBE = Number(input.fiscalYearBE) || CONFIG.DEFAULT_FISCAL_YEAR_BE;
  const docNumber = String(input.docNumber || '').trim();
  const subject = String(input.subject || '').trim();
  const department = String(input.department || CONFIG.DEFAULT_DEPARTMENTS[0] || 'ทั่วไป').trim();

  if (!subject) {
    throw new Error('กรุณาระบุชื่อเรื่องเอกสาร');
  }

  const nextId = getNextNumericId_(sheet);
  const docDate = input.docDate || Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  const displayName = buildLegacyDocName_(docNumber, docDate, nextId);
  const pathInfo = resolveTargetFolder_(rootFolder, fiscalYearBE, registerType, department);

  // รองรับทั้ง input.files[] (หลายไฟล์/หลายหน้า) และ input.file (ไฟล์เดี่ยว)
  const incomingFiles = [];
  if (Array.isArray(input.files) && input.files.length > 0) {
    input.files.forEach(function (f) {
      if (f && f.base64Data) incomingFiles.push(f);
    });
  } else if (input.file && input.file.base64Data) {
    incomingFiles.push(input.file);
  }

  const uploadedUrls = [];
  const uploadedIds = [];
  let totalBytes = 0;
  let primaryMime = 'application/pdf';
  let primaryFileName = buildStandardFileName_({
    fiscalYearBE: fiscalYearBE,
    registerType: registerType,
    seqNo: padNumber_(nextId, 3),
    docNumber: docNumber || displayName,
    docDate: docDate,
    department: department,
    subject: subject,
    originalName: 'document.pdf'
  });

  const preparedFiles = [];
  for (let idx = 0; idx < incomingFiles.length; idx++) {
    const f = incomingFiles[idx];
    const mimeType = String(f.mimeType || '').toLowerCase();
    if (ALLOWED_MIME_TYPES.indexOf(mimeType) === -1) {
      throw new Error('ไม่รองรับชนิดไฟล์ "' + (f.name || mimeType) + '"');
    }
    const rawBase64 = String(f.base64Data).replace(/^data:[^;]+;base64,/, '');
    const decoded = Utilities.base64Decode(rawBase64);
    if (decoded.length > CONFIG.MAX_FILE_BYTES) {
      throw new Error('ไฟล์ ' + (f.name || '') + ' มีขนาดใหญ่เกิน 15 MB');
    }
    totalBytes += decoded.length;
    if (totalBytes > CONFIG.MAX_TOTAL_BYTES) {
      throw new Error('ขนาดไฟล์รวมทั้งหมดเกิน 35 MB กรุณาแบ่งอัปโหลดหรือลดขนาดไฟล์');
    }
    preparedFiles.push({ file: f, decoded: decoded, mimeType: mimeType });
  }
  totalBytes = 0;

  for (let idx = 0; idx < preparedFiles.length; idx++) {
    const entry = preparedFiles[idx];
    const f = entry.file;
    const decoded = entry.decoded;
    const mimeType = entry.mimeType;
    const pageSuffix = incomingFiles.length > 1 ? ' - หน้า ' + (idx + 1) : '';
    const baseName = buildStandardFileName_({
      fiscalYearBE: fiscalYearBE,
      registerType: registerType,
      seqNo: padNumber_(nextId, 3),
      docNumber: docNumber || displayName,
      docDate: docDate,
      department: department,
      subject: subject,
      originalName: f.name || (mimeType === 'application/pdf' ? 'document.pdf' : 'page.jpg')
    });
    const dotIndex = baseName.lastIndexOf('.');
    const finalName = dotIndex !== -1
      ? baseName.slice(0, dotIndex) + pageSuffix + baseName.slice(dotIndex)
      : baseName + pageSuffix;

    const blob = Utilities.newBlob(decoded, mimeType, finalName);
    const createdFile = pathInfo.folder.createFile(blob);
    applySharingPermission_(createdFile);

    const fileId = createdFile.getId();
    uploadedIds.push(fileId);
    uploadedUrls.push(buildFileUrl_(fileId, mimeType));
    totalBytes += decoded.length;
    if (idx === 0) {
      primaryMime = mimeType;
      primaryFileName = finalName;
    }
  }

  const finalImageUrl = uploadedUrls.length > 0 ? joinMultiValue_(uploadedUrls) : PLACEHOLDER_IMAGE_URL;
  const finalDriveFileId = joinMultiValue_(uploadedIds);

  // บันทึกลงคอลัมน์ A-F (เข้ากันได้กับโค้ดเดิม 100%) และเขียนคอลัมน์ขยายหากมีในชีต
  const lastCol = Math.max(sheet.getLastColumn(), LEGACY_HEADERS.length);
  const newRow = new Array(lastCol).fill('');
  setCellIfHeader_(newRow, headerMap, 'ID', nextId, 0);
  setCellIfHeader_(newRow, headerMap, 'Name', displayName, 1);
  setCellIfHeader_(newRow, headerMap, 'Title', subject, 2);
  setCellIfHeader_(newRow, headerMap, 'Date', docDate, 3);
  setCellIfHeader_(newRow, headerMap, 'ImageUrl', finalImageUrl, 4);
  setCellIfHeader_(newRow, headerMap, 'DriveFileId', finalDriveFileId, 5);

  setCellIfHeader_(newRow, headerMap, 'RegisterType', registerType, -1);
  setCellIfHeader_(newRow, headerMap, 'SecurityLevel', String(input.securityLevel || 'ปกติ'), -1);
  setCellIfHeader_(newRow, headerMap, 'UrgencyLevel', String(input.urgencyLevel || 'ปกติ'), -1);
  setCellIfHeader_(newRow, headerMap, 'ArchivalStage', String(input.archivalStage || 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ'), -1);
  setCellIfHeader_(newRow, headerMap, 'RetentionPolicy', String(input.retentionPolicy || '10 ปี'), -1);
  setCellIfHeader_(newRow, headerMap, 'ActionNote', String(input.actionNote || ''), -1);
  setCellIfHeader_(newRow, headerMap, 'FolderPath', pathInfo.path, -1);
  setCellIfHeader_(newRow, headerMap, 'Status', 'archived', -1);

  sheet.appendRow(newRow);

  const retentionPolicy = String(input.retentionPolicy || '10 ปี');
  let retentionUntilBE = null;
  if (retentionPolicy === '10 ปี') retentionUntilBE = fiscalYearBE + 10;
  else if (retentionPolicy === '5 ปี') retentionUntilBE = fiscalYearBE + 5;
  else if (retentionPolicy === '1 ปี') retentionUntilBE = fiscalYearBE + 1;

  const now = new Date();
  const tz = Session.getScriptTimeZone() || 'Asia/Bangkok';
  const docRecord = {
    id: String(nextId),
    registerType: registerType,
    fiscalYearBE: fiscalYearBE,
    registerNo: nextId + '/' + fiscalYearBE,
    docNumber: docNumber || displayName,
    docDate: docDate,
    archivedAt: Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm'),
    signerName: String(input.signerName || ''),
    signerPosition: String(input.signerPosition || ''),
    subject: subject,
    department: department,
    handlerName: String(input.handlerName || ''),
    actionNote: String(input.actionNote || ''),
    securityLevel: String(input.securityLevel || 'ปกติ'),
    urgencyLevel: String(input.urgencyLevel || 'ปกติ'),
    archivalStage: String(input.archivalStage || 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ'),
    retentionPolicy: retentionPolicy,
    retentionUntilBE: retentionUntilBE,
    fileName: primaryFileName,
    fileSizeBytes: totalBytes,
    mimeType: primaryMime,
    driveFolderPath: pathInfo.path,
    driveFileId: uploadedIds[0] || '',
    driveFileUrl: uploadedUrls[0] || '',
    driveFileIds: uploadedIds,
    pageUrls: uploadedUrls,
    pageCount: uploadedUrls.length,
    storageSource: 'apps_script',
    status: 'archived',
    updatedAt: now.toISOString()
  };

  return {
    ok: true,
    action: 'create',
    message: 'จัดเก็บเอกสาร #' + nextId + ' เรียบร้อยแล้ว (' + uploadedUrls.length + ' ไฟล์)',
    data: docRecord,
    timestamp: now.toISOString()
  };
}

function handleUpdate_(data) {
  if (!data.id) throw new Error('กรุณาระบุ id เอกสาร');
  const sheet = getMainSheet_();
  const headerMap = getHeaderMap_(sheet);
  const rowIndex = findRowById_(sheet, headerMap, data.id);
  if (rowIndex === -1) throw new Error('ไม่พบเอกสารรหัส ' + data.id);

  const lastCol = Math.max(sheet.getLastColumn(), LEGACY_HEADERS.length);
  const rowValues = sheet.getRange(rowIndex, 1, 1, lastCol).getValues()[0];

  const getExisting = function (header, fallbackIdx) {
    const idx = headerMap[header] !== undefined ? headerMap[header] : fallbackIdx;
    return idx >= 0 && idx < rowValues.length ? rowValues[idx] : '';
  };
  const setCell = function (header, fallbackIdx, value) {
    const idx = headerMap[header] !== undefined ? headerMap[header] : fallbackIdx;
    if (idx >= 0) {
      sheet.getRange(rowIndex, idx + 1).setValue(value);
    }
  };

  const docId = String(getExisting('ID', 0) || data.id);
  const existingDocNumber = String(getExisting('Name', 1) || '');
  const existingSubject = String(getExisting('Title', 2) || '');
  const existingDate = getExisting('Date', 3);
  const existingDateStr = existingDate instanceof Date
    ? Utilities.formatDate(existingDate, Session.getScriptTimeZone() || 'Asia/Bangkok', 'yyyy-MM-dd')
    : String(existingDate || '').slice(0, 10);

  const registerType = String(data.registerType || getExisting('RegisterType', -1) || 'general');
  const docNumber = data.docNumber !== undefined ? String(data.docNumber).trim() : existingDocNumber;
  const subject = data.subject !== undefined ? String(data.subject).trim() : existingSubject;
  const docDate = data.docDate !== undefined ? String(data.docDate).slice(0, 10) : existingDateStr;
  const fiscalYearBE = Number(data.fiscalYearBE) || (
    docDate && /^\\d{4}-/.test(docDate)
      ? Number(docDate.slice(0, 4)) + 543
      : CONFIG.DEFAULT_FISCAL_YEAR_BE
  );
  const department = String(data.department || 'ทั่วไป');
  const securityLevel = String(data.securityLevel || getExisting('SecurityLevel', -1) || 'ปกติ');
  const urgencyLevel = String(data.urgencyLevel || getExisting('UrgencyLevel', -1) || 'ปกติ');
  const archivalStage = String(data.archivalStage || getExisting('ArchivalStage', -1) || 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ');
  const retentionPolicy = String(data.retentionPolicy || getExisting('RetentionPolicy', -1) || '10 ปี');
  const actionNote = data.actionNote !== undefined ? String(data.actionNote) : String(getExisting('ActionNote', -1) || '');
  const status = data.status !== undefined ? String(data.status) : String(getExisting('Status', -1) || 'archived');

  // จัดการไฟล์เดิม + ไฟล์ใหม่ (รองรับทั้งเพิ่มหน้าในเรื่องเดิม / ลบบางหน้า / เปลี่ยนไฟล์ใหม่ทั้งหมด)
  const existingUrls = parseMultiValue_(getExisting('ImageUrl', 4));
  const existingIds = parseMultiValue_(getExisting('DriveFileId', 5));

  const fileMode = data.fileMode === 'replace' ? 'replace' : 'append';
  const keepUrlsInput = Array.isArray(data.keepPageUrls) ? data.keepPageUrls.map(String) : null;
  const keepIdsInput = Array.isArray(data.keepDriveFileIds) ? data.keepDriveFileIds.map(String) : null;
  const newFiles = Array.isArray(data.newFiles)
    ? data.newFiles.filter(function (f) { return f && f.base64Data; })
    : [];

  let finalUrls = existingUrls.slice();
  let finalIds = existingIds.slice();
  const idsToTrash = [];

  if (fileMode === 'replace' && newFiles.length > 0) {
    existingIds.forEach(function (fid) { if (fid) idsToTrash.push(fid); });
    finalUrls = [];
    finalIds = [];
  } else if (keepUrlsInput !== null || keepIdsInput !== null) {
    const allowedUrls = keepUrlsInput !== null ? keepUrlsInput : existingUrls;
    const allowedIds = keepIdsInput !== null ? keepIdsInput : existingIds;
    finalUrls = allowedUrls.filter(function (u) { return u && u.indexOf('placehold.co') === -1; });
    finalIds = allowedIds.filter(Boolean);
    existingIds.forEach(function (fid) {
      if (fid && finalIds.indexOf(fid) === -1) idsToTrash.push(fid);
    });
  }

  if (Array.isArray(data.removedDriveFileIds)) {
    data.removedDriveFileIds.forEach(function (fid) {
      const cleaned = String(fid || '').trim();
      if (cleaned && idsToTrash.indexOf(cleaned) === -1 && finalIds.indexOf(cleaned) === -1) {
        idsToTrash.push(cleaned);
      }
    });
  }

  // ตรวจสอบชนิดไฟล์และขนาดไฟล์ใหม่ทั้งหมดก่อนอัปโหลดหรือลบไฟล์เดิม
  const preparedNewFiles = [];
  let pendingTotalBytes = 0;
  for (let idx = 0; idx < newFiles.length; idx++) {
    const f = newFiles[idx];
    const mimeType = String(f.mimeType || '').toLowerCase();
    if (ALLOWED_MIME_TYPES.indexOf(mimeType) === -1) {
      throw new Error('ไม่รองรับชนิดไฟล์ "' + (f.name || mimeType) + '"');
    }
    const rawBase64 = String(f.base64Data).replace(/^data:[^;]+;base64,/, '');
    const decoded = Utilities.base64Decode(rawBase64);
    if (decoded.length > CONFIG.MAX_FILE_BYTES) {
      throw new Error('ไฟล์ ' + (f.name || '') + ' มีขนาดใหญ่เกิน 15 MB');
    }
    pendingTotalBytes += decoded.length;
    if (pendingTotalBytes > CONFIG.MAX_TOTAL_BYTES) {
      throw new Error('ขนาดไฟล์รวมทั้งหมดเกิน 35 MB กรุณาแบ่งอัปโหลดหรือลดขนาดไฟล์');
    }
    preparedNewFiles.push({ file: f, decoded: decoded, mimeType: mimeType });
  }

  // อัปโหลดไฟล์ใหม่เข้าโฟลเดอร์ปลายทาง (เปิดโฟลเดอร์เฉพาะเมื่อมีการอัปโหลดไฟล์ใหม่เพื่อหลีกเลี่ยงโฟลเดอร์เปล่า)
  const existingFolderPath = String(getExisting('FolderPath', -1) || CONFIG.ROOT_FOLDER_NAME);
  let pathInfo = { folder: null, path: existingFolderPath };
  if (preparedNewFiles.length > 0) {
    const rootFolder = getRootFolder_();
    pathInfo = resolveTargetFolder_(rootFolder, fiscalYearBE, registerType, department);
  }
  const startPageOffset = finalUrls.length;
  let primaryMime = '';
  let primaryFileName = docNumber || existingDocNumber || ('document-' + docId);
  let addedBytes = 0;

  for (let idx = 0; idx < preparedNewFiles.length; idx++) {
    const entry = preparedNewFiles[idx];
    const f = entry.file;
    const decoded = entry.decoded;
    const mimeType = entry.mimeType;
    const pageNumber = startPageOffset + idx + 1;
    const totalAfter = startPageOffset + preparedNewFiles.length;
    const pageSuffix = totalAfter > 1 ? ' - หน้า ' + pageNumber : '';
    const baseName = buildStandardFileName_({
      fiscalYearBE: fiscalYearBE,
      registerType: registerType,
      seqNo: padNumber_(Number(docId) || 1, 3),
      docNumber: docNumber || docId,
      docDate: docDate,
      department: department,
      subject: subject,
      originalName: f.name || (mimeType === 'application/pdf' ? 'document.pdf' : 'page.jpg')
    });
    const dotIndex = baseName.lastIndexOf('.');
    const finalName = dotIndex !== -1
      ? baseName.slice(0, dotIndex) + pageSuffix + baseName.slice(dotIndex)
      : baseName + pageSuffix;

    const blob = Utilities.newBlob(decoded, mimeType, finalName);
    const createdFile = pathInfo.folder.createFile(blob);
    applySharingPermission_(createdFile);

    const newFileId = createdFile.getId();
    finalIds.push(newFileId);
    finalUrls.push(buildFileUrl_(newFileId, mimeType));
    addedBytes += decoded.length;
    if (idx === 0) {
      primaryMime = mimeType;
      primaryFileName = finalName;
    }
  }

  const finalImageUrl = finalUrls.length > 0 ? joinMultiValue_(finalUrls) : PLACEHOLDER_IMAGE_URL;
  const finalDriveFileId = joinMultiValue_(finalIds);

  // บันทึกกลับลงคอลัมน์ A-F (เข้ากันได้กับโค้ดเดิม 100%) และคอลัมน์เสริมหากมี
  setCell('Name', 1, docNumber);
  setCell('Title', 2, subject);
  setCell('Date', 3, docDate);
  setCell('ImageUrl', 4, finalImageUrl);
  setCell('DriveFileId', 5, finalDriveFileId);

  if (headerMap['RegisterType'] !== undefined) setCell('RegisterType', -1, registerType);
  if (headerMap['SecurityLevel'] !== undefined) setCell('SecurityLevel', -1, securityLevel);
  if (headerMap['UrgencyLevel'] !== undefined) setCell('UrgencyLevel', -1, urgencyLevel);
  if (headerMap['ArchivalStage'] !== undefined) setCell('ArchivalStage', -1, archivalStage);
  if (headerMap['RetentionPolicy'] !== undefined) setCell('RetentionPolicy', -1, retentionPolicy);
  if (headerMap['ActionNote'] !== undefined) setCell('ActionNote', -1, actionNote);
  if (headerMap['FolderPath'] !== undefined && preparedNewFiles.length > 0) setCell('FolderPath', -1, pathInfo.path);
  if (headerMap['Status'] !== undefined) setCell('Status', -1, status);

  // ย้ายไฟล์เดิมที่ผู้ใช้เอาออกลงถังขยะหลังจากอัปโหลดไฟล์ใหม่และอัปเดตชีตสำเร็จแล้วเท่านั้น
  if (idsToTrash.length > 0) {
    trashFiles_(idsToTrash);
  }

  let retentionUntilBE = null;
  if (retentionPolicy === '10 ปี') retentionUntilBE = fiscalYearBE + 10;
  else if (retentionPolicy === '5 ปี') retentionUntilBE = fiscalYearBE + 5;
  else if (retentionPolicy === '1 ปี') retentionUntilBE = fiscalYearBE + 1;

  const firstUrl = finalUrls[0] || '';
  const inferredMime = primaryMime || (firstUrl.indexOf('drive.google.com/file') !== -1 ? 'application/pdf' : 'image/jpeg');
  const now = new Date();

  const updatedDoc = {
    id: docId,
    registerType: registerType,
    fiscalYearBE: fiscalYearBE,
    registerNo: docId + '/' + fiscalYearBE,
    docNumber: docNumber,
    docDate: docDate,
    archivedAt: docDate,
    signerName: '',
    signerPosition: '',
    subject: subject,
    department: department,
    handlerName: '',
    actionNote: actionNote,
    securityLevel: securityLevel,
    urgencyLevel: urgencyLevel,
    archivalStage: archivalStage,
    retentionPolicy: retentionPolicy,
    retentionUntilBE: retentionUntilBE,
    fileName: primaryFileName,
    fileSizeBytes: addedBytes || undefined,
    mimeType: inferredMime,
    driveFolderPath: String(getExisting('FolderPath', -1) || pathInfo.path),
    driveFileId: finalIds[0] || '',
    driveFileUrl: firstUrl,
    driveFileIds: finalIds,
    pageUrls: finalUrls,
    pageCount: finalUrls.length,
    storageSource: 'apps_script',
    status: status,
    updatedAt: now.toISOString()
  };

  return {
    ok: true,
    action: 'update',
    message: 'แก้ไขข้อมูลเอกสารเรียบร้อย (' + finalUrls.length + ' ไฟล์)',
    data: updatedDoc,
    timestamp: now.toISOString()
  };
}

function handleDelete_(data) {
  if (!data.id) throw new Error('กรุณาระบุ id เอกสาร');
  const sheet = getMainSheet_();
  const headerMap = getHeaderMap_(sheet);
  const rowIndex = findRowById_(sheet, headerMap, data.id);
  if (rowIndex === -1) throw new Error('ไม่พบเอกสารรหัส ' + data.id);

  const fileIdCol = headerMap['DriveFileId'] !== undefined ? headerMap['DriveFileId'] : 5;
  const rawFileIds = sheet.getRange(rowIndex, fileIdCol + 1).getValue();
  const fileIds = parseMultiValue_(rawFileIds);
  trashFiles_(fileIds);

  // หากมีคอลัมน์ Status ให้ทำ Soft Delete เพื่อเก็บประวัติ; ถ้าไม่มีให้ลบแถวเหมือนโค้ดเดิม
  if (headerMap['Status'] !== undefined) {
    sheet.getRange(rowIndex, headerMap['Status'] + 1).setValue('trashed');
    return {
      ok: true,
      action: 'delete',
      message: 'ย้ายไฟล์ลงถังขยะ Drive (' + fileIds.length + ' ไฟล์) และอัปเดตสถานะเป็น trashed แล้ว'
    };
  }

  sheet.deleteRow(rowIndex);
  return {
    ok: true,
    action: 'delete',
    message: 'ลบเอกสารและย้ายไฟล์ลงถังขยะ Drive (' + fileIds.length + ' ไฟล์) เรียบร้อยแล้ว'
  };
}

function handleSyncFolders_(data) {
  const rootFolder = getRootFolder_();
  const year = Number(data.fiscalYearBE) || CONFIG.DEFAULT_FISCAL_YEAR_BE;
  const count = ensureYearFolders_(rootFolder, year);
  return {
    ok: true,
    action: 'syncFolders',
    message: 'สร้าง/ตรวจสอบโครงสร้างโฟลเดอร์ปี พ.ศ. ' + year + ' เรียบร้อยแล้ว',
    data: { fiscalYearBE: year, rootFolderId: rootFolder.getId(), foldersChecked: count }
  };
}

// ============================================================
// Legacy Endpoints (100% Compatible with existing Index.html)
// ============================================================

function getNewsletters() {
  try {
    const sheet = getMainSheet_();
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return jsonResponse_([]);
    }
    const headers = data.shift();

    const newsletters = data.map(function (row) {
      const obj = {};
      headers.forEach(function (header, i) {
        if (header === 'Date' && row[i] instanceof Date) {
          obj[header] = Utilities.formatDate(row[i], 'Asia/Bangkok', 'yyyy-MM-dd');
        } else {
          obj[header] = row[i];
        }
      });
      if (obj.Status === 'trashed') return null;
      obj.ImageUrls = parseMultiValue_(obj.ImageUrl);
      obj.DriveFileIds = parseMultiValue_(obj.DriveFileId);
      obj.PageCount = obj.ImageUrls.length;
      obj.ImageUrl = obj.ImageUrls[0] || PLACEHOLDER_IMAGE_URL;
      obj.DriveFileId = obj.DriveFileIds[0] || '';
      return obj;
    }).filter(function (x) { return x !== null; });

    newsletters.sort(function (a, b) {
      const dateA = new Date(a.Date);
      const dateB = new Date(b.Date);
      if (dateB.getTime() !== dateA.getTime()) return dateB.getTime() - dateA.getTime();
      const issueA = parseInt(String(a.Name || '').match(/(\\d+)/)?.[1] || '0', 10);
      const issueB = parseInt(String(b.Name || '').match(/(\\d+)/)?.[1] || '0', 10);
      return issueB - issueA;
    });

    return jsonResponse_(newsletters);
  } catch (error) {
    return jsonResponse_({ status: 'error', message: 'Failed to fetch newsletters: ' + error.message });
  }
}

function getLatestNewsletters() {
  try {
    const sheet = getMainSheet_();
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return jsonResponse_([]);
    const headers = data.shift();
    const statusCol = headers.indexOf('Status');

    const latest = data
      .filter(function (row) {
        return statusCol === -1 || String(row[statusCol] || '') !== 'trashed';
      })
      .map(function (row) {
        const imageUrls = parseMultiValue_(row[4]);
        const driveFileIds = parseMultiValue_(row[5]);
        return {
          ID: row[0],
          Name: row[1],
          Title: row[2],
          Date: row[3] instanceof Date ? Utilities.formatDate(row[3], 'Asia/Bangkok', 'yyyy-MM-dd') : row[3],
          ImageUrl: imageUrls[0] || PLACEHOLDER_IMAGE_URL,
          DriveFileId: driveFileIds[0] || '',
          ImageUrls: imageUrls,
          DriveFileIds: driveFileIds,
          PageCount: imageUrls.length
        };
      })
      .sort(function (a, b) {
        const dateA = new Date(a.Date);
        const dateB = new Date(b.Date);
        if (dateB.getTime() !== dateA.getTime()) return dateB.getTime() - dateA.getTime();
        return (Number(b.ID) || 0) - (Number(a.ID) || 0);
      })
      .slice(0, 6);

    return jsonResponse_(latest);
  } catch (error) {
    return jsonResponse_({ status: 'error', message: 'Failed to fetch latest newsletters: ' + error.message });
  }
}

function addNewsletter(e) {
  try {
    const sheet = getMainSheet_();
    const newId = getNextNumericId_(sheet);
    const name = e.parameter.newsletterName || '';
    const title = e.parameter.newsletterTitle || '';
    const date = e.parameter.newsletterDate || Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');

    const baseFileName = buildBaseFileName_(name);
    const uploaded = uploadFilesFromRequest_(e, baseFileName);
    const finalImageUrl = uploaded.imageUrls.length > 0 ? joinMultiValue_(uploaded.imageUrls) : PLACEHOLDER_IMAGE_URL;
    const finalDriveFileId = joinMultiValue_(uploaded.driveFileIds);

    sheet.appendRow([newId, name, title, date, finalImageUrl, finalDriveFileId]);
    return jsonResponse_({
      status: 'success',
      message: 'บันทึกเอกสารเรียบร้อยแล้ว',
      newId: newId,
      pageCount: uploaded.imageUrls.length
    });
  } catch (error) {
    return jsonResponse_({ status: 'error', message: 'ไม่สามารถเพิ่มเอกสารได้: ' + error.message });
  }
}

function editNewsletter(e) {
  try {
    const sheet = getMainSheet_();
    const idToEdit = parseInt(e.parameter.newsletterId, 10);
    const name = e.parameter.newsletterName || '';
    const title = e.parameter.newsletterTitle || '';
    const date = e.parameter.newsletterDate || null;

    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const idCol = headers.indexOf('ID');
    const nameCol = headers.indexOf('Name');
    const titleCol = headers.indexOf('Title');
    const urlCol = headers.indexOf('ImageUrl');
    const driveCol = headers.indexOf('DriveFileId');
    const dateCol = headers.indexOf('Date');

    for (let i = 1; i < data.length; i++) {
      if (parseInt(data[i][idCol], 10) === idToEdit) {
        const rowToUpdate = i + 1;
        sheet.getRange(rowToUpdate, nameCol + 1).setValue(name);
        sheet.getRange(rowToUpdate, titleCol + 1).setValue(title);
        if (dateCol !== -1 && date) {
          sheet.getRange(rowToUpdate, dateCol + 1).setValue(date);
        }

        const existingFileIds = parseMultiValue_(data[i][driveCol]);
        const baseFileName = buildBaseFileName_(name);

        if (e.parameters.files && e.parameters.files.length > 0) {
          const uploaded = uploadFilesFromRequest_(e, baseFileName);
          if (uploaded.driveFileIds.length === 0) {
            return jsonResponse_({ status: 'error', message: 'ไม่พบไฟล์ชนิดที่รองรับ' });
          }
          sheet.getRange(rowToUpdate, urlCol + 1).setValue(
            uploaded.imageUrls.length > 0 ? joinMultiValue_(uploaded.imageUrls) : PLACEHOLDER_IMAGE_URL
          );
          sheet.getRange(rowToUpdate, driveCol + 1).setValue(joinMultiValue_(uploaded.driveFileIds));
          trashFiles_(existingFileIds);
        } else if (existingFileIds.length > 0) {
          existingFileIds.forEach(function (fileId, idx) {
            try {
              const f = DriveApp.getFileById(fileId);
              const curName = f.getName();
              const ext = curName.includes('.') ? curName.split('.').pop() : '';
              const suffix = existingFileIds.length > 1 ? ' - หน้า ' + (idx + 1) : '';
              const expected = baseFileName + suffix + (ext ? '.' + ext : '');
              if (curName !== expected) f.setName(expected);
            } catch (err) {
              // ข้ามไฟล์ที่เข้าถึงไม่ได้
            }
          });
        }

        return jsonResponse_({ status: 'success', message: 'บันทึกการแก้ไขเรียบร้อยแล้ว' });
      }
    }
    return jsonResponse_({ status: 'error', message: 'ไม่พบเอกสารที่ต้องการแก้ไข' });
  } catch (error) {
    return jsonResponse_({ status: 'error', message: 'ไม่สามารถแก้ไขเอกสารได้: ' + error.message });
  }
}

function deleteNewsletter(e) {
  try {
    const sheet = getMainSheet_();
    const idToDelete = parseInt(e.parameter.newsletterId, 10);
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const idCol = headers.indexOf('ID');
    const driveCol = headers.indexOf('DriveFileId');

    for (let i = 1; i < data.length; i++) {
      if (parseInt(data[i][idCol], 10) === idToDelete) {
        const fileIds = parseMultiValue_(data[i][driveCol]);
        trashFiles_(fileIds);
        sheet.deleteRow(i + 1);
        return jsonResponse_({ status: 'success', message: 'ลบเอกสารเรียบร้อยแล้ว' });
      }
    }
    return jsonResponse_({ status: 'error', message: 'ไม่พบเอกสารที่ต้องการลบ' });
  } catch (error) {
    return jsonResponse_({ status: 'error', message: 'ไม่สามารถลบเอกสารได้: ' + error.message });
  }
}

function getImage(e) {
  try {
    const fileId = String((e && e.parameter && e.parameter.fileId) || '').trim();
    if (!fileId) {
      return jsonResponse_({ ok: false, error: 'File ID missing' });
    }
    // อนุญาตให้อ่านเฉพาะไฟล์ที่ลงทะเบียนอยู่ในชีตหลักและยังไม่ถูกลบเท่านั้น
    if (!isAllowedSheetFileId_(fileId)) {
      return jsonResponse_({ ok: false, error: 'ไม่อนุญาตให้เข้าถึงไฟล์นี้' });
    }
    const file = DriveApp.getFileById(fileId);
    const blob = file.getBlob();
    const mimeType = file.getMimeType();
    const base64 = Utilities.base64Encode(blob.getBytes());
    return jsonResponse_({
      ok: true,
      fileId: fileId,
      name: file.getName(),
      mimeType: mimeType,
      dataUrl: 'data:' + mimeType + ';base64,' + base64
    });
  } catch (error) {
    return jsonResponse_({ ok: false, error: error.message });
  }
}

function isAllowedSheetFileId_(targetFileId) {
  const sheet = getMainSheet_();
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return false;
  const headers = data[0];
  const driveCol = headers.indexOf('DriveFileId') !== -1 ? headers.indexOf('DriveFileId') : 5;
  const statusCol = headers.indexOf('Status');
  for (let i = 1; i < data.length; i++) {
    if (statusCol !== -1 && String(data[i][statusCol] || '') === 'trashed') continue;
    const ids = parseMultiValue_(data[i][driveCol]);
    if (ids.indexOf(targetFileId) !== -1) return true;
  }
  return false;
}

function sortSheetByDate() {
  const sheet = getMainSheet_();
  const range = sheet.getDataRange();
  const values = range.getValues();
  if (values.length <= 2) return;
  const data = values.slice(1);
  data.sort(function (a, b) {
    return new Date(b[3]).getTime() - new Date(a[3]).getTime();
  });
  sheet.getRange(2, 1, data.length, data[0].length).setValues(data);
}

// ============================================================
// Helper Functions
// ============================================================

function readAllDocumentsNormalized_() {
  const sheet = getMainSheet_();
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headerMap = getHeaderMap_(sheet);
  const docs = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const idVal = row[headerMap['ID'] !== undefined ? headerMap['ID'] : 0];
    if (idVal === '' || idVal === null || idVal === undefined) continue;

    const nameVal = String(row[headerMap['Name'] !== undefined ? headerMap['Name'] : 1] || '');
    const titleVal = String(row[headerMap['Title'] !== undefined ? headerMap['Title'] : 2] || '');
    const rawDate = row[headerMap['Date'] !== undefined ? headerMap['Date'] : 3];
    const dateStr = rawDate instanceof Date
      ? Utilities.formatDate(rawDate, 'Asia/Bangkok', 'yyyy-MM-dd')
      : String(rawDate || '');

    const rawUrls = row[headerMap['ImageUrl'] !== undefined ? headerMap['ImageUrl'] : 4];
    const rawIds = row[headerMap['DriveFileId'] !== undefined ? headerMap['DriveFileId'] : 5];
    const pageUrls = parseMultiValue_(rawUrls).filter(function (u) { return u !== PLACEHOLDER_IMAGE_URL; });
    const driveFileIds = parseMultiValue_(rawIds);

    const parsedYearMatch = dateStr.match(/^(\\d{4})-/);
    const fiscalYearBE = parsedYearMatch ? parseInt(parsedYearMatch[1], 10) + 543 : CONFIG.DEFAULT_FISCAL_YEAR_BE;

    const registerTypeRaw = headerMap['RegisterType'] !== undefined ? String(row[headerMap['RegisterType']] || '') : '';
    const registerType = REGISTER_FOLDERS[registerTypeRaw] ? registerTypeRaw : inferRegisterType_(nameVal + ' ' + titleVal);

    const retentionPolicy = headerMap['RetentionPolicy'] !== undefined && row[headerMap['RetentionPolicy']]
      ? String(row[headerMap['RetentionPolicy']])
      : '10 ปี';
    let retentionUntilBE = null;
    if (retentionPolicy === '10 ปี') retentionUntilBE = fiscalYearBE + 10;
    else if (retentionPolicy === '5 ปี') retentionUntilBE = fiscalYearBE + 5;
    else if (retentionPolicy === '1 ปี') retentionUntilBE = fiscalYearBE + 1;

    const firstUrl = pageUrls[0] || '';
    const firstMime = firstUrl.indexOf('drive.google.com/file') !== -1 ? 'application/pdf' : 'image/jpeg';

    docs.push({
      id: String(idVal),
      registerType: registerType,
      fiscalYearBE: fiscalYearBE,
      registerNo: String(idVal) + '/' + fiscalYearBE,
      docNumber: nameVal || String(idVal),
      docDate: dateStr,
      archivedAt: dateStr,
      signerName: '',
      signerPosition: '',
      subject: titleVal || nameVal,
      department: CONFIG.DEFAULT_DEPARTMENTS[0] || 'ทั่วไป',
      handlerName: '',
      actionNote: headerMap['ActionNote'] !== undefined ? String(row[headerMap['ActionNote']] || '') : '',
      securityLevel: headerMap['SecurityLevel'] !== undefined && row[headerMap['SecurityLevel']] ? String(row[headerMap['SecurityLevel']]) : 'ปกติ',
      urgencyLevel: headerMap['UrgencyLevel'] !== undefined && row[headerMap['UrgencyLevel']] ? String(row[headerMap['UrgencyLevel']]) : 'ปกติ',
      archivalStage: headerMap['ArchivalStage'] !== undefined && row[headerMap['ArchivalStage']] ? String(row[headerMap['ArchivalStage']]) : 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ',
      retentionPolicy: retentionPolicy,
      retentionUntilBE: retentionUntilBE,
      fileName: nameVal || ('document-' + idVal),
      mimeType: firstMime,
      driveFolderPath: headerMap['FolderPath'] !== undefined && row[headerMap['FolderPath']] ? String(row[headerMap['FolderPath']]) : CONFIG.ROOT_FOLDER_NAME,
      driveFileId: driveFileIds[0] || '',
      driveFileUrl: firstUrl,
      driveFileIds: driveFileIds,
      pageUrls: pageUrls,
      pageCount: pageUrls.length,
      storageSource: 'apps_script',
      status: headerMap['Status'] !== undefined && row[headerMap['Status']] ? String(row[headerMap['Status']]) : 'archived',
      updatedAt: dateStr
    });
  }

  docs.sort(function (a, b) {
    const tA = new Date(a.docDate).getTime() || 0;
    const tB = new Date(b.docDate).getTime() || 0;
    if (tB !== tA) return tB - tA;
    return (parseInt(b.id, 10) || 0) - (parseInt(a.id, 10) || 0);
  });

  return docs;
}

function inferRegisterType_(text) {
  if (text.indexOf('คำสั่ง') !== -1) return 'command';
  if (text.indexOf('ประกาศ') !== -1 || text.indexOf('ระเบียบ') !== -1) return 'announcement';
  if (text.indexOf('บันทึก') !== -1) return 'memo';
  return 'command';
}

function parseMultiValue_(value) {
  if (value === null || value === undefined || value === '') return [];
  return String(value).split(MULTI_VALUE_DELIMITER).map(function (v) { return v.trim(); }).filter(function (v) { return v.length > 0; });
}

function joinMultiValue_(arr) {
  return (arr || []).join(MULTI_VALUE_DELIMITER);
}

function buildFileUrl_(fileId, mimeType) {
  if (mimeType === 'application/pdf') {
    return 'https://drive.google.com/file/d/' + fileId + '/view';
  }
  return 'https://lh3.googleusercontent.com/d/' + fileId;
}

function uploadFilesFromRequest_(e, baseFileName) {
  const imageUrls = [];
  const driveFileIds = [];
  if (!e.parameters || !e.parameters.files || e.parameters.files.length === 0) {
    return { imageUrls: imageUrls, driveFileIds: driveFileIds };
  }

  const filesData = e.parameters.files;
  const fileNames = Array.isArray(e.parameters.fileNames) ? e.parameters.fileNames : [e.parameters.fileNames || 'file'];
  const fileTypes = Array.isArray(e.parameters.fileTypes) ? e.parameters.fileTypes : [e.parameters.fileTypes || 'application/octet-stream'];
  const folder = getRootFolder_();

  for (let idx = 0; idx < filesData.length; idx++) {
    const fileType = fileTypes[idx] || 'application/octet-stream';
    if (ALLOWED_MIME_TYPES.indexOf(fileType) === -1) continue;
    const rawName = fileNames[idx] || 'file';
    const ext = rawName.indexOf('.') !== -1 ? rawName.split('.').pop() : (fileType === 'application/pdf' ? 'pdf' : 'jpg');
    const suffix = filesData.length > 1 ? ' - หน้า ' + (idx + 1) : '';
    const fullName = baseFileName + suffix + '.' + ext;
    const blob = Utilities.newBlob(Utilities.base64Decode(filesData[idx]), fileType, fullName);
    const file = folder.createFile(blob);
    applySharingPermission_(file);
    imageUrls.push(buildFileUrl_(file.getId(), fileType));
    driveFileIds.push(file.getId());
  }

  return { imageUrls: imageUrls, driveFileIds: driveFileIds };
}

function trashFiles_(fileIds) {
  (fileIds || []).forEach(function (fileId) {
    if (!fileId) return;
    try {
      DriveApp.getFileById(String(fileId)).setTrashed(true);
    } catch (err) {
      // ข้ามไฟล์ที่ถูกลบไปแล้ว
    }
  });
}

function buildLegacyDocName_(docNumber, docDate, seqId) {
  if (docNumber) return docNumber;
  const m = String(docDate || '').match(/^(\\d{4})-(\\d{2})-/);
  const yearBE = m ? parseInt(m[1], 10) + 543 : CONFIG.DEFAULT_FISCAL_YEAR_BE;
  const months = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
  const monthName = m ? (months[parseInt(m[2], 10) - 1] || '') : '';
  return 'เลขที่หนังสือ ' + seqId + (monthName ? ' ประจำเดือน ' + monthName : '') + ' ปี ' + yearBE;
}

function buildBaseFileName_(name) {
  const yearMatch = String(name).match(/ปี (\\d+)/);
  const monthMatch = String(name).match(/ประจำเดือน (.+?) ปี/);
  const issueMatch = String(name).match(/(?:ฉบับที่|เลขที่หนังสือ) (\\d+)/);
  const yearAD = yearMatch && yearMatch[1] ? String(parseInt(yearMatch[1], 10) - 543) : String(CONFIG.DEFAULT_FISCAL_YEAR_BE - 543);
  const monthMap = {
    'มกราคม': '01', 'กุมภาพันธ์': '02', 'มีนาคม': '03', 'เมษายน': '04',
    'พฤษภาคม': '05', 'มิถุนายน': '06', 'กรกฎาคม': '07', 'สิงหาคม': '08',
    'กันยายน': '09', 'ตุลาคม': '10', 'พฤศจิกายน': '11', 'ธันวาคม': '12'
  };
  const monthNum = monthMatch && monthMap[monthMatch[1]] ? monthMap[monthMatch[1]] : '00';
  const issueNum = issueMatch && issueMatch[1] ? issueMatch[1] : 'DOC';
  return yearAD + '-' + monthNum + ', Issue ' + issueNum;
}

function verifyToken_(providedToken) {
  if (!CONFIG.SECRET_TOKEN) return false;
  return String(providedToken || '') === String(CONFIG.SECRET_TOKEN);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getMainSheet_() {
  const ss = CONFIG.SHEET_ID ? SpreadsheetApp.openById(CONFIG.SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('ไม่พบ Google Sheets — กรุณาตรวจสอบ SHEET_ID');
  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_NAME);
    sheet.appendRow(LEGACY_HEADERS.concat(EXTENDED_HEADERS));
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getHeaderMap_(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const map = {};
  headers.forEach(function (h, i) {
    if (h !== '' && h !== null && h !== undefined) {
      map[String(h).trim()] = i;
    }
  });
  return map;
}

function setCellIfHeader_(rowArr, headerMap, headerName, value, fallbackIndex) {
  const idx = headerMap[headerName] !== undefined ? headerMap[headerName] : fallbackIndex;
  if (idx >= 0 && idx < rowArr.length) {
    rowArr[idx] = value;
  }
}

function getRootFolder_() {
  if (CONFIG.FOLDER_ID) {
    return DriveApp.getFolderById(CONFIG.FOLDER_ID);
  }
  const existing = DriveApp.getFoldersByName(CONFIG.ROOT_FOLDER_NAME);
  if (existing.hasNext()) return existing.next();
  return DriveApp.createFolder(CONFIG.ROOT_FOLDER_NAME);
}

function getOrCreateSubFolder_(parentFolder, name) {
  const safeName = String(name).trim();
  const iter = parentFolder.getFoldersByName(safeName);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(safeName);
}

function resolveTargetFolder_(rootFolder, fiscalYearBE, registerType, department) {
  // หากปิด AUTO_CREATE_FOLDERS จะจัดเก็บไฟล์ลง FOLDER_ID เดิมโดยตรง (เหมือนโค้ดเดิม)
  if (!CONFIG.AUTO_CREATE_FOLDERS) {
    return { folder: rootFolder, path: rootFolder.getName() };
  }
  const yearFolder = getOrCreateSubFolder_(rootFolder, String(fiscalYearBE));
  const typeMeta = REGISTER_FOLDERS[registerType] || REGISTER_FOLDERS.command;
  if (CONFIG.FOLDER_GROUPING === 'year_dept_type') {
    const deptFolder = getOrCreateSubFolder_(yearFolder, department);
    const typeFolder = getOrCreateSubFolder_(deptFolder, typeMeta.folder);
    return { folder: typeFolder, path: rootFolder.getName() + '/' + fiscalYearBE + '/' + department + '/' + typeMeta.folder };
  }
  if (CONFIG.FOLDER_GROUPING === 'year_type') {
    const onlyType = getOrCreateSubFolder_(yearFolder, typeMeta.folder);
    return { folder: onlyType, path: rootFolder.getName() + '/' + fiscalYearBE + '/' + typeMeta.folder };
  }
  const typeFolder = getOrCreateSubFolder_(yearFolder, typeMeta.folder);
  const deptFolder = getOrCreateSubFolder_(typeFolder, department);
  return { folder: deptFolder, path: rootFolder.getName() + '/' + fiscalYearBE + '/' + typeMeta.folder + '/' + department };
}

function ensureYearFolders_(rootFolder, fiscalYearBE) {
  let count = 0;
  Object.keys(REGISTER_FOLDERS).forEach(function (typeKey) {
    if (CONFIG.FOLDER_GROUPING === 'year_type') {
      resolveTargetFolder_(rootFolder, fiscalYearBE, typeKey, '');
      count++;
    } else {
      CONFIG.DEFAULT_DEPARTMENTS.forEach(function (dept) {
        resolveTargetFolder_(rootFolder, fiscalYearBE, typeKey, dept);
        count++;
      });
    }
  });
  return count;
}

function applySharingPermission_(file) {
  if (CONFIG.SHARING_PERMISSION === 'anyone_link_view') {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } else if (CONFIG.SHARING_PERMISSION === 'domain_view') {
    try {
      file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      // บัญชี Gmail ทั่วไปจะข้าม DOMAIN
    }
  }
}

function getNextNumericId_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  let maxId = 0;
  for (let i = 0; i < ids.length; i++) {
    const n = parseInt(ids[i][0], 10);
    if (!isNaN(n) && n > maxId) maxId = n;
  }
  return maxId + 1;
}

function findRowById_(sheet, headerMap, targetId) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  const idCol = headerMap['ID'] !== undefined ? headerMap['ID'] : 0;
  const ids = sheet.getRange(2, idCol + 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(targetId)) {
      return i + 2;
    }
  }
  return -1;
}

function sanitizePart_(text, maxLen) {
  const cleaned = String(text || '')
    .replace(/[\\\\/:*?"<>|#%{}^~[\\]\`]/g, '_')
    .replace(/\\s+/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, maxLen || 40) || 'document';
}

function buildStandardFileName_(p) {
  const extMatch = String(p.originalName || 'file.pdf').match(/\\.([a-zA-Z0-9]{1,8})$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'pdf';
  const typeCode = REGISTER_FOLDERS[p.registerType] ? REGISTER_FOLDERS[p.registerType].code : 'DOC';
  const docNoPart = sanitizePart_(p.docNumber, 20);
  const subjectPart = sanitizePart_(p.subject, 36);
  const deptPart = sanitizePart_(p.department, 20);
  const compactDate = String(p.docDate || '').replace(/-/g, '') || String(p.fiscalYearBE);

  if (CONFIG.NAMING_PATTERN === 'date_type_reg_subject') {
    return compactDate + '-' + typeCode + '-' + p.seqNo + '-' + subjectPart + '.' + ext;
  }
  if (CONFIG.NAMING_PATTERN === 'reg_dept_subject') {
    return p.fiscalYearBE + '-' + p.seqNo + '-' + deptPart + '-' + subjectPart + '.' + ext;
  }
  return p.fiscalYearBE + '-' + typeCode + '-' + p.seqNo + '-' + docNoPart + '-' + subjectPart + '.' + ext;
}

function padNumber_(num, size) {
  let s = String(num);
  while (s.length < size) s = '0' + s;
  return s;
}
`;
}

export function generateAppsScriptManifest(config: GasConfig): string {
  const manifest = {
    timeZone: 'Asia/Bangkok',
    dependencies: {},
    exceptionLogging: 'STACKDRIVER',
    runtimeVersion: 'V8',
    webapp: {
      executeAs: 'USER_DEPLOYING',
      access: config.accessMode,
    },
    oauthScopes: [
      'https://www.googleapis.com/auth/drive',
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/script.scriptapp',
    ],
  };
  return JSON.stringify(manifest, null, 2);
}

export function generateClientSnippet(config: GasConfig): string {
  const urlExample =
    config.webAppUrl.trim() || 'https://script.google.com/macros/s/AKfycb.../exec';
  const tokenExample = config.secretToken.trim() || 'YOUR_SECRET_TOKEN';

  return `// ตัวอย่างส่งไฟล์หลายหน้า (multi-file) ไปยัง Google Apps Script (เข้ากันได้กับชีต Newsletters เดิม)
const GAS_WEBAPP_URL = ${JSON.stringify(urlExample)};
const GAS_TOKEN = ${JSON.stringify(tokenExample)};

export async function archiveSignedDocument(metadata, fileList) {
  const files = await Promise.all(
    Array.from(fileList || []).map(
      (file) =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            resolve({
              name: file.name,
              mimeType: file.type || 'application/pdf',
              sizeBytes: file.size,
              base64Data: String(reader.result),
            });
          reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
          reader.readAsDataURL(file);
        })
    )
  );

  const response = await fetch(GAS_WEBAPP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'create',
      token: GAS_TOKEN,
      data: { ...metadata, files },
    }),
  });

  const result = await response.json();
  if (!result.ok) throw new Error(result.error || 'จัดเก็บไม่สำเร็จ');
  return result.data;
}
`;
}
