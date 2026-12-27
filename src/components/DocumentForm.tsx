import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import { FileUp, FolderOpen, X } from 'lucide-react';
import {
  ARCHIVAL_STAGE_OPTIONS,
  REGISTER_TYPE_META,
  RETENTION_META,
} from '../data/standards';
import {
  ArchivalStage,
  CreateDocumentInput,
  GasConfig,
  RegisterType,
  RetentionPolicy,
  SarabanDocument,
  SecurityLevel,
  UploadedFileItem,
  UrgencyLevel,
} from '../types/document';
import { formatBytes, formatThaiDate } from '../utils/gasClient';
import { buildDriveFolderPath, buildStandardFileName } from '../utils/gasTemplate';

interface DocumentFormProps {
  config: GasConfig;
  existingDocs: SarabanDocument[];
  isLiveMode: boolean;
  onSubmitDocument: (input: CreateDocumentInput) => Promise<void>;
  onCancel: () => void;
}

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_TOTAL_UPLOAD_BYTES = 35 * 1024 * 1024;
const MAX_FILES_PER_DOC = 30;

export function DocumentForm({
  config,
  existingDocs,
  isLiveMode,
  onSubmitDocument,
  onCancel,
}: DocumentFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [registerType, setRegisterType] = useState<RegisterType>('command');
  const [fiscalYearBE, setFiscalYearBE] = useState<number>(config.fiscalYearBE || 2569);
  const [docNumber, setDocNumber] = useState(`${config.departmentCode || 'มท 0810.2'}/`);
  const [docDate, setDocDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [subject, setSubject] = useState('');
  const [actionNote, setActionNote] = useState('');
  const defaultDepartment = config.departments[0] || 'ทั่วไป';
  const [securityLevel, setSecurityLevel] = useState<SecurityLevel>('ปกติ');
  const [urgencyLevel, setUrgencyLevel] = useState<UrgencyLevel>('ปกติ');
  const [archivalStage, setArchivalStage] = useState<ArchivalStage>('เก็บเมื่อเสร็จสิ้นการปฏิบัติ');
  const [retentionPolicy, setRetentionPolicy] = useState<RetentionPolicy>('10 ปี');

  const [selectedFiles, setSelectedFiles] = useState<UploadedFileItem[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Estimate next archive number for live preview
  const previewSeq = useMemo(() => {
    let maxNo = 0;
    existingDocs.forEach((doc) => {
      if (doc.registerType === registerType && doc.fiscalYearBE === fiscalYearBE) {
        const match = doc.registerNo.match(/(\d+)\s*\//);
        const n = match ? Number(match[1]) : 0;
        if (n > maxNo) maxNo = n;
      }
    });
    return maxNo + 1;
  }, [existingDocs, registerType, fiscalYearBE]);

  const previewRegNo = `${previewSeq}/${fiscalYearBE}`;
  const previewFolderPath = useMemo(
    () => buildDriveFolderPath(config, fiscalYearBE, registerType, defaultDepartment),
    [config, fiscalYearBE, registerType, defaultDepartment]
  );
  const previewFileName = useMemo(
    () =>
      buildStandardFileName(config, {
        fiscalYearBE,
        registerType,
        registerNo: `${String(previewSeq).padStart(3, '0')}/${fiscalYearBE}`,
        docNumber,
        docDate,
        department: defaultDepartment,
        subject: subject || 'ชื่อเรื่องเอกสาร',
        originalFileName: selectedFiles[0]?.name || 'document.pdf',
      }),
    [config, fiscalYearBE, registerType, previewSeq, docNumber, docDate, defaultDepartment, subject, selectedFiles]
  );

  const retentionMeta = RETENTION_META[retentionPolicy];

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;

    const remaining = MAX_FILES_PER_DOC - selectedFiles.length;
    if (remaining <= 0) {
      setErrorMsg(`แนบไฟล์ได้สูงสุด ${MAX_FILES_PER_DOC} ไฟล์ต่อ 1 รายการ`);
      e.target.value = '';
      return;
    }

    const toProcess = picked.slice(0, remaining);
    if (picked.length > remaining) {
      setErrorMsg(`เลือกเกินจำนวนสูงสุด ระบบรับเพิ่มได้อีก ${remaining} ไฟล์`);
    }

    const oversized = toProcess.find((f) => f.size > MAX_FILE_BYTES);
    if (oversized) {
      setErrorMsg(`ไฟล์ "${oversized.name}" มีขนาดเกิน 15 MB สำหรับการอัปโหลดผ่าน Apps Script Base64`);
      e.target.value = '';
      return;
    }

    const currentBytes = selectedFiles.reduce((sum, f) => sum + (f.sizeBytes || 0), 0);
    const addedBytes = toProcess.reduce((sum, f) => sum + f.size, 0);
    if (currentBytes + addedBytes > MAX_TOTAL_UPLOAD_BYTES) {
      setErrorMsg('ขนาดไฟล์รวมทั้งหมดเกิน 35 MB กรุณาแบ่งอัปโหลดหรือลดขนาดไฟล์ก่อนบันทึก');
      e.target.value = '';
      return;
    }

    Promise.all(
      toProcess.map(
        (file) =>
          new Promise<UploadedFileItem>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              resolve({
                name: file.name,
                mimeType: file.type || 'application/octet-stream',
                sizeBytes: file.size,
                base64Data: String(reader.result || ''),
              });
            };
            reader.onerror = () => reject(new Error(`ไม่สามารถอ่านไฟล์ ${file.name} ได้`));
            reader.readAsDataURL(file);
          })
      )
    )
      .then((loaded) => {
        setSelectedFiles((prev) => [...prev, ...loaded]);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ที่เลือกได้');
      })
      .finally(() => {
        e.target.value = '';
      });
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!subject.trim()) {
      setErrorMsg('กรุณาระบุชื่อเรื่องเอกสาร');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitDocument({
        registerType,
        fiscalYearBE,
        docNumber: docNumber.trim() || `${config.departmentCode}/${previewSeq}`,
        docDate,
        signerName: '',
        signerPosition: '',
        subject: subject.trim(),
        department: defaultDepartment,
        handlerName: '',
        actionNote: actionNote.trim(),
        securityLevel,
        urgencyLevel,
        archivalStage,
        retentionPolicy,
        file: selectedFiles[0] || undefined,
        files: selectedFiles.length > 0 ? selectedFiles : undefined,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'จัดเก็บเอกสารไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      {/* Main Form Column */}
      <div className="space-y-6 rounded border border-[#E2DDD3] bg-white p-6 lg:col-span-8">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            จัดเก็บเอกสารที่ลงนามแล้วภายในหน่วยงาน
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {isLiveMode
              ? 'เมื่อกดบันทึก ระบบจะเรียก Google Apps Script เพื่อออกเลขจัดเก็บ อัปโหลดไฟล์เข้า Google Drive และเพิ่มแถวใน Google Sheets'
              : 'ระบบจะออกเลขจัดเก็บและบันทึกตัวอย่างในเครื่อง (เชื่อม Apps Script เพื่ออัปโหลดเข้า Drive จริง)'}
          </p>
        </div>

        {/* Document Type Selector */}
        <div className="border-t border-[#E2DDD3] pt-5">
          <label className="block text-xs font-medium text-slate-600">ประเภทเอกสารภายใน</label>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(REGISTER_TYPE_META) as RegisterType[]).map((key) => {
              const meta = REGISTER_TYPE_META[key];
              const active = registerType === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRegisterType(key)}
                  className={`rounded border px-3 py-2 text-center text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#182B42] bg-[#182B42] text-white'
                      : 'border-[#D4CEC2] bg-white text-slate-700 hover:bg-[#FAF8F4]'
                  }`}
                >
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {REGISTER_TYPE_META[registerType].description} ({REGISTER_TYPE_META[registerType].regulationRef})
          </p>
        </div>

        {/* Numbering & Signed Date */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-600">เลขที่เอกสาร</label>
            <input
              type="text"
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
              placeholder="เช่น คำสั่งที่ 39/2569"
              className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#182B42] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">วันที่ลงนาม</label>
            <input
              type="date"
              value={docDate}
              onChange={(e) => setDocDate(e.target.value)}
              className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-[#182B42] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">ปี พ.ศ.</label>
            <input
              type="number"
              min={2550}
              max={2650}
              value={fiscalYearBE}
              onChange={(e) => setFiscalYearBE(Number(e.target.value) || config.fiscalYearBE)}
              className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-[#182B42] focus:outline-none"
            />
          </div>
        </div>

        {/* Subject */}
        <div>
          <label className="block text-xs font-medium text-slate-600">
            ชื่อเรื่อง <span className="text-red-700">*</span>
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="ระบุหัวข้อเรื่องเอกสารที่ได้รับการลงนามให้ชัดเจนเพื่อความสะดวกในการสืบค้น"
            className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#182B42] focus:outline-none"
          />
        </div>

        {/* Classifications */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600">ชั้นความลับ</label>
            <select
              value={securityLevel}
              onChange={(e) => setSecurityLevel(e.target.value as SecurityLevel)}
              className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#182B42] focus:outline-none"
            >
              <option value="ปกติ">ปกติ</option>
              <option value="ลับ">ลับ</option>
              <option value="ลับมาก">ลับมาก</option>
              <option value="ลับที่สุด">ลับที่สุด</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">ชั้นความเร็ว</label>
            <select
              value={urgencyLevel}
              onChange={(e) => setUrgencyLevel(e.target.value as UrgencyLevel)}
              className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#182B42] focus:outline-none"
            >
              <option value="ปกติ">ปกติ</option>
              <option value="ด่วน">ด่วน</option>
              <option value="ด่วนมาก">ด่วนมาก</option>
              <option value="ด่วนที่สุด">ด่วนที่สุด</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">ระยะการจัดเก็บ</label>
            <select
              value={archivalStage}
              onChange={(e) => setArchivalStage(e.target.value as ArchivalStage)}
              className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#182B42] focus:outline-none"
            >
              {ARCHIVAL_STAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">อายุการเก็บหนังสือ</label>
            <select
              value={retentionPolicy}
              onChange={(e) => setRetentionPolicy(e.target.value as RetentionPolicy)}
              className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#182B42] focus:outline-none"
            >
              <option value="ห้ามทำลาย">ห้ามทำลาย (ตลอดไป)</option>
              <option value="10 ปี">ไม่น้อยกว่า 10 ปี</option>
              <option value="5 ปี">ไม่น้อยกว่า 5 ปี</option>
              <option value="1 ปี">ไม่น้อยกว่า 1 ปี</option>
            </select>
          </div>
        </div>

        {/* Action Note */}
        <div>
          <label className="block text-xs font-medium text-slate-600">
            สรุปสาระสำคัญ / หมายเหตุการจัดเก็บ
          </label>
          <textarea
            rows={2}
            value={actionNote}
            onChange={(e) => setActionNote(e.target.value)}
            placeholder="เช่น เก็บต้นฉบับกระดาษไว้ที่ตู้เอกสาร 2 แฟ้มคำสั่ง หรือสรุปมติสำคัญ"
            className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#182B42] focus:outline-none"
          />
        </div>

        {/* Multi-page / File Picker */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-xs font-medium text-slate-600">
              แนบไฟล์สแกนฉบับที่ลงนามแล้ว (เลือกได้หลายไฟล์/หลายหน้า สูงสุด {MAX_FILES_PER_DOC} ไฟล์, ไฟล์ละไม่เกิน 15 MB)
            </label>
            {selectedFiles.length > 0 && (
              <span className="font-mono text-xs tabular-nums text-slate-500">
                เลือกแล้ว {selectedFiles.length} ไฟล์
              </span>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
            onChange={handleFileChange}
            className="hidden"
          />
          {selectedFiles.length === 0 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-1.5 flex w-full flex-col items-center justify-center rounded border border-dashed border-[#D4CEC2] bg-[#FAF8F4] px-4 py-6 text-center transition-colors hover:border-[#182B42] hover:bg-[#FAF8F4]"
            >
              <FileUp className="h-5 w-5 text-slate-500" />
              <span className="mt-2 text-sm font-medium text-slate-700">
                คลิกเพื่อเลือกไฟล์เอกสาร (รองรับเลือกหลายหน้าพร้อมกัน)
              </span>
              <span className="mt-0.5 text-xs text-slate-500">
                รองรับ PDF, JPG, PNG, DOC/XLS และเก็บหลายหน้าคั่นด้วย || เข้ากับชีต {config.sheetName || 'Newsletters'} อัตโนมัติ
              </span>
            </button>
          ) : (
            <div className="mt-1.5 space-y-2">
              {selectedFiles.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded border border-[#E2DDD3] bg-[#FAF8F4] px-3.5 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-[#182B42]">
                      หน้า {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">{item.name}</div>
                      <div className="text-xs tabular-nums text-slate-500">
                        {item.mimeType} · {formatBytes(item.sizeBytes)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(idx)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                    aria-label={`ลบไฟล์หน้า ${idx + 1}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {selectedFiles.length < MAX_FILES_PER_DOC && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded border border-dashed border-[#D4CEC2] bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-[#182B42] hover:text-[#182B42]"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  เพิ่มหน้า / แนบไฟล์เพิ่ม
                </button>
              )}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="rounded border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E2DDD3] pt-5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-[#D4CEC2] bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-[#FAF8F4]"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-[#182B42] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#101F31] disabled:opacity-50"
          >
            {submitting
              ? isLiveMode
                ? 'กำลังอัปโหลดขึ้น Google Drive...'
                : 'กำลังบันทึก...'
              : isLiveMode
                ? 'จัดเก็บและอัปโหลดขึ้น Google Drive'
                : 'บันทึกเข้าคลังเอกสาร'}
          </button>
        </div>
      </div>

      {/* Live Preview Sidebar */}
      <div className="space-y-5 lg:col-span-4">
        {/* Archive Label Preview Card */}
        <div className="rounded border border-[#E2DDD3] bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">ตัวอย่างป้ายจัดเก็บอัตโนมัติ</h3>
          <div className="mt-4 space-y-4">
            <div className="rounded-sm border border-[#D4CEC2] bg-[#FAF8F4] px-4 py-3 text-slate-800">
              <div className="text-center text-[11px] text-slate-500">
                ป้ายจัดเก็บเอกสารภายใน (แบบที่ 20)
              </div>
              <div className="mt-1 truncate text-center text-xs font-semibold text-slate-900">
                {config.organizationName || 'ชื่อหน่วยงาน'}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1 text-xs tabular-nums">
                <span className="text-slate-500">เลขจัดเก็บ:</span>
                <span className="font-mono font-semibold text-slate-900">{previewRegNo}</span>
                <span className="text-slate-500">วันที่ลงนาม:</span>
                <span>{formatThaiDate(docDate)}</span>
              </div>
            </div>

            <div
              className={`rounded-sm px-4 py-3 text-center ${
                retentionMeta.ink === 'red'
                  ? 'official-stamp-red bg-red-50/20'
                  : 'official-stamp-blue bg-blue-50/20'
              }`}
            >
              <div className="text-[11px] opacity-80">ตรากำหนดเก็บ (แบบที่ 73)</div>
              <div className="mt-1 text-lg font-bold">{retentionMeta.stampText(fiscalYearBE)}</div>
              <div className="mt-1 text-xs opacity-85">{retentionMeta.criteria}</div>
            </div>
          </div>
        </div>

        {/* Google Drive Path Preview */}
        <div className="rounded border border-[#E2DDD3] bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            พาธและชื่อไฟล์ปลายทางบน Google Drive
          </h3>
          <div className="mt-3 space-y-3 text-xs">
            <div>
              <div className="text-slate-500">
                {config.autoCreateFolders
                  ? 'โฟลเดอร์ปลายทาง (สร้างโฟลเดอร์ย่อยอัตโนมัติ)'
                  : 'โฟลเดอร์ปลายทาง (บันทึกตรงลง FOLDER_ID เดิม)'}
              </div>
              <div className="mt-1.5 flex items-start gap-2 rounded border border-[#E2DDD3] bg-[#FAF8F4] p-3 font-mono text-slate-800">
                <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#182B42]" />
                <span className="break-all">
                  {config.autoCreateFolders
                    ? previewFolderPath
                    : config.rootFolderId || previewFolderPath}
                </span>
              </div>
            </div>
            <div>
              <div className="text-slate-500">ชื่อไฟล์มาตรฐานที่จะบันทึก</div>
              <div className="mt-1.5 break-all rounded border border-[#E2DDD3] bg-[#FAF8F4] p-3 font-mono text-slate-900">
                {selectedFiles.length > 1
                  ? `${previewFileName} (+${selectedFiles.length - 1} หน้า)`
                  : previewFileName}
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
