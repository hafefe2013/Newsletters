import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { REGISTER_TYPE_META, RETENTION_META } from '../data/standards';
import { RegisterType, SarabanDocument } from '../types/document';
import { formatThaiDate } from '../utils/gasClient';

interface DocumentRegisterProps {
  documents: SarabanDocument[];
  isLiveMode: boolean;
  isSyncing: boolean;
  canEdit: boolean;
  onSyncFromGas: () => void;
  onPreviewDoc: (doc: SarabanDocument) => void;
  onEditDoc: (doc: SarabanDocument) => void;
  onGoCreate: () => void;
  onGoSettings: () => void;
}

const PAGE_SIZE = 20;

const FILTER_TABS: { id: 'all' | RegisterType; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'command', label: 'คำสั่ง' },
  { id: 'announcement', label: 'ประกาศ' },
  { id: 'memo', label: 'บันทึกข้อความ' },
  { id: 'general', label: 'เอกสารทั่วไป' },
];

const THAI_MONTHS: { value: string; label: string }[] = [
  { value: '1', label: 'มกราคม' },
  { value: '2', label: 'กุมภาพันธ์' },
  { value: '3', label: 'มีนาคม' },
  { value: '4', label: 'เมษายน' },
  { value: '5', label: 'พฤษภาคม' },
  { value: '6', label: 'มิถุนายน' },
  { value: '7', label: 'กรกฎาคม' },
  { value: '8', label: 'สิงหาคม' },
  { value: '9', label: 'กันยายน' },
  { value: '10', label: 'ตุลาคม' },
  { value: '11', label: 'พฤศจิกายน' },
  { value: '12', label: 'ธันวาคม' },
];

function getDocYearMonth(doc: SarabanDocument): { yearBE: number; month: number | null } {
  const match = (doc.docDate || '').match(/^(\d{4})-(\d{2})/);
  if (match) {
    return {
      yearBE: Number(match[1]) + 543,
      month: Number(match[2]),
    };
  }
  return {
    yearBE: doc.fiscalYearBE,
    month: null,
  };
}

function formatShortDocNumber(doc: SarabanDocument): string {
  const raw = (doc.docNumber || '').trim();
  if (!raw) return doc.registerNo;
  const cleaned = raw
    .replace(/^(?:เลขที่หนังสือ|ฉบับที่)\s*/, '')
    .replace(/\s*ประจำเดือน.*$/, '')
    .trim();
  return cleaned || doc.registerNo;
}

