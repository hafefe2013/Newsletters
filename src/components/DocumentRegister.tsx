import { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { REGISTER_TYPE_META, RETENTION_META } from '../data/standards';
import { RegisterType, RetentionPolicy, SarabanDocument } from '../types/document';
import { exportDocumentsToCsv, formatThaiDate } from '../utils/gasClient';

interface DocumentRegisterProps {
  documents: SarabanDocument[];
  isLiveMode: boolean;
  isSyncing: boolean;
  canEdit: boolean;
  onSyncFromGas: () => void;
  onPreviewDoc: (doc: SarabanDocument) => void;
  onGoCreate: () => void;
  onGoSettings: () => void;
}

const FILTER_TABS: { id: 'all' | RegisterType; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'command', label: 'คำสั่ง' },
  { id: 'announcement', label: 'ประกาศ' },
  { id: 'memo', label: 'บันทึกข้อความ' },
  { id: 'general', label: 'เอกสารทั่วไป' },
];

export function DocumentRegister({
  documents,
  isLiveMode,
  isSyncing,
  canEdit,
  onSyncFromGas,
  onPreviewDoc,
  onGoCreate,
  onGoSettings,
}: DocumentRegisterProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | RegisterType>('all');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [retentionFilter, setRetentionFilter] = useState<'all' | RetentionPolicy>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showTrashed, setShowTrashed] = useState(false);

  const visibleDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (!showTrashed && doc.status === 'trashed') return false;
      if (typeFilter !== 'all' && doc.registerType !== typeFilter) return false;
      if (stageFilter !== 'all' && doc.archivalStage !== stageFilter) return false;
      if (retentionFilter !== 'all' && doc.retentionPolicy !== retentionFilter) return false;
      if (!q) return true;
      return (
        doc.registerNo.toLowerCase().includes(q) ||
        doc.docNumber.toLowerCase().includes(q) ||
        doc.subject.toLowerCase().includes(q) ||
        doc.signerName.toLowerCase().includes(q) ||
        doc.signerPosition.toLowerCase().includes(q) ||
        doc.department.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q)
      );
    });
  }, [documents, typeFilter, stageFilter, retentionFilter, searchQuery, showTrashed]);

  return (
    <div className="space-y-6">
      {/* Mode Callout */}
      {!isLiveMode && canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-3.5 text-sm text-slate-700">
          <div>
            กำลังแสดงข้อมูลเอกสารลงนามตัวอย่างในเครื่อง เพื่อให้ทดลองจัดเก็บและออกแบบโครงสร้างโฟลเดอร์ได้ทันที
            หากต้องการเชื่อม Google Drive และ Google Sheets จริง กรุณาติดตั้งโค้ด Apps Script แล้ววาง Web App URL
          </div>
          <button
            type="button"
            onClick={onGoSettings}
            className="shrink-0 whitespace-nowrap font-medium text-[#1E3A5F] hover:underline"
          >
            ตั้งค่าการเชื่อมต่อ
          </button>
        </div>
      )}

      {/* Register Table Surface */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {/* Segmented Type Filter Tabs + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  typeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {isLiveMode && (
              <button
                type="button"
                onClick={onSyncFromGas}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                ดึงข้อมูลล่าสุด
              </button>
            )}
            <button
              type="button"
              onClick={() => exportDocumentsToCsv(visibleDocs)}
              disabled={visibleDocs.length === 0}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              ดาวน์โหลด CSV
            </button>
          </div>
        </div>

        {/* Search & Secondary Filters */}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/50 px-5 py-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาเลขจัดเก็บ, เลขที่เอกสาร, เรื่อง, ผู้ลงนาม, กลุ่มงาน, ชื่อไฟล์..."
              className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm leading-normal text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="กรองตามระยะการจัดเก็บ"
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-xs leading-normal text-slate-700 focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="all">ทุกระยะการจัดเก็บ</option>
            <option value="เก็บระหว่างปฏิบัติ">เก็บระหว่างปฏิบัติ</option>
            <option value="เก็บไว้เพื่อใช้ในการตรวจสอบ">เก็บเพื่อใช้ตรวจสอบ</option>
            <option value="เก็บเมื่อเสร็จสิ้นการปฏิบัติ">เก็บเมื่อเสร็จสิ้น</option>
          </select>

          <select
            value={retentionFilter}
            onChange={(e) => setRetentionFilter(e.target.value as 'all' | RetentionPolicy)}
            aria-label="กรองตามอายุการเก็บ"
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-xs leading-normal text-slate-700 focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="all">ทุกอายุการเก็บ</option>
            <option value="ห้ามทำลาย">ห้ามทำลาย (ตลอดไป)</option>
            <option value="10 ปี">เก็บ 10 ปี</option>
            <option value="5 ปี">เก็บ 5 ปี</option>
            <option value="1 ปี">เก็บ 1 ปี</option>
          </select>

          {canEdit && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs text-slate-600">
              <input
                type="checkbox"
                checked={showTrashed}
                onChange={(e) => setShowTrashed(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#1E3A5F]"
              />
              แสดงรายการในถังขยะ
            </label>
          )}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          {visibleDocs.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="text-base font-medium text-slate-900">
                ไม่พบเอกสารที่ตรงกับเงื่อนไข
              </div>
              <p className="mt-1.5 max-w-md text-sm text-slate-500">
                {canEdit
                  ? 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง หรือกดจัดเก็บเอกสารที่ลงนามแล้วฉบับใหม่'
                  : 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองเพื่อค้นหาเอกสารที่ต้องการ'}
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={onGoCreate}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#162C49]"
                >
                  <Plus className="h-4 w-4" />
                  จัดเก็บเอกสารใหม่
                </button>
              )}
            </div>
          ) : (
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="whitespace-nowrap px-5 py-3">เลขจัดเก็บ / ประเภท</th>
                  <th className="whitespace-nowrap px-4 py-3">เลขที่เอกสาร</th>
                  <th className="px-4 py-3">เรื่อง และผู้ลงนาม</th>
                  <th className="whitespace-nowrap px-4 py-3">วันที่ลงนาม</th>
                  <th className="whitespace-nowrap px-4 py-3">กลุ่มงาน</th>
                  <th className="whitespace-nowrap px-4 py-3">ระยะจัดเก็บ / อายุ</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">ไฟล์</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleDocs.map((doc) => {
                  const typeMeta = REGISTER_TYPE_META[doc.registerType];
                  const retentionMeta = RETENTION_META[doc.retentionPolicy];
                  const isTrashed = doc.status === 'trashed';

                  return (
                    <tr
                      key={doc.id}
                      onClick={() => onPreviewDoc(doc)}
                      className={`cursor-pointer transition-colors hover:bg-slate-50 ${
                        isTrashed ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 align-top">
                        <div className="font-mono font-semibold tabular-nums text-slate-900">
                          {doc.registerNo}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {typeMeta.shortLabel}
                          {doc.securityLevel !== 'ปกติ' && (
                            <>
                              <span className="mx-1 text-slate-300">·</span>
                              <span className="font-medium text-red-700">{doc.securityLevel}</span>
                            </>
                          )}
                          {doc.urgencyLevel !== 'ปกติ' && (
                            <>
                              <span className="mx-1 text-slate-300">·</span>
                              <span
                                className={
                                  doc.urgencyLevel === 'ด่วนที่สุด'
                                    ? 'font-medium text-red-700'
                                    : 'font-medium text-amber-700'
                                }
                              >
                                {doc.urgencyLevel}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="max-w-[210px] px-4 py-3.5 align-top font-mono text-xs leading-relaxed tabular-nums text-slate-700">
                        {doc.docNumber}
                      </td>

                      <td className="min-w-[260px] max-w-md px-4 py-3.5 align-top">
                        <div className={`font-medium leading-relaxed text-slate-900 ${isTrashed ? 'line-through' : ''}`}>
                          {doc.subject}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-500">
                          ผู้ลงนาม {doc.signerName || '-'}
                          {doc.signerPosition ? (
                            <>
                              <span className="mx-1.5 text-slate-300">·</span>
                              {doc.signerPosition}
                            </>
                          ) : null}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs tabular-nums text-slate-700">
                        {formatThaiDate(doc.docDate)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs text-slate-700">
                        {doc.department}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs">
                        <div className="text-slate-800">{doc.archivalStage}</div>
                        <div
                          className={`mt-0.5 font-medium tabular-nums ${
                            retentionMeta.ink === 'red' ? 'text-red-700' : 'text-blue-700'
                          }`}
                        >
                          {retentionMeta.stampText(doc.fiscalYearBE)}
                        </div>
                      </td>

                      <td
                        className="whitespace-nowrap px-5 py-3.5 text-right align-top text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onPreviewDoc(doc)}
                            className="font-medium text-[#1E3A5F] hover:underline"
                          >
                            ดูรายละเอียด
                          </button>
                          {doc.driveFileUrl && (
                            <a
                              href={doc.driveFileUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="เปิดใน Google Drive"
                              className="inline-flex items-center text-slate-500 hover:text-[#1E3A5F]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Clean footer summary count */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
          <span className="tabular-nums">
            แสดง {visibleDocs.length} จาก {documents.length} รายการ
          </span>
          <span>
            {canEdit
              ? 'คลิกที่แถวเอกสารหรือปุ่ม "ดูรายละเอียด" เพื่อเปิดดู/พิมพ์เอกสารเต็มจอ'
              : 'โหมดอ่านอย่างเดียว · คลิก "ดูรายละเอียด" เพื่อเปิดดูและพิมพ์เอกสาร'}
          </span>
        </div>
      </div>
    </div>
  );
}
