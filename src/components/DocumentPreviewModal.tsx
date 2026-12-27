import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { REGISTER_TYPE_META, RETENTION_META } from '../data/standards';
import { SarabanDocument } from '../types/document';
import {
  CachedFileRecord,
  dataUrlToBlobUrl,
  extractDriveFileId,
  extractDriveFileIdFromUrl,
  getLocalDocumentFiles,
} from '../utils/fileCache';
import { formatBytes, formatThaiDate, isSafeHttpUrl } from '../utils/gasClient';

interface DocumentPreviewModalProps {
  doc: SarabanDocument | null;
  organizationName: string;
  isLiveMode?: boolean;
  onClose: () => void;
  onDelete?: (id: string) => Promise<void>;
}

interface ResolvedPage {
  key: string;
  label: string;
  kind: 'local' | 'remote_image' | 'remote_drive';
  localFile?: CachedFileRecord;
  blobUrl?: string | null;
  remoteUrl?: string;
  driveFileId?: string | null;
  driveEmbedUrl?: string | null;
}

export function DocumentPreviewModal({
  doc,
  organizationName,
  isLiveMode,
  onClose,
  onDelete,
}: DocumentPreviewModalProps) {
  const [localFiles, setLocalFiles] = useState<CachedFileRecord[]>([]);
  const [blobUrls, setBlobUrls] = useState<(string | null)[]>([]);
  const [loadingFile, setLoadingFile] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [failedImageKeys, setFailedImageKeys] = useState<Record<string, boolean>>({});
  const [confirmTrash, setConfirmTrash] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const pdfIframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    let active = true;
    const createdUrls: string[] = [];

    const load = async () => {
      if (!doc) {
        setLocalFiles([]);
        setBlobUrls([]);
        setPageIndex(0);
        setFailedImageKeys({});
        setConfirmTrash(false);
        return;
      }

      setPageIndex(0);
      setFailedImageKeys({});
      setConfirmTrash(false);
      setLoadingFile(true);

      try {
        const cachedList = await getLocalDocumentFiles(doc.id);
        if (!active) return;

        const urls = cachedList.map((item) => {
          const url = item.dataUrl
            ? dataUrlToBlobUrl(item.dataUrl, item.mimeType || doc.mimeType)
            : null;
          if (url) createdUrls.push(url);
          return url;
        });

        setLocalFiles(cachedList);
        setBlobUrls(urls);
      } finally {
        if (active) setLoadingFile(false);
      }
    };

    void load();

    return () => {
      active = false;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doc, onClose]);

  const pages = useMemo<ResolvedPage[]>(() => {
    if (!doc) return [];

    if (localFiles.length > 0) {
      return localFiles.map((file, idx) => ({
        key: `local-${file.id}-${idx}`,
        label: file.name || `หน้า ${idx + 1}`,
        kind: 'local',
        localFile: file,
        blobUrl: blobUrls[idx] || null,
      }));
    }

    const remoteUrls = (doc.pageUrls || []).filter((u) => u && u.trim());
    const driveIds = (doc.driveFileIds || []).filter((id) => id && id.trim());

    if (remoteUrls.length > 0) {
      return remoteUrls
        .map((url) => url.trim())
        .filter((trimmed) => isSafeHttpUrl(trimmed))
        .map((trimmed, idx) => {
          const inferredId = driveIds[idx] || extractDriveFileIdFromUrl(trimmed);
          const isLh3Image =
            trimmed.includes('lh3.googleusercontent.com') ||
            /\.(png|jpe?g|webp|gif)(\?|$)/i.test(trimmed);
          const driveEmbedUrl = inferredId
            ? `https://drive.google.com/file/d/${inferredId}/preview`
            : trimmed.includes('drive.google.com')
              ? trimmed.replace(/\/view(\?.*)?$/, '/preview')
              : null;

          return {
            key: `remote-${idx}-${inferredId || trimmed}`,
            label: `หน้า ${idx + 1}`,
            kind: isLh3Image ? 'remote_image' : 'remote_drive',
            remoteUrl: trimmed,
            driveFileId: inferredId,
            driveEmbedUrl: driveEmbedUrl && isSafeHttpUrl(driveEmbedUrl) ? driveEmbedUrl : null,
          };
        });
    }

    const singleDriveId = extractDriveFileId(doc);
    if (singleDriveId) {
      return [
        {
          key: `single-drive-${singleDriveId}`,
          label: doc.fileName || 'หน้า 1',
          kind: 'remote_drive',
          remoteUrl: doc.driveFileUrl,
          driveFileId: singleDriveId,
          driveEmbedUrl: `https://drive.google.com/file/d/${singleDriveId}/preview`,
        },
      ];
    }

    return [];
  }, [doc, localFiles, blobUrls]);

  if (!doc) return null;

  const safeIndex = pages.length > 0 ? Math.min(pageIndex, pages.length - 1) : 0;
  const activePage = pages[safeIndex] || null;
  const totalPages = pages.length;

  const effectiveMime = activePage?.localFile?.mimeType || doc.mimeType || 'application/pdf';
  const isPdf = effectiveMime.toLowerCase().includes('pdf');
  const isImage = effectiveMime.toLowerCase().startsWith('image/');
  const typeMeta = REGISTER_TYPE_META[doc.registerType];
  const retentionMeta = RETENTION_META[doc.retentionPolicy];
  const stampLabel = retentionMeta.stampText(doc.fiscalYearBE);

  const candidateOpenUrl =
    activePage?.driveFileId
      ? `https://drive.google.com/file/d/${activePage.driveFileId}/view`
      : activePage?.remoteUrl || doc.driveFileUrl || '';
  const openDriveUrl = isSafeHttpUrl(candidateOpenUrl) ? candidateOpenUrl : null;

  const handleDownloadLocal = () => {
    const file = activePage?.localFile;
    if (!file?.dataUrl) return;
    const link = document.createElement('a');
    link.href = file.dataUrl;
    link.download = file.name || doc.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintImage = (src: string) => {
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    frame.srcdoc =
      '<!doctype html><html><head><title>Print</title>' +
      '<style>@page{margin:10mm;}body{margin:0;display:flex;justify-content:center;align-items:flex-start;}img{max-width:100%;max-height:100vh;object-fit:contain;}</style>' +
      '</head><body></body></html>';

    frame.onload = () => {
      const frameDoc = frame.contentDocument || frame.contentWindow?.document;
      if (!frameDoc) {
        if (frame.parentNode) frame.parentNode.removeChild(frame);
        window.print();
        return;
      }
      const img = frameDoc.createElement('img');
      img.referrerPolicy = 'no-referrer';
      img.src = src;
      img.onload = () => {
        try {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
        } finally {
          window.setTimeout(() => {
            if (frame.parentNode) frame.parentNode.removeChild(frame);
          }, 1000);
        }
      };
      img.onerror = () => {
        if (frame.parentNode) frame.parentNode.removeChild(frame);
        window.print();
      };
      frameDoc.body.appendChild(img);
    };

    document.body.appendChild(frame);
  };

  const isLocalPdf = activePage?.kind === 'local' && Boolean(activePage.blobUrl) && isPdf;
  const isLocalImage = activePage?.kind === 'local' && Boolean(activePage.blobUrl) && isImage;
  const isRemoteImage =
    activePage?.kind === 'remote_image' &&
    Boolean(activePage.remoteUrl) &&
    !failedImageKeys[activePage.key];
  const isRemoteDrive = !isLocalPdf && !isLocalImage && !isRemoteImage && Boolean(activePage?.driveEmbedUrl);

  const handlePrintCurrent = () => {
    if (isLocalPdf) {
      try {
        pdfIframeRef.current?.contentWindow?.focus();
        pdfIframeRef.current?.contentWindow?.print();
        return;
      } catch {
        window.print();
        return;
      }
    }
    if (isLocalImage && activePage?.blobUrl) {
      handlePrintImage(activePage.blobUrl);
      return;
    }
    if (isRemoteImage && activePage?.remoteUrl) {
      handlePrintImage(activePage.remoteUrl);
      return;
    }
    window.print();
  };

  return (
    <div
      className="print-only-sheet fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2B]/60 p-3 backdrop-blur-[1px] sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`แสดงเอกสาร ${doc.registerNo}`}
    >
      <div
        className="print-only-sheet flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded border border-[#D8D2C6] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Viewer Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD3] bg-[#FAF8F4] px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#646B75]">
              <span>{typeMeta.label}</span>
              <span aria-hidden="true" className="text-[#CFC9BE]">·</span>
              <span className="font-mono font-medium tabular-nums text-[#182B42]">
                {doc.registerNo}
              </span>
              <span aria-hidden="true" className="text-[#CFC9BE]">·</span>
              <span className="font-mono tabular-nums">{doc.docNumber}</span>
              {totalPages > 1 && (
                <>
                  <span aria-hidden="true" className="text-[#CFC9BE]">·</span>
                  <span className="tabular-nums">{totalPages} หน้า</span>
                </>
              )}
            </div>
            <h2 className="font-doc mt-0.5 truncate text-[16px] font-bold text-[#182B42] sm:text-[17px]">
              {doc.subject}
            </h2>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {totalPages > 1 && (
              <div className="inline-flex items-center overflow-hidden rounded-md border border-slate-300 bg-white">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
                  className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                  aria-label="หน้าก่อน"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="border-x border-slate-200 px-2.5 font-mono text-xs tabular-nums text-slate-700">
                  {safeIndex + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={safeIndex >= totalPages - 1}
                  onClick={() => setPageIndex((i) => Math.min(totalPages - 1, i + 1))}
                  className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                  aria-label="หน้าถัดไป"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {activePage?.localFile && (
              <button
                type="button"
                onClick={handleDownloadLocal}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                ดาวน์โหลด
              </button>
            )}

            {isRemoteDrive && openDriveUrl ? (
              <a
                href={openDriveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                เปิดเพื่อพิมพ์
              </a>
            ) : (
              <button
                type="button"
                onClick={handlePrintCurrent}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                พิมพ์เอกสาร
              </button>
            )}

            {openDriveUrl && (
              <a
                href={openDriveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-slate-50"
              >
                เปิด Drive
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            {onDelete && doc.status !== 'trashed' && (
              !confirmTrash ? (
                <button
                  type="button"
                  onClick={() => setConfirmTrash(true)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  ย้ายลงถังขยะ
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={async () => {
                      setDeleting(true);
                      try {
                        await onDelete(doc.id);
                        onClose();
                      } finally {
                        setDeleting(false);
                      }
                    }}
                    className="whitespace-nowrap rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {isLiveMode ? 'ยืนยันลบใน Drive' : 'ยืนยันลบ'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmTrash(false)}
                    className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    ยกเลิก
                  </button>
                </div>
              )
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="ปิดหน้าต่างเอกสาร"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Document Viewport */}
        <div className="print-only-sheet flex-1 overflow-auto bg-[#E4E0D8] p-4 sm:p-6">
          {loadingFile ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-600">
              กำลังเปิดเอกสาร...
            </div>
          ) : activePage?.kind === 'local' && activePage.blobUrl && isPdf ? (
            <iframe
              ref={pdfIframeRef}
              key={activePage.key}
              src={activePage.blobUrl}
              title={`${doc.subject} - หน้า ${safeIndex + 1}`}
              className="h-full min-h-[540px] w-full rounded border border-slate-300 bg-white"
            />
          ) : activePage?.kind === 'local' && activePage.blobUrl && isImage ? (
            <div className="flex min-h-full items-center justify-center">
              <img
                key={activePage.key}
                src={activePage.blobUrl}
                alt={`${doc.subject} - หน้า ${safeIndex + 1}`}
                className="max-h-full max-w-full rounded border border-slate-300 bg-white object-contain shadow-sm"
              />
            </div>
          ) : activePage?.kind === 'local' && activePage.localFile ? (
            <div className="mx-auto flex max-w-lg flex-col items-center rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
              <FileText className="h-10 w-10 text-[#1E3A5F]" />
              <div className="mt-3 break-all font-mono text-sm font-medium text-slate-900">
                {activePage.localFile.name || doc.fileName}
              </div>
              <div className="mt-1 text-xs tabular-nums text-slate-500">
                {effectiveMime} · {formatBytes(activePage.localFile.sizeBytes)}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                ไฟล์รูปแบบนี้ไม่รองรับการแสดงตัวอย่างบนเบราว์เซอร์โดยตรง กดดาวน์โหลดเพื่อเปิดด้วยโปรแกรมที่เกี่ยวข้อง
              </p>
              <button
                type="button"
                onClick={handleDownloadLocal}
                className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#162C49]"
              >
                <Download className="h-4 w-4" />
                ดาวน์โหลดไฟล์
              </button>
            </div>
          ) : activePage?.kind === 'remote_image' &&
            activePage.remoteUrl &&
            !failedImageKeys[activePage.key] ? (
            <div className="flex min-h-full items-center justify-center">
              <img
                key={activePage.key}
                src={activePage.remoteUrl}
                alt={`${doc.subject} - หน้า ${safeIndex + 1}`}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImageKeys((prev) => ({ ...prev, [activePage.key]: true }))
                }
                className="max-h-full max-w-full rounded border border-slate-300 bg-white object-contain shadow-sm"
              />
            </div>
          ) : activePage?.driveEmbedUrl ? (
            <iframe
              key={activePage.key}
              src={activePage.driveEmbedUrl}
              title={`${doc.subject} - หน้า ${safeIndex + 1}`}
              allow="autoplay"
              className="h-full min-h-[540px] w-full rounded border border-slate-300 bg-white"
            />
          ) : (
            /* A4 Official Document Preview Sheet for records without an attached binary */
            <div className="font-doc mx-auto max-w-[794px] rounded-sm border border-[#D4CEC2] bg-white px-8 py-10 shadow-md sm:px-14 sm:py-12">
              {/* Top Stamps */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-300 pb-6">
                <div className="rounded-sm border border-slate-400 px-3.5 py-2 text-xs text-slate-800">
                  <div className="font-semibold text-slate-900">
                    ป้ายจัดเก็บเอกสารภายใน (แบบที่ 20)
                  </div>
                  <div className="mt-1 font-mono tabular-nums">
                    เลขจัดเก็บ: {doc.registerNo}
                  </div>
                  <div className="tabular-nums">
                    จัดเก็บเมื่อ: {formatThaiDate(doc.archivedAt?.slice(0, 10) || doc.docDate)}
                  </div>
                </div>

                <div
                  className={`rounded-sm px-4 py-2 text-center ${
                    retentionMeta.ink === 'red'
                      ? 'official-stamp-red bg-red-50/20'
                      : 'official-stamp-blue bg-blue-50/20'
                  }`}
                >
                  <div className="text-[10px] font-medium opacity-85">
                    ตรากำหนดเก็บ (แบบที่ 73)
                  </div>
                  <div className="mt-0.5 text-base font-bold tracking-wide">{stampLabel}</div>
                </div>
              </div>

              {/* Document Title & Agency */}
              <div className="mt-8 text-center">
                <div className="text-xl font-bold text-slate-900">{typeMeta.label}</div>
                <div className="mt-1 text-base font-medium text-slate-700">
                  {organizationName}
                </div>
                <div className="mt-1 font-mono text-sm tabular-nums text-slate-600">
                  เลขที่เอกสาร {doc.docNumber}
                </div>
                {doc.urgencyLevel !== 'ปกติ' || doc.securityLevel !== 'ปกติ' ? (
                  <div className="mt-2 text-sm font-semibold text-red-700">
                    {[
                      doc.securityLevel !== 'ปกติ' ? doc.securityLevel : null,
                      doc.urgencyLevel !== 'ปกติ' ? doc.urgencyLevel : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                ) : null}
              </div>

              {/* Official Body */}
              <div className="mt-8 space-y-5 text-sm leading-7 text-slate-900">
                <div className="flex flex-wrap gap-x-8 gap-y-2 border-b border-slate-200 pb-4">
                  <div>
                    <span className="font-semibold">เรื่อง:</span> {doc.subject}
                  </div>
                  <div className="tabular-nums">
                    <span className="font-semibold">วันที่ลงนาม:</span>{' '}
                    {formatThaiDate(doc.docDate)}
                  </div>
                  <div>
                    <span className="font-semibold">ระยะการจัดเก็บ:</span> {doc.archivalStage}
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-900">สรุปสาระสำคัญ / หมายเหตุ</div>
                  <p className="mt-2 whitespace-pre-line text-slate-700">
                    {doc.actionNote ||
                      'เอกสารฉบับนี้ได้รับการลงนามและนำเข้าคลังเอกสารภายในหน่วยงานเรียบร้อยแล้ว'}
                  </p>
                </div>

                {/* Signer Block */}
                {(doc.signerName || doc.signerPosition) && (
                  <div className="pt-10">
                    <div className="ml-auto max-w-xs text-center text-sm">
                      <div className="text-slate-400">(ลงชื่อ) ........................................</div>
                      <div className="mt-2 font-medium text-slate-900">
                        ({doc.signerName || 'ผู้มีอำนาจลงนาม'})
                      </div>
                      {doc.signerPosition && (
                        <div className="mt-0.5 text-slate-600">{doc.signerPosition}</div>
                      )}
                      <div className="mt-1 text-xs tabular-nums text-slate-500">
                        ลงวันที่ {formatThaiDate(doc.docDate)}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* File Reference Footnote */}
              <div className="mt-12 border-t border-slate-200 pt-4 text-xs text-slate-500">
                <div>
                  ชื่อไฟล์มาตรฐาน: <span className="font-mono text-slate-700">{doc.fileName}</span>
                </div>
                <div className="mt-1">
                  พาธจัดเก็บ: <span className="font-mono text-slate-700">{doc.driveFolderPath}</span>
                </div>
                <div className="mt-2 text-slate-400">
                  หมายเหตุ: รายการนี้ยังไม่มีไฟล์สแกนต้นฉบับแนบไว้ ระบบจึงแสดงใบเอกสารจำลองจากข้อมูลทะเบียน (แนบไฟล์ PDF/รูปภาพในหน้าจัดเก็บเอกสารใหม่ หรือเชื่อม Google Drive เพื่อเปิดดูไฟล์จริง)
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Pagination Bar for multi-page documents */}
        {totalPages > 1 && (
          <div className="no-print flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-2.5 text-xs text-slate-600">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              หน้าก่อน
            </button>
            <div className="truncate font-mono tabular-nums text-slate-700">
              หน้า {safeIndex + 1} จาก {totalPages}
              {activePage?.label ? ` · ${activePage.label}` : ''}
            </div>
            <button
              type="button"
              disabled={safeIndex >= totalPages - 1}
              onClick={() => setPageIndex((i) => Math.min(totalPages - 1, i + 1))}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              หน้าถัดไป
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
