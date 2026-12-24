import {
  ArchivalStage,
  GasConfig,
  RegisterType,
  RetentionPolicy,
  SarabanDocument,
} from '../types/document';

export const REGISTER_TYPE_META: Record<
  RegisterType,
  {
    label: string;
    shortLabel: string;
    folderName: string;
    prefixCode: string;
    description: string;
    regulationRef: string;
  }
> = {
  command: {
    label: 'คำสั่งภายใน',
    shortLabel: 'คำสั่ง',
    folderName: '01_คำสั่ง',
    prefixCode: 'CMD',
    description: 'คำสั่งแต่งตั้งคณะกรรมการ มอบหมายหน้าที่ หรือคำสั่งบริหารที่ผู้มีอำนาจลงนามแล้ว',
    regulationRef: 'หมวด 1 ข้อ 20',
  },
  announcement: {
    label: 'ประกาศและระเบียบ',
    shortLabel: 'ประกาศ',
    folderName: '02_ประกาศและระเบียบ',
    prefixCode: 'ANN',
    description: 'ประกาศ ข้อบังคับ ระเบียบ และแนวปฏิบัติของหน่วยงานที่ได้รับการลงนามประกาศใช้แล้ว',
    regulationRef: 'หมวด 1 ข้อ 21',
  },
  memo: {
    label: 'บันทึกข้อความ',
    shortLabel: 'บันทึกข้อความ',
    folderName: '03_บันทึกข้อความ',
    prefixCode: 'MEM',
    description: 'บันทึกขออนุมัติ รายงานผล หรือข้อสั่งการภายในที่ผ่านการพิจารณาลงนามเรียบร้อยแล้ว',
    regulationRef: 'หมวด 1 ข้อ 11',
  },
  general: {
    label: 'เอกสารลงนามทั่วไป',
    shortLabel: 'เอกสารทั่วไป',
    folderName: '04_เอกสารลงนามทั่วไป',
    prefixCode: 'SIG',
    description: 'รายงานการประชุม แผนงาน หนังสือรับรอง หรือเอกสารสำคัญอื่นที่ลงนามภายในหน่วยงาน',
    regulationRef: 'หมวด 3 การเก็บรักษา',
  },
};

export const DEFAULT_DEPARTMENTS = [
  'กลุ่มงานอำนวยการ',
  'กลุ่มงานการเงินและบัญชี',
  'กลุ่มงานพัสดุและจัดซื้อจัดจ้าง',
  'กลุ่มงานบุคคล',
  'กลุ่มงานนโยบายและแผน',
  'กลุ่มงานนิติการ',
];

export const DEFAULT_GAS_CONFIG: GasConfig = {
  webAppUrl: '',
  secretToken: '',
  rootFolderId: '1mdv9hUbZ_40H-fUi_TtUDfMaeoXQGgHT',
  rootFolderName: 'SIGNED_DOC_ARCHIVE',
  spreadsheetId: '15q9FifA_JZ6LyN5iYfcG5kj1vWg24nZiJT2K29qu0A4',
  sheetName: 'Newsletters',
  departmentCode: 'กห 0490.2',
  organizationName: 'กรมทหารราบที่ 151',
  fiscalYearBE: 2569,
  folderGrouping: 'year_type_dept',
  namingPattern: 'year_reg_docno_subject',
  sharingPermission: 'anyone_link_view',
  autoCreateFolders: false,
  useScriptLock: true,
  departments: DEFAULT_DEPARTMENTS,
  accessMode: 'ANYONE_ANONYMOUS',
};

export const RETENTION_META: Record<
  RetentionPolicy,
  {
    years: number | null;
    stampText: (yearBE: number) => string;
    ink: 'red' | 'blue';
    summary: string;
    criteria: string;
  }