export function DocumentRegister({
  documents,
  isLiveMode,
  isSyncing,
  canEdit,
  onSyncFromGas,
  onPreviewDoc,
  onEditDoc,
  onGoCreate,
  onGoSettings,
}: DocumentRegisterProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | RegisterType>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showTrashed, setShowTrashed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, monthFilter, yearFilter, searchQuery, showTrashed]);

  const availableYearsBE = useMemo(() => {
    const years = new Set<number>();
    documents.forEach((doc) => {
      if (!showTrashed && doc.status === 'trashed') return;
      const { yearBE } = getDocYearMonth(doc);
      if (yearBE > 2400 && yearBE < 2800) {
        years.add(yearBE);
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [documents, showTrashed]);

  const tabCounts = useMemo(() => {
    const counts: Record<'all' | RegisterType, number> = {
      all: 0,
      command: 0,
      announcement: 0,
      memo: 0,
      general: 0,
    };
    documents.forEach((doc) => {
      if (!showTrashed && doc.status === 'trashed') return;
      const { yearBE, month } = getDocYearMonth(doc);
      if (yearFilter !== 'all' && yearBE !== Number(yearFilter)) return;
      if (monthFilter !== 'all' && month !== Number(monthFilter)) return;
      counts.all += 1;
      counts[doc.registerType] += 1;
    });
    return counts;
  }, [documents, showTrashed, yearFilter, monthFilter]);

  const visibleDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (!showTrashed && doc.status === 'trashed') return false;
      if (typeFilter !== 'all' && doc.registerType !== typeFilter) return false;
      const { yearBE, month } = getDocYearMonth(doc);
      if (yearFilter !== 'all' && yearBE !== Number(yearFilter)) return false;
      if (monthFilter !== 'all' && month !== Number(monthFilter)) return false;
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
  }, [
    documents,
    typeFilter,
    yearFilter,
    monthFilter,
    searchQuery,
    showTrashed,
  ]);

  const totalPages = Math.max(1, Math.ceil(visibleDocs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = visibleDocs.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, visibleDocs.length);
  const paginatedDocs = useMemo(
    () => visibleDocs.slice(startIndex, endIndex),
    [visibleDocs, startIndex, endIndex]
  );

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const items: (number | 'ellipsis-start' | 'ellipsis-end')[] = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) items.push('ellipsis-start');
    for (let p = start; p <= end; p++) items.push(p);
    if (end < totalPages - 1) items.push('ellipsis-end');
    items.push(totalPages);
    return items;
  }, [totalPages, safePage]);

  const handleChangePage = (page: number) => {
    const next = Math.max(1, Math.min(totalPages, page));
    if (next === safePage) return;
    setCurrentPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    yearFilter !== 'all' ||
    monthFilter !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setYearFilter('all');
    setMonthFilter('all');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-5">
      {/* Mode Callout (only shown in local setup preview) */}
      {!isLiveMode && canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#DDD5C5] bg-[#FAF8F4] px-5 py-3 text-[13px] text-[#3F4650]">
          <div>
            กำลังแสดงรายการเอกสารตัวอย่างในเครื่อง หากต้องการเชื่อม Google Drive และ Google Sheets จริง กรุณาติดตั้งโค้ด Apps Script แล้ววาง Web App URL
          </div>
          <button
            type="button"
            onClick={onGoSettings}
            className="shrink-0 whitespace-nowrap font-medium text-[#182B42] underline decoration-[#B8965A] underline-offset-4 hover:text-[#101F31]"
          >
            ตั้งค่าการเชื่อมต่อ
          </button>
        </div>
      )}

      {/* Official Archival Register Sheet */}
      <div className="overflow-hidden rounded border border-[#E2DDD3] bg-white shadow-[0_1px_2px_rgba(24,43,66,0.04)]">
        {/* Editorial Underline Tabs + Utility Actions */}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-[#E2DDD3] px-5 pt-2 sm:px-6">
          <div className="flex items-center gap-1 overflow-x-auto sm:gap-5" role="tablist">
            {FILTER_TABS.map((tab) => {
              const active = typeFilter === tab.id;
              const count = tabCounts[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`relative flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2 pb-3 pt-2.5 text-[13px] transition-colors sm:px-0 ${
                    active
                      ? 'font-semibold text-[#182B42]'
                      : 'font-medium text-[#6B727C] hover:text-[#182B42]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-[#8C6D3F]' : 'text-[#9AA0A8]'
                    }`}
                  >
                    {count}
                  </span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#182B42]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Filter Strip */}
        <div className="flex flex-wrap items-center gap-3 border-b border-[#E8E3DA] bg-[#FAF8F4] px-5 py-3 sm:px-6">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C877C]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาเลขจัดเก็บ, เลขที่หนังสือ, ชื่อเรื่อง..."
              className="h-9 w-full rounded border border-[#D8D2C6] bg-white pl-9 pr-3 text-[13px] leading-normal text-[#1A2029] placeholder:text-[#8E939A] focus:border-[#182B42] focus:outline-none"
            />
          </div>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="กรองตามเดือน"
            className="h-9 rounded border border-[#D8D2C6] bg-white px-3 text-xs leading-normal text-[#343B45] focus:border-[#182B42] focus:outline-none"
          >
            <option value="all">ทุกเดือน</option>
            {THAI_MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            aria-label="กรองตามปี พ.ศ."
            className="h-9 rounded border border-[#D8D2C6] bg-white px-3 text-xs leading-normal tabular-nums text-[#343B45] focus:border-[#182B42] focus:outline-none"
          >
            <option value="all">ทุกปี พ.ศ.</option>
            {availableYearsBE.map((y) => (
              <option key={y} value={String(y)}>
                พ.ศ. {y}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="whitespace-nowrap text-xs font-medium text-[#182B42] underline decoration-[#CFC6B4] underline-offset-4 hover:decoration-[#182B42]"
            >
              ล้างตัวกรอง
            </button>
          )}

          {canEdit && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs text-[#5A616B]">
              <input
                type="checkbox"
                checked={showTrashed}
                onChange={(e) => setShowTrashed(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#C8C1B4] text-[#182B42]"
              />
              แสดงถังขยะ
            </label>
          )}
        </div>

        {/* Register Table */}
        <div className="overflow-x-auto">
          {visibleDocs.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="font-doc text-base font-semibold text-[#182B42]">
                ไม่พบเอกสารที่ตรงกับเงื่อนไข
              </div>
              <p className="mt-1.5 max-w-md text-[13px] text-[#6B727C]">
                {canEdit
                  ? 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง หรือกดจัดเก็บเอกสารที่ลงนามแล้วฉบับใหม่'
                  : 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองเพื่อค้นหาเอกสารที่ต้องการ'}
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={onGoCreate}
                  className="mt-5 inline-flex items-center gap-1.5 rounded bg-[#182B42] px-4 py-2 text-xs font-medium text-[#FBF9F4] hover:bg-[#101F31]"
                >
                  <Plus className="h-4 w-4 text-[#D8BA80]" />
                  จัดเก็บเอกสารใหม่
                </button>
              )}
            </div>
          ) : (
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#FBF9F6] text-[11.5px] font-semibold tracking-wide text-[#6A6F78]">
                  <th className="min-w-[144px] whitespace-nowrap px-5 py-3 sm:px-6">เลขที่หนังสือ</th>
                  <th className="px-4 py-3">เรื่อง / เลขที่เอกสาร</th>
                  <th className="w-[128px] whitespace-nowrap px-4 py-3">วันที่ลงนาม</th>
                  <th className="w-[180px] whitespace-nowrap px-4 py-3">กำหนดจัดเก็บ</th>
                  <th className="w-[168px] whitespace-nowrap px-5 py-3 text-right sm:px-6">เอกสาร</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF]">
                {paginatedDocs.map((doc) => {
                  const typeMeta = REGISTER_TYPE_META[doc.registerType];
                  const retentionMeta = RETENTION_META[doc.retentionPolicy];
                  const isTrashed = doc.status === 'trashed';
                  const pageCount =
                    doc.pageCount || doc.pageUrls?.length || (doc.driveFileUrl ? 1 : 0);

                  return (
                    <tr
                      key={doc.id}
                      onClick={() => onPreviewDoc(doc)}
                      className={`group cursor-pointer transition-colors hover:bg-[#FAF8F4] ${
                        isTrashed ? 'opacity-55' : ''
                      }`}
                    >
                      <td className="whitespace-nowrap px-5 py-4 align-top sm:px-6">
                        <div className="font-mono text-[13.5px] font-semibold tabular-nums text-[#182B42]">
                          {formatShortDocNumber(doc)}
                        </div>
                        <div className="mt-1 text-[11.5px] text-[#6E747D]">
                          {typeMeta.shortLabel}
                          {doc.securityLevel !== 'ปกติ' && (
                            <>
                              <span className="mx-1 text-[#CFC9BE]">·</span>
                              <span className="font-medium text-[#991B1B]">{doc.securityLevel}</span>
                            </>
                          )}
                          {doc.urgencyLevel !== 'ปกติ' && (
                            <>
                              <span className="mx-1 text-[#CFC9BE]">·</span>
                              <span
                                className={
                                  doc.urgencyLevel === 'ด่วนที่สุด'
                                    ? 'font-medium text-[#991B1B]'
                                    : 'font-medium text-[#9A5B13]'
                                }
                              >
                                {doc.urgencyLevel}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="min-w-[300px] px-4 py-4 align-top">
                        <div
                          className={`font-doc text-[15px] font-semibold leading-6 text-[#1A2029] transition-colors group-hover:text-[#182B42] ${
                            isTrashed ? 'line-through' : ''
                          }`}
                        >
                          {doc.subject}
                        </div>
                        {doc.docNumber && (
                          <div className="mt-1 font-mono text-[12px] tabular-nums text-[#5A616B]">
                            {doc.docNumber}
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 align-top text-[13px] tabular-nums text-[#3C434D]">
                        {formatThaiDate(doc.docDate)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 align-top text-[12px]">
                        <div className="text-[#49505A]">{doc.archivalStage}</div>
                        <div
                          className={`mt-1 font-medium tabular-nums ${
                            retentionMeta.ink === 'red' ? 'text-[#991B1B]' : 'text-[#1E40AF]'
                          }`}
                        >
                          {retentionMeta.stampText(doc.fiscalYearBE)}
                        </div>
                      </td>

                      <td
                        className="whitespace-nowrap px-5 py-4 text-right align-top text-[12px] sm:px-6"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-2.5">
                          {pageCount > 1 && (
                            <span className="font-mono text-[11px] tabular-nums text-[#7A7E85]">
                              {pageCount} หน้า
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onPreviewDoc(doc)}
                            className="font-medium text-[#182B42] underline decoration-[#CFC6B4] underline-offset-4 transition-colors hover:decoration-[#182B42]"
                          >
                            ดูรายละเอียด
                          </button>
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => onEditDoc(doc)}
                              title="แก้ไขข้อมูลและไฟล์เอกสาร"
                              aria-label="แก้ไขข้อมูลและไฟล์เอกสาร"
                              className="inline-flex h-7 w-7 items-center justify-center rounded text-[#5A616B] transition-colors hover:bg-[#ECE8DF] hover:text-[#182B42]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          ) : doc.driveFileUrl ? (
                            <a
                              href={doc.driveFileUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="เปิดใน Google Drive"
                              className="inline-flex items-center text-[#7A7E85] transition-colors hover:text-[#182B42]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Quiet Editorial Footer + Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2DDD3] bg-[#FBF9F6] px-5 py-3 text-[11.5px] text-[#6E747D] sm:px-6">
          <span className="tabular-nums">
            {visibleDocs.length === 0
              ? 'แสดง 0 รายการ'
              : `แสดง ${startIndex + 1}–${endIndex} จาก ${visibleDocs.length} รายการ (หน้า ${safePage}/${totalPages})`}
          </span>

          {totalPages > 1 ? (
            <nav aria-label="เปลี่ยนหน้าเอกสาร" className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleChangePage(safePage - 1)}
                disabled={safePage === 1}
                className="inline-flex h-7 items-center gap-1 rounded border border-[#D4CEC2] bg-white px-2 text-xs font-medium text-[#3C434D] transition-colors hover:bg-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="หน้าก่อนหน้า"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                ก่อนหน้า
              </button>

              {pageNumbers.map((item) =>
                typeof item === 'number' ? (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleChangePage(item)}
                    aria-current={item === safePage ? 'page' : undefined}
                    className={`inline-flex h-7 min-w-[28px] items-center justify-center rounded border px-2 text-xs font-medium tabular-nums transition-colors ${
                      item === safePage
                        ? 'border-[#182B42] bg-[#182B42] text-[#FBF9F4]'
                        : 'border-[#D4CEC2] bg-white text-[#3C434D] hover:bg-[#FAF8F4]'
                    }`}
                  >
                    {item}
                  </button>
                ) : (
                  <span key={item} className="px-1 text-[#9AA0A8]">
                    …
                  </span>
                )
              )}

              <button
                type="button"
                onClick={() => handleChangePage(safePage + 1)}
                disabled={safePage === totalPages}
                className="inline-flex h-7 items-center gap-1 rounded border border-[#D4CEC2] bg-white px-2 text-xs font-medium text-[#3C434D] transition-colors hover:bg-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="หน้าถัดไป"
              >
                ถัดไป
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </nav>
          ) : (
            <span>
              {canEdit
                ? 'คลิกที่แถวเอกสารหรือ "ดูรายละเอียด" เพื่อเปิดดูและพิมพ์'
                : 'โหมดอ่านอย่างเดียว · คลิก "ดูรายละเอียด" เพื่อเปิดดูและพิมพ์เอกสาร'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
