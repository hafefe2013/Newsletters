import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { ExternalLink, FileUp, RotateCcw, Trash2, X } from 'lucide-react';
import { ARCHIVAL_STAGE_OPTIONS, REGISTER_TYPE_META } from '../data/standards';
import {
  ArchivalStage,
  RegisterType,
  RetentionPolicy,
  SarabanDocument,
  SecurityLevel,
  UpdateDocumentInput,
  UploadedFileItem,
  UrgencyLevel,
} from '../types/document';
import { extractDriveFileIdFromUrl } from '../utils/fileCache';
import { formatBytes, isSafeHttpUrl } from '../utils/gasClient';

interface DocumentEditModalProps {
  doc: SarabanDocument | null;
  isLiveMode: boolean;
  onClose: () => void;
  onSave: (input: UpdateDocumentInput) => Promise<void>;
}

interface ExistingPageItem {
  url: string;
  driveFileId: string;
  removed: boolean;
}

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_TOTAL_UPLOAD_BYTES = 35 * 1024 * 1024;
const MAX_FILES_PER_DOC = 30;

export function DocumentEditModal({ doc, isLiveMode, onClose, onSave }: DocumentEditModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [registerType, setRegisterType] = useState<RegisterType>('general');
  const [fiscalYearBE, setFiscalYearBE] = useState<number>(2569);
  const [docNumber, setDocNumber] = useState('');
  const [docDate, setDocDate] = useState('');
  const [subject, setSubject] = useState('');
  const [securityLevel, setSecurityLevel] = useState<SecurityLevel>('ปกติ');
  const [urgencyLevel, setUrgencyLevel] = useState<UrgencyLevel>('ปกติ');
  const [archivalStage, setArchivalStage] = useState<ArchivalStage>('เก็บเมื่อเสร็จสิ้นการปฏิบัติ');
  const [retentionPolicy, setRetentionPolicy] = useState<RetentionPolicy>('10 ปี');
  const [actionNote, setActionNote] = useState('');

  const [fileMode, setFileMode] = useState<'append' | 'replace'>('append');
  const [existingPages, setExistingPages] = useState<ExistingPageItem[]>([]);
  const [newFiles, setNewFiles] = useState<UploadedFileItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!doc) return;

    setRegisterType(doc.registerType);
    setFiscalYearBE(doc.fiscalYearBE || 2569);
    setDocNumber(doc.docNumber || '');
    setDocDate((doc.docDate || '').slice(0, 10));
    setSubject(doc.subject || '');
    setSecurityLevel(doc.securityLevel || 'ปกติ');
    setUrgencyLevel(doc.urgencyLevel || 'ปกติ');
    setArchivalStage(doc.archivalStage || 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ');
    setRetentionPolicy(doc.retentionPolicy || '10 ปี');
    setActionNote(doc.actionNote || '');
    setFileMode('append');
    setNewFiles([]);
    setErrorMsg('');

    const urls =
      doc.pageUrls && doc.pageUrls.length > 0
        ? doc.pageUrls
        : doc.driveFileUrl
          ? [doc.driveFileUrl]
          : [];
    const ids =
      doc.driveFileIds && doc.driveFileIds.length > 0
        ? doc.driveFileIds
        : doc.driveFileId
          ? [doc.driveFileId]
          : [];
    const count = Math.max(urls.length, ids.length);
    const items: ExistingPageItem[] = [];
    for (let i = 0; i < count; i++) {
      items.push({
        url: urls[i] || '',
        driveFileId: ids[i] || '',
        removed: false,
      });
    }
    setExistingPages(items);
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [doc, saving, onClose]);

  if (!doc) return null;

  const keptExisting = existingPages.filter((p) => !p.removed);
  const removedExistingIds = existingPages
    .filter((p) => p.removed && p.driveFileId)
    .map((p) => p.driveFileId);

  const handleToggleExisting = (index: number) => {
    setExistingPages((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, removed: !item.removed } : item))
    );
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;

    const currentCount = fileMode === 'append' ? keptExisting.length + newFiles.length : newFiles.length;
    const remaining = MAX_FILES_PER_DOC - currentCount;
    if (remaining <= 0) {
      setErrorMsg(`รวมทั้งหมดได้สูงสุด ${MAX_FILES_PER_DOC} ไฟล์ต่อ 1 เรื่อง`);
      e.target.value = '';
      return;
    }

    const toProcess = picked.slice(0, remaining);
    if (picked.length > remaining) {
      setErrorMsg(`เลือกเกินจำนวนสูงสุด ระบบรับเพิ่มได้อีก ${remaining} ไฟล์`);
    }

    const oversized = toProcess.find((f) => f.size > MAX_FILE_BYTES);
    if (oversized) {
      setErrorMsg(`ไฟล์ "${oversized.name}" มีขนาดเกิน 15 MB สำหรับการอัปโหลดผ่าน Apps Script`);
      e.target.value = '';
      return;
    }

    const existingNewBytes = newFiles.reduce((sum, f) => sum + (f.sizeBytes || 0), 0);
    const addedBytes = toProcess.reduce((sum, f) => sum + f.size, 0);
    if (existingNewBytes + addedBytes > MAX_TOTAL_UPLOAD_BYTES) {
      setErrorMsg('ขนาดไฟล์ใหม่รวมทั้งหมดเกิน 35 MB กรุณาแบ่งอัปโหลดหรือลดขนาดไฟล์ก่อนบันทึก');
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
      .then((loaded) => setNewFiles((prev) => [...prev, ...loaded]))
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ได้'))
      .finally(() => {
        e.target.value = '';
      });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!subject.trim()) {
      setErrorMsg('กรุณาระบุชื่อเรื่องเอกสาร');
      return;
    }
    if (fileMode === 'replace' && newFiles.length === 0) {
      setErrorMsg('กรุณาเลือกไฟล์เอกสารใหม่ที่ต้องการนำมาเปลี่ยนแทน');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: doc.id,
        registerType,
        fiscalYearBE,
        docNumber: docNumber.trim(),
        docDate,
        subject: subject.trim(),
        department: doc.department || 'ทั่วไป',
        actionNote: actionNote.trim(),
        securityLevel,
        urgencyLevel,
        archivalStage,
        retentionPolicy,
        fileMode,
        keepPageUrls: keptExisting.map((p) => {
          if (p.url) return p.url;
          return p.driveFileId ? `https://drive.google.com/file/d/${p.driveFileId}/view` : '';
        }),
        keepDriveFileIds: keptExisting.map(
          (p) => p.driveFileId || extractDriveFileIdFromUrl(p.url) || ''
        ),
        removedDriveFileIds:
          fileMode === 'replace'
            ? existingPages
                .map((p) => p.driveFileId || extractDriveFileIdFromUrl(p.url) || '')
                .filter(Boolean)
            : removedExistingIds,
        newFiles,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'บันทึกการแก้ไขไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2B]/60 p-3 backdrop-blur-[1px] sm:p-6"
      onClick={() => {
        if (!saving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`แก้ไขเอกสาร ${doc.registerNo}`}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded border border-[#D8D2C6] bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2DDD3] bg-[#FAF8F4] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#646B75]">
              <span>แก้ไขข้อมูลเอกสาร</span>
              <span aria-hidden="true" className="text-[#CFC9BE]">·</span>
              <span className="font-mono font-semibold tabular-nums text-[#182B42]">
                {doc.registerNo}
              </span>
            </div>
            <h2 className="mt-0.5 truncate text-[16px] font-bold text-[#182B42]">
              {doc.subject}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-[#6B727C] hover:bg-[#ECE8DF] hover:text-[#182B42] disabled:opacity-40"
            aria-label="ปิดหน้าต่างแก้ไข"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Document Type */}
          <div>
            <label className="block text-xs font-medium text-[#525862]">ประเภทเอกสารภายใน</label>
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
                        ? 'border-[#182B42] bg-[#182B42] text-[#FBF9F4]'
                        : 'border-[#D4CEC2] bg-white text-[#343B45] hover:bg-[#FAF8F4]'
                    }`}
                  >
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Number / Date / Year */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#525862]">เลขที่เอกสาร</label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder="เช่น กห 0490.2/1051"
                className="mt-1.5 h-10 w-full rounded border border-[#D4CEC2] bg-white px-3 font-mono text-sm text-[#1A2029] focus:border-[#182B42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#525862]">วันที่ลงนาม</label>
              <input
                type="date"
                value={docDate}
                onChange={(e) => setDocDate(e.target.value)}
                className="mt-1.5 h-10 w-full rounded border border-[#D4CEC2] bg-white px-3 text-sm tabular-nums text-[#1A2029] focus:border-[#182B42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#525862]">ปี พ.ศ.</label>
              <input
                type="number"
                min={2550}
                max={2650}
                value={fiscalYearBE}
                onChange={(e) => setFiscalYearBE(Number(e.target.value) || doc.fiscalYearBE)}
                className="mt-1.5 h-10 w-full rounded border border-[#D4CEC2] bg-white px-3 font-mono text-sm tabular-nums text-[#1A2029] focus:border-[#182B42] focus:outline-none"
              />
            </div>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs font-medium text-[#525862]">
              ชื่อเรื่อง <span className="text-[#991B1B]">*</span>
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1.5 h-10 w-full rounded border border-[#D4CEC2] bg-white px-3 text-sm text-[#1A2029] focus:border-[#182B42] focus:outline-none"
            />
          </div>

          {/* Classifications */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-[#525862]">ชั้นความลับ</label>
              <select
                value={securityLevel}
                onChange={(e) => setSecurityLevel(e.target.value as SecurityLevel)}
                className="mt-1.5 h-10 w-full rounded border border-[#D4CEC2] bg-white px-3 text-sm leading-normal text-[#1A2029] focus:border-[#182B42] focus:outline-none"
              >
                <option value="ปกติ">ปกติ</option>
                <option value="ลับ">ลับ</option>
                <option value="ลับมาก">ลับมาก</option>
                <option value="ลับที่สุด">ลับที่สุด</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#525862]">ชั้นความเร็ว</label>
              <select
                value={urgencyLevel}
                onChange={(e) => setUrgencyLevel(e.target.value as UrgencyLevel)}
                className="mt-1.5 h-10 w-full rounded border border-[#D4CEC2] bg-white px-3 text-sm leading-normal text-[#1A2029] focus:border-[#182B42] focus:outline-none"
              >
                <option value="ปกติ">ปกติ</option>
                <option value="ด่วน">ด่วน</option>
                <option value="ด่วนมาก">ด่วนมาก</option>
                <option value="ด่วนที่สุด">ด่วนที่สุด</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#525862]">ระยะการจัดเก็บ</label>
              <select
                value={archivalStage}
                onChange={(e) => setArchivalStage(e.target.value as ArchivalStage)}
                className="mt-1.5 h-10 w-full rounded border border-[#D4CEC2] bg-white px-3 text-sm leading-normal text-[#1A2029] focus:border-[#182B42] focus:outline-none"
              >
                {ARCHIVAL_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#525862]">อายุการเก็บ</label>
              <select
                value={retentionPolicy}
                onChange={(e) => setRetentionPolicy(e.target.value as RetentionPolicy)}
                className="mt-1.5 h-10 w-full rounded border border-[#D4CEC2] bg-white px-3 text-sm leading-normal text-[#1A2029] focus:border-[#182B42] focus:outline-none"
              >
                <option value="ห้ามทำลาย">ห้ามทำลาย (ตลอดไป)</option>
                <option value="10 ปี">ไม่น้อยกว่า 10 ปี</option>
                <option value="5 ปี">ไม่น้อยกว่า 5 ปี</option>
                <option value="1 ปี">ไม่น้อยกว่า 1 ปี</option>
              </select>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-medium text-[#525862]">
              สรุปสาระสำคัญ / หมายเหตุการจัดเก็บ
            </label>
            <textarea
              rows={2}
              value={actionNote}
              onChange={(e) => setActionNote(e.target.value)}
              className="mt-1.5 w-full rounded border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-[#1A2029] focus:border-[#182B42] focus:outline-none"
            />
          </div>

          {/* File Management */}
          <div className="border-t border-[#ECE8DF] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#182B42]">จัดการไฟล์เอกสาร</label>
              <div className="inline-flex rounded border border-[#D4CEC2] bg-[#FAF8F4] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setFileMode('append')}
                  className={`rounded px-3 py-1 font-medium transition-colors ${
                    fileMode === 'append'
                      ? 'bg-[#182B42] text-white'
                      : 'text-[#525862] hover:text-[#182B42]'
                  }`}
                >
                  เพิ่มเอกสารในเรื่องเดียวกัน
                </button>
                <button
                  type="button"
                  onClick={() => setFileMode('replace')}
                  className={`rounded px-3 py-1 font-medium transition-colors ${
                    fileMode === 'replace'
                      ? 'bg-[#182B42] text-white'
                      : 'text-[#525862] hover:text-[#182B42]'
                  }`}
                >
                  เปลี่ยนเอกสารใหม่ทั้งหมด
                </button>
              </div>
            </div>

            {fileMode === 'append' && existingPages.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <div className="text-[11.5px] text-[#646B75]">
                  ไฟล์เดิมที่มีอยู่ ({keptExisting.length} หน้าคงไว้
                  {removedExistingIds.length > 0 ? `, นำออก ${removedExistingIds.length} หน้า` : ''})
                </div>
                {existingPages.map((page, idx) => (
                  <div
                    key={`${page.driveFileId || page.url}-${idx}`}
                    className={`flex items-center justify-between gap-3 rounded border px-3.5 py-2 text-xs ${
                      page.removed
                        ? 'border-[#E6C5C5] bg-[#FDF3F3] text-[#8B1E1E] line-through opacity-80'
                        : 'border-[#E2DDD3] bg-[#FAF8F4] text-[#1A2029]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="shrink-0 font-mono font-medium tabular-nums">
                        หน้า {idx + 1}
                      </span>
                      {isSafeHttpUrl(page.url) ? (
                        <a
                          href={page.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-w-0 items-center gap-1 truncate text-[#182B42] hover:underline"
                        >
                          <span className="truncate font-mono text-[11px]">
                            {page.driveFileId || page.url}
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="truncate font-mono text-[11px]">
                          {page.driveFileId || 'ไฟล์เอกสาร'}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleExisting(idx)}
                      className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[11px] font-medium hover:bg-white"
                    >
                      {page.removed ? (
                        <>
                          <RotateCcw className="h-3 w-3" />
                          ยกเลิกนำออก
                        </>
                      ) : (
                        <>
                          <Trash2 className="h-3 w-3 text-[#991B1B]" />
                          <span className="text-[#991B1B]">นำออก</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {fileMode === 'replace' && existingPages.length > 0 && (
              <div className="mt-3 rounded border border-[#E5D4B3] bg-[#FBF6EC] px-3.5 py-2.5 text-xs text-[#6B4F1D]">
                ไฟล์เดิมทั้งหมด {existingPages.length} ไฟล์จะถูกย้ายลงถังขยะ Google Drive และแทนที่ด้วยไฟล์ใหม่ที่คุณเลือกด้านล่างเมื่อกดบันทึก
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="mt-3 space-y-2">
              {newFiles.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded border border-[#C5D8C9] bg-[#F1F7F2] px-3.5 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="mr-2 font-mono font-semibold text-[#1E4D2B]">
                      {fileMode === 'append'
                        ? `+ หน้า ${keptExisting.length + idx + 1}`
                        : `ใหม่หน้า ${idx + 1}`}
                    </span>
                    <span className="font-medium text-[#1A2029]">{item.name}</span>
                    <span className="ml-2 tabular-nums text-[#525862]">
                      ({formatBytes(item.sizeBytes)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#525862] hover:bg-white hover:text-[#991B1B]"
                    aria-label="ลบไฟล์ที่เพิ่ม"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded border border-dashed border-[#C9C1B3] bg-[#FAF8F4] px-4 py-3 text-xs font-medium text-[#182B42] transition-colors hover:border-[#182B42] hover:bg-white"
              >
                <FileUp className="h-4 w-4" />
                {fileMode === 'append'
                  ? 'เลือกไฟล์เพื่อเพิ่มในเรื่องเดียวกัน (เลือกได้หลายหน้า)'
                  : 'เลือกไฟล์เอกสารใหม่ที่จะนำมาเปลี่ยนแทน'}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded border border-[#E6C5C5] bg-[#FDF3F3] px-3.5 py-2.5 text-xs font-medium text-[#8B1E1E]">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E2DDD3] bg-[#FAF8F4] px-6 py-3.5">
          <div className="text-[11.5px] text-[#646B75]">
            {isLiveMode
              ? 'การเปลี่ยนแปลงจะบันทึกลง Google Sheets และ Google Drive จริง'
              : 'โหมดตัวอย่าง: บันทึกไว้ในเบราว์เซอร์เครื่องนี้'}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded border border-[#D4CEC2] bg-white px-4 py-2 text-xs font-medium text-[#343B45] hover:bg-[#F4F2ED] disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded bg-[#182B42] px-5 py-2 text-xs font-medium text-[#FBF9F4] hover:bg-[#101F31] disabled:opacity-50"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