> = {
  'ห้ามทำลาย': {
    years: null,
    stampText: () => 'ห้ามทำลาย',
    ink: 'red',
    summary: 'เก็บไว้ตลอดไป',
    criteria: 'คำสั่ง ระเบียบ ข้อตกลง หรือเอกสารลงนามที่มีคุณค่าทางกฎหมายและประวัติศาสตร์ที่ต้องเก็บถาวร',
  },
  '10 ปี': {
    years: 10,
    stampText: (yearBE) => `เก็บถึง พ.ศ. ${yearBE + 10}`,
    ink: 'blue',
    summary: 'ไม่น้อยกว่า 10 ปี',
    criteria: 'เกณฑ์มาตรฐานสำหรับเอกสารราชการทั่วไปตามระเบียบสำนักนายกรัฐมนตรีฯ ข้อ 57',
  },
  '5 ปี': {
    years: 5,
    stampText: (yearBE) => `เก็บถึง พ.ศ. ${yearBE + 5}`,
    ink: 'blue',
    summary: 'ไม่น้อยกว่า 5 ปี',
    criteria: 'เอกสารที่ปฏิบัติเสร็จสิ้นแล้ว หรือบันทึกการเงินและพัสดุที่ผ่านการตรวจสอบเรียบร้อยแล้ว',
  },
  '1 ปี': {
    years: 1,
    stampText: (yearBE) => `เก็บถึง พ.ศ. ${yearBE + 1}`,
    ink: 'blue',
    summary: 'ไม่น้อยกว่า 1 ปี',
    criteria: 'เอกสารเรื่องธรรมดาสามัญภายในที่เกิดขึ้นเป็นประจำ ไม่มีข้อผูกพันทางกฎหมายต่อเนื่อง',
  },
};

export const ARCHIVAL_STAGE_OPTIONS: {
  value: ArchivalStage;
  shortDesc: string;
  detail: string;
}[] = [
  {
    value: 'เก็บระหว่างปฏิบัติ',
    shortDesc: 'ยังไม่เสร็จสิ้นเรื่อง',
    detail: 'อยู่ในความรับผิดชอบของกลุ่มงานเจ้าของเรื่องเพื่อให้หยิบใช้งานและอ้างอิงระหว่างดำเนินการได้สะดวก',
  },
  {
    value: 'เก็บไว้เพื่อใช้ในการตรวจสอบ',
    shortDesc: 'เสร็จสิ้นแล้ว แต่อ้างอิงประจำ',
    detail: 'เก็บไว้เพื่อรองรับการตรวจสอบภายใน สตง. หรือผู้กำกับดูแลที่ต้องเปิดดูบ่อย',
  },
  {
    value: 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ',
    shortDesc: 'ส่งเก็บหน่วยเก็บกลาง',
    detail: 'จัดทำบัญชีหนังสือส่งเก็บ (แบบที่ 19) และบันทึกลงทะเบียนหนังสือเก็บ (แบบที่ 20) พร้อมประทับตรากำหนดเก็บ',
  },
];

export const INITIAL_SAMPLE_DOCUMENTS: SarabanDocument[] = [
  {
    id: 'DOC-2569-CMD-001',
    registerType: 'command',
    fiscalYearBE: 2569,
    registerNo: '38/2569',
    docNumber: 'คำสั่งที่ 38/2569',
    docDate: '2026-12-12',
    archivedAt: '2026-12-12 14:05',
    signerName: 'นายวรพจน์ เจริญศิลป์',
    signerPosition: 'หัวหน้าหน่วยงาน',
    subject: 'แต่งตั้งคณะกรรมการจัดเก็บและทำลายเอกสารราชการ ประจำปี พ.ศ. 2569',
    department: 'กลุ่มงานอำนวยการ',
    handlerName: 'นายธนากร ศรีสุข',
    actionNote: 'ลงนามแล้วเสร็จ สแกนฉบับจริงและแจ้งเวียนคณะกรรมการรับทราบ',
    securityLevel: 'ปกติ',
    urgencyLevel: 'ปกติ',
    archivalStage: 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ',
    retentionPolicy: 'ห้ามทำลาย',
    retentionUntilBE: null,
    fileName: '2569-CMD-038-คำสั่งที่38_2569-แต่งตั้งคณะกรรมการจัดเก็บเอกสาร.pdf',
    fileSizeBytes: 418920,
    mimeType: 'application/pdf',
    driveFolderPath: 'SIGNED_DOC_ARCHIVE/2569/01_คำสั่ง/กลุ่มงานอำนวยการ',
    storageSource: 'local',
    status: 'archived',
    updatedAt: '2026-12-12T16:10:00+07:00',
  },
  {
    id: 'DOC-2569-ANN-002',
    registerType: 'announcement',
    fiscalYearBE: 2569,
    registerNo: '14/2569',
    docNumber: 'ประกาศ 14/2569',
    docDate: '2026-12-08',
    archivedAt: '2026-12-08 08:50',
    signerName: 'นายวรพจน์ เจริญศิลป์',
    signerPosition: 'หัวหน้าหน่วยงาน',
    subject: 'ประกาศมาตรการการจัดเก็บเอกสารลงนามในรูปแบบดิจิทัลบน Google Drive',
    department: 'กลุ่มงานนิติการ',
    handlerName: 'นางสาวสิริรัตน์ มงคลชัย',
    actionNote: 'ลงนามประกาศใช้และจัดเก็บต้นฉบับไว้ที่กลุ่มงานนิติการ',
    securityLevel: 'ปกติ',
    urgencyLevel: 'ปกติ',
    archivalStage: 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ',
    retentionPolicy: 'ห้ามทำลาย',
    retentionUntilBE: null,
    fileName: '2569-ANN-014-ประกาศ14_2569-มาตรการจัดเก็บเอกสารดิจิทัล.pdf',
    fileSizeBytes: 562800,
    mimeType: 'application/pdf',
    driveFolderPath: 'SIGNED_DOC_ARCHIVE/2569/02_ประกาศและระเบียบ/กลุ่มงานนิติการ',
    storageSource: 'local',
    status: 'archived',
    updatedAt: '2026-12-08T13:15:00+07:00',
  },
  {
    id: 'DOC-2569-MEM-003',
    registerType: 'memo',
    fiscalYearBE: 2569,
    registerNo: '215/2569',
    docNumber: 'มท 0810.2/บ 215',
    docDate: '2026-12-20',
    archivedAt: '2026-12-20 10:42',
    signerName: 'นางปราณี เลิศปัญญา',
    signerPosition: 'ผู้อำนวยการสำนักปลัด',
    subject: 'ขออนุมัติจัดซื้อวัสดุสำนักงานและอุปกรณ์สแกนเอกสารประจำเดือนธันวาคม',
    department: 'กลุ่มงานพัสดุและจัดซื้อจัดจ้าง',
    handlerName: 'นายณัฐพล จันทร์เพ็ญ',
    actionNote: 'อนุมัติตามเสนอ อยู่ระหว่างดำเนินการจัดซื้อและแนบหลักฐานการเบิกจ่าย',
    securityLevel: 'ปกติ',
    urgencyLevel: 'ด่วน',
    archivalStage: 'เก็บระหว่างปฏิบัติ',
    retentionPolicy: '5 ปี',
    retentionUntilBE: 2574,
    fileName: '2569-MEM-215-มท0810.2_บ215-ขออนุมัติจัดซื้อวัสดุสำนักงาน.pdf',
    fileSizeBytes: 312450,
    mimeType: 'application/pdf',
    driveFolderPath: 'SIGNED_DOC_ARCHIVE/2569/03_บันทึกข้อความ/กลุ่มงานพัสดุและจัดซื้อจัดจ้าง',
    storageSource: 'local',
    status: 'active',
    updatedAt: '2026-12-20T10:42:00+07:00',
  },
  {
    id: 'DOC-2569-SIG-004',
    registerType: 'general',
    fiscalYearBE: 2569,
    registerNo: '64/2569',
    docNumber: 'มท 0810.2/ง 64',
    docDate: '2026-12-15',
    archivedAt: '2026-12-15 15:20',
    signerName: 'นางกัญญาภรณ์ อินทร์แก้ว',
    signerPosition: 'ผู้อำนวยการกองคลัง',
    subject: 'รายงานผลการตรวจสอบภายในและงบการเงินประจำไตรมาสที่ 4/2569',
    department: 'กลุ่มงานการเงินและบัญชี',
    handlerName: 'นางกัญญาภรณ์ อินทร์แก้ว',
    actionNote: 'ผู้บริหารลงนามรับทราบแล้ว เก็บไว้เพื่อรองรับการตรวจสอบประจำปี',
    securityLevel: 'ลับ',
    urgencyLevel: 'ด่วนมาก',
    archivalStage: 'เก็บไว้เพื่อใช้ในการตรวจสอบ',
    retentionPolicy: '10 ปี',
    retentionUntilBE: 2579,
    fileName: '2569-SIG-064-มท0810.2_ง64-รายงานผลการตรวจสอบภายในไตรมาส4.pdf',
    fileSizeBytes: 1294330,
    mimeType: 'application/pdf',
    driveFolderPath: 'SIGNED_DOC_ARCHIVE/2569/04_เอกสารลงนามทั่วไป/กลุ่มงานการเงินและบัญชี',
    storageSource: 'local',
    status: 'active',
    updatedAt: '2026-12-15T15:20:00+07:00',
  },
  {
    id: 'DOC-2569-SIG-005',
    registerType: 'general',
    fiscalYearBE: 2569,
    registerNo: '61/2569',
    docNumber: 'มท 0810.2/ป 61',
    docDate: '2026-12-03',
    archivedAt: '2026-12-04 09:30',
    signerName: 'นายวรพจน์ เจริญศิลป์',
    signerPosition: 'หัวหน้าหน่วยงาน',
    subject: 'รายงานการประชุมหัวหน้าส่วนราชการประจำเดือนพฤศจิกายน พ.ศ. 2569',
    department: 'กลุ่มงานนโยบายและแผน',
    handlerName: 'นางสาวพิมพ์ชนก วัฒนากุล',
    actionNote: 'ประธานในที่ประชุมรับรองและลงนามแล้ว เก็บเป็นหลักฐานการดำเนินงาน',
    securityLevel: 'ปกติ',
    urgencyLevel: 'ปกติ',
    archivalStage: 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ',
    retentionPolicy: '10 ปี',
    retentionUntilBE: 2579,
    fileName: '2569-SIG-061-มท0810.2_ป61-รายงานการประชุมหัวหน้าส่วนราชการ.pdf',
    fileSizeBytes: 842150,
    mimeType: 'application/pdf',
    driveFolderPath: 'SIGNED_DOC_ARCHIVE/2569/04_เอกสารลงนามทั่วไป/กลุ่มงานนโยบายและแผน',
    storageSource: 'local',
    status: 'archived',
    updatedAt: '2026-12-04T09:30:00+07:00',
  },
];

export const OFFICIAL_FORMS_REFERENCE = [
  {
    code: 'แบบที่ 19',
    name: 'บัญชีหนังสือส่งเก็บ',
    dimension: 'อย่างน้อย 2 ฉบับ',
    usage: 'ใช้ประกอบการส่งมอบเอกสารที่ลงนามและดำเนินการเสร็จสิ้นแล้วจากกลุ่มงานเจ้าของเรื่องไปยังหน่วยเก็บกลาง',
  },
  {
    code: 'แบบที่ 20',
    name: 'ทะเบียนหนังสือเก็บ',
    dimension: 'สมุดทะเบียน / ตารางข้อมูล',
    usage: 'บันทึกหลักฐานการจัดเก็บเอกสารลงนามในหน่วยงาน พร้อมผู้ลงนาม วันที่ลงนาม อายุการเก็บ และ URL ไฟล์ใน Google Drive',
  },
  {
    code: 'แบบที่ 73',
    name: 'ตรากำหนดเก็บหนังสือ',
    dimension: 'มุมล่างขวาแผ่นแรก',
    usage: 'หมึกสีแดง "ห้ามทำลาย" สำหรับเก็บตลอดไป และหมึกสีน้ำเงิน "เก็บถึง พ.ศ. ...." สำหรับเก็บมีกำหนดเวลา',
  },
];

export const GAS_BEST_PRACTICES = [
  {
    title: 'ป้องกันเลขจัดเก็บชนกันด้วย LockService',
    problem: 'หากเจ้าหน้าที่หลายคนบันทึกเอกสารที่ลงนามแล้วพร้อมกันใน Google Sheets อาจได้เลขจัดเก็บซ้ำกัน',
    solution: 'ใช้ LockService.getScriptLock().waitLock(15000) ก่อนคำนวณเลขถัดไปและสั่ง appendRow() แล้วจึง releaseLock() ในบล็อก finally',
  },
  {
    title: 'หลีกเลี่ยงปัญหา CORS ของ Apps Script Web App',
    problem: 'การส่ง fetch ด้วย Content-Type: application/json จะทำให้เบราว์เซอร์ส่ง OPTIONS Preflight ซึ่ง Web App ของ Apps Script ไม่ตอบรับ',
    solution: 'กำหนด header เป็น Content-Type: text/plain;charset=utf-8 แล้วให้โค้ด doPost(e) ใช้ JSON.parse(e.postData.contents) แทน',
  },
  {
    title: 'จัดโครงสร้างโฟลเดอร์ Drive แบบอัตโนมัติและลดการเรียก API ซ้ำ',
    problem: 'การเก็บเอกสารทั้งหมดไว้ในโฟลเดอร์เดียวหลายพันไฟล์ทำให้ค้นหาช้าและเสี่ยงลบพลาด',
    solution: 'แยกโฟลเดอร์ตามปี พ.ศ. / ประเภทเอกสารลงนาม / กลุ่มงาน และสร้างฟังก์ชันค้นหาโฟลเดอร์เดิมก่อนสร้างใหม่',
  },
  {
    title: 'ลบไฟล์แบบปลอดภัย (Soft Delete)',
    problem: 'การลบแถวออกจาก Sheet หรือลบไฟล์ถาวรอาจกระทบหลักฐานการตรวจสอบภายในของหน่วยงาน',
    solution: 'ใช้วิธี file.setTrashed(true) เพื่อย้ายไปถังขยะ Google Drive (กู้คืนได้ 30 วัน) และเปลี่ยนสถานะใน Sheet เป็น trashed แทนการลบแถวจริง',
  },
  {
    title: 'เก็บไฟล์จริงบน Drive และเก็บเฉพาะ Metadata ใน Sheet',
    problem: 'การเก็บข้อมูลหรือรูปภาพขนาดใหญ่ในเซลล์ Google Sheets จะทำให้ไฟล์ช้าและเกินขีดจำกัดเซลล์',
    solution: 'ส่งไฟล์สแกนที่ลงนามแล้วแบบ Base64 ไปสร้างเป็นไฟล์จริงใน Drive แล้วบันทึกเฉพาะ fileId, fileUrl และ folderPath ลงใน Sheet',
  },
  {
    title: 'ควบคุมสิทธิ์ด้วย Token และแยก Sheet ออกจากผู้ใช้งานทั่วไป',
    problem: 'หากเปิดแชร์ Sheet ให้ทุกคนแก้ไขได้ ข้อมูลอาจถูกแก้ไขหรือลบโดยไม่ตั้งใจ',
    solution: 'ให้สิทธิ์ Sheet เฉพาะผู้ดูแลระบบ และให้บุคลากรใช้งานผ่าน Web App ที่ตรวจรหัสลับ (SECRET_TOKEN) ก่อนประมวลผลทุกคำสั่ง',
  },
];

export const REFERENCE_SYSTEM_EXAMPLES = [
  {
    name: 'คลังเอกสารลงนามภายใน (Google Workspace)',
    agencyType: 'โรงเรียน / สถาบันการศึกษา / อบต. / เทศบาล / หน่วยงานย่อย',
    storageModel: 'Google Sheets (ทะเบียนหนังสือเก็บ) + Google Drive (PDF แยกปี พ.ศ. และกลุ่มงาน) + Apps Script Web App',
    strengths: 'ไม่มีค่าลิขสิทธิ์ซอฟต์แวร์ ติดตั้งเร็ว ปรับโครงสร้างโฟลเดอร์ตามกลุ่มงานจริงได้ยืดหยุ่น',
    limitations: 'เหมาะกับปริมาณเอกสารไม่เกิน ~50,000 รายการต่อไฟล์ Sheet (ควรแยกไฟล์ Sheet รายปี พ.ศ.)',
  },
  {
    name: 'ระบบคลังเอกสารมาตรฐานองค์กร (DMS / e-Document)',
    agencyType: 'กรม / จังหวัด / หน่วยงานขนาดใหญ่ที่มีหลายสำนัก',
    storageModel: 'ฐานข้อมูล SQL / Object Storage ภายในองค์กร พร้อมระบบสิทธิ์และประวัติการแก้ไขไฟล์',
    strengths: 'รองรับการจัดเก็บบริมาณมหาศาลและการกำหนดสิทธิ์ละเอียดระดับเอกสารและผู้ลงนาม',
    limitations: 'ต้องมีงบประมาณบำรุงรักษาและทีมดูแลโครงสร้างพื้นฐานเฉพาะทาง',
  },
  {
    name: 'Hybrid Frontend + Apps Script Backend (แนวทางของแอปนี้)',
    agencyType: 'หน่วยงานที่ต้องการหน้าจอค้นหาและจัดเก็บเอกสารลงนามที่รวดเร็ว บนฐาน Google Drive เดิม',
    storageModel: 'เว็บแอปสมัยใหม่ (React) เรียกใช้งาน REST JSON ไปยัง Google Apps Script Web App',
    strengths: 'หน้าจอตอบสนองเร็ว ค้นหาและกรองทันที ไม่ติดข้อจำกัด UI ของ HtmlService และอัปโหลดไฟล์ตรงสู่ Drive',
    limitations: 'ต้องตั้งค่า Web App URL และใช้ขนาดไฟล์ต่อครั้งไม่เกินข้อจำกัด payload (~15 MB ต่อคำขอสำหรับ Base64)',
  },
];
