/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  FilePlus2,
  FileSpreadsheet,
  FolderTree,
  Lock,
  LogOut,
  Menu,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import { AppsScriptStudio } from './components/AppsScriptStudio';
import { ConnectionSettings } from './components/ConnectionSettings';
import { DocumentEditModal } from './components/DocumentEditModal';
import { DocumentForm } from './components/DocumentForm';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { DocumentRegister } from './components/DocumentRegister';
import { DriveBlueprint } from './components/DriveBlueprint';
import { GovernmentStandards } from './components/GovernmentStandards';
import { OfficerLoginModal } from './components/OfficerLoginModal';
import {
  DEFAULT_GAS_CONFIG,
  INITIAL_SAMPLE_DOCUMENTS,
  REGISTER_TYPE_META,
  RETENTION_META,
} from './data/standards';
import {
  ActiveTab,
  CreateDocumentInput,
  GasConfig,
  SarabanDocument,
  UpdateDocumentInput,
} from './types/document';
import {
  buildViewerShareUrl,
  createDocumentInGas,
  deleteDocumentInGas,
  fetchDocumentsFromGas,
  isValidGasUrl,
  loadOfficerSessionToken,
  loadSavedConfig,
  loadSavedDocuments,
  saveConfig,
  saveDocuments,
  saveOfficerSessionToken,
  syncFoldersInGas,
  updateDocumentInGas,
  verifyOfficerAuth,
} from './utils/gasClient';
import { getLocalDocumentFiles, saveLocalDocumentFiles } from './utils/fileCache';
import { buildDriveFolderPath, buildStandardFileName } from './utils/gasTemplate';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof FileSpreadsheet }[] = [
  { id: 'register', label: 'คลังเอกสารลงนาม', icon: FileSpreadsheet },
  { id: 'create', label: 'จัดเก็บเอกสารใหม่', icon: FilePlus2 },
  { id: 'blueprint', label: 'โครงสร้างไดรฟ์', icon: FolderTree },
  { id: 'standards', label: 'มาตรฐานจัดเก็บ', icon: BookOpen },
  { id: 'script', label: 'โค้ด Apps Script', icon: Code2 },
  { id: 'settings', label: 'ตั้งค่าการเชื่อมต่อ', icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('register');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [config, setConfig] = useState<GasConfig>(() => {
    const base = loadSavedConfig(DEFAULT_GAS_CONFIG);
    const sessionToken = loadOfficerSessionToken();
    return sessionToken ? { ...base, secretToken: sessionToken } : base;
  });
  const [officerAuthenticated, setOfficerAuthenticated] = useState<boolean>(() =>
    Boolean(loadOfficerSessionToken())
  );
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const autoSyncedUrlRef = useRef<string>('');

  const [documents, setDocuments] = useState<SarabanDocument[]>(() =>
    loadSavedDocuments(INITIAL_SAMPLE_DOCUMENTS)
  );
  const [previewDoc, setPreviewDoc] = useState<SarabanDocument | null>(null);
  const [editingDoc, setEditingDoc] = useState<SarabanDocument | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isLiveMode = isValidGasUrl(config.webAppUrl);
  // เมื่อเชื่อม Web App จริงแล้ว ต้องเข้าสู่ระบบเจ้าหน้าที่ก่อนจึงจะเพิ่ม/ลบ/ตั้งค่าได้
  // หากยังไม่เชื่อม Web App (เปิดใช้งานครั้งแรก) อนุญาตให้เข้าตั้งค่าเพื่อวาง URL ได้
  const canEdit = !isLiveMode || officerAuthenticated;
  const visibleNavItems = canEdit
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.id === 'register');

  useEffect(() => {
    saveConfig(config);
  }, [config]);

  useEffect(() => {
    saveDocuments(documents);
  }, [documents]);

  useEffect(() => {
    if (!canEdit && activeTab !== 'register') {
      setActiveTab('register');
    }
  }, [canEdit, activeTab]);

  const showNotice = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((current) => (current?.text === text ? null : current));
    }, 4500);
  }, []);

  const handleNavigate = (tab: ActiveTab) => {
    if (!canEdit && tab !== 'register') {
      setLoginModalOpen(true);
      setMobileMenuOpen(false);
      return;
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  // ดึงข้อมูลเอกสารอัตโนมัติทันทีเมื่อเปิดลิงก์ที่เชื่อม Google Apps Script อยู่
  useEffect(() => {
    if (!isLiveMode) return;
    const targetUrl = config.webAppUrl.trim();
    if (autoSyncedUrlRef.current === targetUrl) return;
    autoSyncedUrlRef.current = targetUrl;

    let cancelled = false;
    setIsSyncing(true);
    fetchDocumentsFromGas(config)
      .then((remoteDocs) => {
        if (!cancelled) {
          setDocuments(remoteDocs);
        }
      })
      .catch(() => {
        // คงข้อมูลล่าสุดไว้ในเครื่องหากดึงไม่สำเร็จชั่วคราว
      })
      .finally(() => {
        if (!cancelled) setIsSyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [config, isLiveMode]);

  const handleOfficerLogin = useCallback(
    async (token: string) => {
      const res = await verifyOfficerAuth(config, token);
      if (res.ok) {
        saveOfficerSessionToken(token);
        setConfig((prev) => ({ ...prev, secretToken: token }));
        setOfficerAuthenticated(true);
        showNotice(
          'success',
          res.authConfigured === false
            ? 'เข้าสู่ระบบเจ้าหน้าที่แล้ว (แนะนำให้ตั้ง SECRET_TOKEN ใน Code.gs เพื่อป้องกันฝั่งเซิร์ฟเวอร์)'
            : 'เข้าสู่ระบบเจ้าหน้าที่เรียบร้อยแล้ว'
        );
      }
      return res;
    },
    [config, showNotice]
  );

  const handleOfficerLogout = useCallback(() => {
    saveOfficerSessionToken('');
    setOfficerAuthenticated(false);
    setConfig((prev) => ({ ...prev, secretToken: '' }));
    setActiveTab('register');
    showNotice('success', 'ออกจากระบบเจ้าหน้าที่แล้ว (กลับสู่โหมดอ่านอย่างเดียว)');
  }, [showNotice]);

  const handleCopyViewerLink = useCallback(async () => {
    if (!isLiveMode) return;
    const shareUrl = buildViewerShareUrl(config.webAppUrl);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      showNotice('success', 'คัดลอกลิงก์สำหรับผู้ชม (ดูและพิมพ์ได้อย่างเดียว) เรียบร้อยแล้ว');
      window.setTimeout(() => setCopiedShareLink(false), 2000);
    } catch {
      showNotice('error', 'ไม่สามารถคัดลอกลิงก์ได้ กรุณาคัดลอกจากหน้าตั้งค่าการเชื่อมต่อ');
    }
  }, [config.webAppUrl, isLiveMode, showNotice]);

  const handleSyncFromGas = useCallback(async () => {
    if (!isLiveMode) return;
    setIsSyncing(true);
    try {
      const remoteDocs = await fetchDocumentsFromGas(config);
      setDocuments(remoteDocs);
      showNotice('success', `ซิงก์รายการทะเบียนจาก Google Sheets สำเร็จ (${remoteDocs.length} รายการ)`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจาก Apps Script ได้';
      showNotice('error', message);
      throw err;
    } finally {
      setIsSyncing(false);
    }
  }, [config, isLiveMode, showNotice]);

  const handleCreateDocument = useCallback(
    async (input: CreateDocumentInput) => {
      const uploadFiles = input.files?.length
        ? input.files
        : input.file
          ? [input.file]
          : [];

      if (isLiveMode) {
        const created = await createDocumentInGas(config, input);
        const cacheEntries = uploadFiles
          .filter((f) => Boolean(f.base64Data))
          .map((f, idx) => ({
            id: `${created.id}-p${idx + 1}`,
            name: uploadFiles.length === 1 ? created.fileName || f.name : f.name,
            mimeType: f.mimeType,
            dataUrl: f.base64Data,
            sizeBytes: f.sizeBytes,
            savedAt: new Date().toISOString(),
          }));
        if (cacheEntries.length > 0) {
          await saveLocalDocumentFiles(created.id, cacheEntries);
        }
        setDocuments((prev) => [created, ...prev]);
        setActiveTab('register');
        showNotice(
          'success',
          `จัดเก็บเลขที่ ${created.registerNo} (${Math.max(1, uploadFiles.length)} หน้า) และอัปโหลดขึ้น Google Drive สำเร็จ`
        );
        return;
      }

      // Local demo mode: produce identical standardized record & numbering
      let maxSeq = 0;
      documents.forEach((doc) => {
        if (doc.registerType === input.registerType && doc.fiscalYearBE === input.fiscalYearBE) {
          const match = doc.registerNo.match(/(\d+)\s*\//);
          const n = match ? Number(match[1]) : 0;
          if (n > maxSeq) maxSeq = n;
        }
      });
      const nextSeq = maxSeq + 1;
      const registerNo = `${nextSeq}/${input.fiscalYearBE}`;
      const typeCode = REGISTER_TYPE_META[input.registerType].prefixCode;
      const docId = `DOC-${input.fiscalYearBE}-${typeCode}-${String(nextSeq).padStart(4, '0')}`;
      const folderPath = buildDriveFolderPath(
        config,
        input.fiscalYearBE,
        input.registerType,
        input.department
      );
      const fileName = buildStandardFileName(config, {
        fiscalYearBE: input.fiscalYearBE,
        registerType: input.registerType,
        registerNo: `${String(nextSeq).padStart(3, '0')}/${input.fiscalYearBE}`,
        docNumber: input.docNumber,
        docDate: input.docDate,
        department: input.department,
        subject: input.subject,
        originalFileName: input.file?.name || 'document.pdf',
      });
      const retMeta = RETENTION_META[input.retentionPolicy];
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const newDoc: SarabanDocument = {
        id: docId,
        registerType: input.registerType,
        fiscalYearBE: input.fiscalYearBE,
        registerNo,
        docNumber: input.docNumber,
        docDate: input.docDate,
        archivedAt: `${now.toISOString().slice(0, 10)} ${timeStr}`,
        signerName: input.signerName,
        signerPosition: input.signerPosition,
        subject: input.subject,
        department: input.department,
        handlerName: input.handlerName,
        actionNote: input.actionNote,
        securityLevel: input.securityLevel,
        urgencyLevel: input.urgencyLevel,
        archivalStage: input.archivalStage,
        retentionPolicy: input.retentionPolicy,
        retentionUntilBE: retMeta.years === null ? null : input.fiscalYearBE + retMeta.years,
        fileName,
        fileSizeBytes: uploadFiles[0]?.sizeBytes,
        mimeType: uploadFiles[0]?.mimeType || 'application/pdf',
        pageCount: uploadFiles.length || undefined,
        driveFolderPath: folderPath,
        storageSource: 'local',
        status: input.archivalStage === 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ' ? 'archived' : 'active',
        updatedAt: now.toISOString(),
      };

      const cacheEntries = uploadFiles
        .filter((f) => Boolean(f.base64Data))
        .map((f, idx) => ({
          id: `${newDoc.id}-p${idx + 1}`,
          name: uploadFiles.length === 1 ? newDoc.fileName || f.name : f.name,
          mimeType: f.mimeType,
          dataUrl: f.base64Data,
          sizeBytes: f.sizeBytes,
          savedAt: now.toISOString(),
        }));
      if (cacheEntries.length > 0) {
        await saveLocalDocumentFiles(newDoc.id, cacheEntries);
      }

      setDocuments((prev) => [newDoc, ...prev]);
      setActiveTab('register');
      showNotice(
        'success',
        uploadFiles.length > 1
          ? `จัดเก็บตัวอย่างเลขที่ ${registerNo} (${uploadFiles.length} หน้า) เรียบร้อยแล้ว`
          : `จัดเก็บตัวอย่างเลขที่ ${registerNo} เรียบร้อยแล้ว`
      );
    },
    [config, documents, isLiveMode, showNotice]
  );

  const handleUpdateDocument = useCallback(
    async (input: UpdateDocumentInput) => {
      if (!canEdit) {
        setLoginModalOpen(true);
        throw new Error('กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อนแก้ไขเอกสาร');
      }

      if (isLiveMode) {
        const existingDoc = documents.find((d) => d.id === input.id);
        const { doc: updated, scriptOutdated } = await updateDocumentInGas(
          config,
          input,
          existingDoc
        );
        if (input.newFiles.length > 0) {
          const existingLocal =
            input.fileMode === 'append' ? await getLocalDocumentFiles(input.id) : [];
          const newEntries = input.newFiles
            .filter((f) => Boolean(f.base64Data))
            .map((f, idx) => ({
              id: `${updated.id}-u${Date.now()}-${idx + 1}`,
              name: f.name,
              mimeType: f.mimeType,
              dataUrl: f.base64Data,
              sizeBytes: f.sizeBytes,
              savedAt: new Date().toISOString(),
            }));
          if (existingLocal.length > 0 || newEntries.length > 0) {
            await saveLocalDocumentFiles(updated.id, [...existingLocal, ...newEntries]);
          }
        }
        setDocuments((prev) => prev.map((d) => (d.id === input.id ? { ...d, ...updated } : d)));
        setPreviewDoc((prev) => (prev && prev.id === input.id ? { ...prev, ...updated } : prev));
        showNotice(
          'success',
          scriptOutdated
            ? 'บันทึกชื่อเรื่องและเลขที่เอกสารแล้ว (แนะนำให้อัปเดต Code.gs เวอร์ชันล่าสุดและ Deploy เวอร์ชันใหม่เพื่อรองรับการแก้ไขประเภทเอกสารและไฟล์)'
            : `บันทึกการแก้ไขเอกสาร ${updated.registerNo} เรียบร้อยแล้ว`
        );
        return;
      }

      // Local demo mode
      const existingLocal =
        input.fileMode === 'append' ? await getLocalDocumentFiles(input.id) : [];
      const newEntries = input.newFiles
        .filter((f) => Boolean(f.base64Data))
        .map((f, idx) => ({
          id: `${input.id}-u${Date.now()}-${idx + 1}`,
          name: f.name,
          mimeType: f.mimeType,
          dataUrl: f.base64Data,
          sizeBytes: f.sizeBytes,
          savedAt: new Date().toISOString(),
        }));
      const mergedLocal = [...existingLocal, ...newEntries];
      if (mergedLocal.length > 0) {
        await saveLocalDocumentFiles(input.id, mergedLocal);
      }

      const retMeta = RETENTION_META[input.retentionPolicy];
      const updatedAt = new Date().toISOString();
      const nextPageCount =
        input.fileMode === 'replace'
          ? input.newFiles.length
          : Math.max(input.keepPageUrls.length + input.newFiles.length, mergedLocal.length);

      setDocuments((prev) =>
        prev.map((d) =>
          d.id === input.id
            ? {
                ...d,
                registerType: input.registerType,
                fiscalYearBE: input.fiscalYearBE,
                docNumber: input.docNumber,
                docDate: input.docDate,
                subject: input.subject,
                actionNote: input.actionNote,
                securityLevel: input.securityLevel,
                urgencyLevel: input.urgencyLevel,
                archivalStage: input.archivalStage,
                retentionPolicy: input.retentionPolicy,
                retentionUntilBE:
                  retMeta.years === null ? null : input.fiscalYearBE + retMeta.years,
                pageUrls:
                  input.fileMode === 'replace' ? undefined : input.keepPageUrls,
                driveFileIds:
                  input.fileMode === 'replace' ? undefined : input.keepDriveFileIds,
                pageCount: nextPageCount || d.pageCount,
                status:
                  input.archivalStage === 'เก็บเมื่อเสร็จสิ้นการปฏิบัติ'
                    ? 'archived'
                    : 'active',
                updatedAt,
              }
            : d
        )
      );
      showNotice('success', 'บันทึกการแก้ไขข้อมูลตัวอย่างเรียบร้อยแล้ว');
    },
    [canEdit, config, isLiveMode, showNotice]
  );

  const handleDeleteDocument = useCallback(
    async (id: string) => {
      if (!canEdit) {
        setLoginModalOpen(true);
        throw new Error('กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อนลบเอกสาร');
      }
      if (isLiveMode) {
        await deleteDocumentInGas(config, id);
      }
      const updatedAt = new Date().toISOString();
      setDocuments((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: 'trashed', updatedAt } : d))
      );
      showNotice(
        'success',
        isLiveMode
          ? 'ย้ายไฟล์ลงถังขยะ Google Drive และบันทึกสถานะ trashed แล้ว'
          : 'ย้ายรายการไปยังถังขยะแล้ว'
      );
    },
    [canEdit, config, isLiveMode, showNotice]
  );

  const handleSyncFolders = useCallback(async () => {
    const res = await syncFoldersInGas(config, config.fiscalYearBE);
    showNotice('success', res.message);
    return res;
  }, [config, showNotice]);

  const handleResetSampleData = useCallback(() => {
    setDocuments(INITIAL_SAMPLE_DOCUMENTS);
    setPreviewDoc(null);
    showNotice('success', 'คืนค่าข้อมูลตัวอย่างเริ่มต้นเรียบร้อยแล้ว');
  }, [showNotice]);

  const activeNav = NAV_ITEMS.find((i) => i.id === activeTab) || NAV_ITEMS[0];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#182B42] text-slate-200">
      <div>
        {/* Institutional Masthead */}
        <div className="border-b border-[#B8965A]/30 px-5 py-5">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => handleNavigate('register')}
              className="flex items-center gap-3 text-left"
            >
              <svg
                width="34"
                height="34"
                viewBox="0 0 36 36"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect
                  x="2"
                  y="2"
                  width="32"
                  height="32"
                  rx="2"
                  stroke="#C9A86A"
                  strokeWidth="1.25"
                />
                <rect
                  x="5.5"
                  y="5.5"
                  width="25"
                  height="25"
                  rx="1"
                  stroke="#C9A86A"
                  strokeOpacity="0.45"
                  strokeWidth="0.9"
                />
                <path
                  d="M12.5 13h11M12.5 18h11M12.5 23h7"
                  stroke="#F4EFE6"
                  strokeWidth="1.4"
                  strokeLinecap="square"
                />
              </svg>
              <div className="min-w-0">
                <div className="font-doc truncate text-[16px] font-semibold leading-tight tracking-wide text-[#FBF9F4]">
                  สารบรรณดิจิทัล
                </div>
                <div className="mt-0.5 truncate text-[11px] leading-tight text-[#C9A86A]">
                  คลังเอกสารลงนาม
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="ปิดเมนู"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="space-y-0.5 px-3 py-4" aria-label="เมนูหลัก">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center gap-3 whitespace-nowrap rounded px-3 py-2.5 text-left text-[13.5px] font-medium transition-colors ${
                  active
                    ? 'bg-white/12 text-[#FBF9F4]'
                    : 'text-slate-300/90 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-[#D8BA80]' : 'text-slate-400'}`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Official Unit Footer Plate */}
      <div className="border-t border-white/10 px-5 py-4 text-xs">
        <div className="font-doc truncate text-[13.5px] font-semibold text-[#F4EFE6]">
          {config.organizationName || 'หน่วยงานราชการ'}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-slate-400">
          <span>{config.departmentCode || '-'}</span>
          <span>พ.ศ. {config.fiscalYearBE}</span>
        </div>
        {isLiveMode && (
          <div className="mt-2.5 border-t border-white/10 pt-2 text-[11px] text-[#C9A86A]">
            {officerAuthenticated ? 'สิทธิ์เจ้าหน้าที่ (แก้ไขได้)' : 'โหมดผู้ชม (อ่านและพิมพ์)'}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#1A2029]">
      {/* Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 bg-[#182B42] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex bg-[#0F1B2B]/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="h-full w-64 bg-[#182B42]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="lg:pl-64 print:pl-0">
        {/* Top Header Bar */}
        <header className="no-print sticky top-0 z-20 flex h-[68px] items-center justify-between gap-4 border-b border-[#E2DDD3] bg-[#FFFFFF]/95 px-4 backdrop-blur-sm sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded text-[#3B424C] hover:bg-[#F4F2ED] lg:hidden"
              aria-label="เปิดเมนู"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-doc truncate text-[19px] font-bold leading-tight text-[#182B42]">
                {activeNav.label}
              </h1>
              <div className="hidden truncate text-[11.5px] leading-tight text-[#6A7079] sm:block">
                {config.organizationName || 'หน่วยงานราชการ'} · ระบบจัดเก็บเอกสารที่ลงนามแล้ว
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {isLiveMode && canEdit && (
              <button
                type="button"
                onClick={handleCopyViewerLink}
                className="hidden items-center gap-1.5 whitespace-nowrap shrink-0 rounded border border-[#D4CEC2] bg-white px-3 py-1.5 text-xs font-medium text-[#2F3742] transition-colors hover:bg-[#FAF8F4] md:inline-flex"
              >
                {copiedShareLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedShareLink ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์ผู้ชม'}
              </button>
            )}

            {isLiveMode && !officerAuthenticated ? (
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded bg-[#182B42] px-4 py-2 text-xs font-medium text-[#FBF9F4] transition-colors hover:bg-[#101F31]"
              >
                <Lock className="h-3.5 w-3.5 text-[#D8BA80]" />
                เข้าสู่ระบบเจ้าหน้าที่
              </button>
            ) : (
              <>
                {isLiveMode && officerAuthenticated && (
                  <button
                    type="button"
                    onClick={handleOfficerLogout}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded border border-[#D4CEC2] bg-white px-3 py-1.5 text-xs font-medium text-[#2F3742] transition-colors hover:bg-[#FAF8F4]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">ออกจากระบบ</span>
                  </button>
                )}
                {!isLiveMode && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('settings')}
                    className="hidden whitespace-nowrap text-xs font-medium text-[#5A616B] transition-colors hover:text-[#182B42] sm:inline"
                  >
                    โหมดข้อมูลต้นแบบ
                  </button>
                )}
                {canEdit && activeTab !== 'create' && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('create')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded bg-[#182B42] px-4 py-2 text-xs font-medium text-[#FBF9F4] transition-colors hover:bg-[#101F31]"
                  >
                    <Plus className="h-4 w-4 text-[#D8BA80]" />
                    จัดเก็บเอกสารใหม่
                  </button>
                )}
              </>
            )}
          </div>
        </header>

        {/* Notice Banner */}
        {notice && (
          <div className="no-print px-4 pt-4 sm:px-8">
            <div
              className={`flex items-center justify-between gap-3 rounded border px-4 py-2.5 text-xs font-medium ${
                notice.type === 'success'
                  ? 'border-[#C5D8C9] bg-[#F1F7F2] text-[#1E4D2B]'
                  : 'border-[#E6C5C5] bg-[#FDF3F3] text-[#8B1E1E]'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="shrink-0 opacity-70 hover:opacity-100"
                aria-label="ปิดข้อความแจ้งเตือน"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Active View Content */}
        <main className="no-print mx-auto max-w-[1340px] px-4 py-6 sm:px-8 sm:py-7">
          {activeTab === 'register' && (
            <DocumentRegister
              documents={documents}
              isLiveMode={isLiveMode}
              isSyncing={isSyncing}
              canEdit={canEdit}
              onSyncFromGas={() => {
                void handleSyncFromGas();
              }}
              onPreviewDoc={(doc) => setPreviewDoc(doc)}
              onEditDoc={(doc) => {
                if (!canEdit) {
                  setLoginModalOpen(true);
                  return;
                }
                setEditingDoc(doc);
              }}
              onGoCreate={() => handleNavigate('create')}
              onGoSettings={() => handleNavigate('settings')}
            />
          )}

          {canEdit && activeTab === 'create' && (
            <DocumentForm
              config={config}
              existingDocs={documents}
              isLiveMode={isLiveMode}
              onSubmitDocument={handleCreateDocument}
              onCancel={() => handleNavigate('register')}
            />
          )}

          {canEdit && activeTab === 'blueprint' && (
            <DriveBlueprint
              config={config}
              isLiveMode={isLiveMode}
              onUpdateConfig={setConfig}
              onSyncFolders={handleSyncFolders}
              onGoScript={() => handleNavigate('script')}
            />
          )}

          {canEdit && activeTab === 'standards' && (
            <GovernmentStandards
              onGoScript={() => handleNavigate('script')}
              onGoCreate={() => handleNavigate('create')}
            />
          )}

          {canEdit && activeTab === 'script' && (
            <AppsScriptStudio
              config={config}
              onGoSettings={() => handleNavigate('settings')}
            />
          )}

          {canEdit && activeTab === 'settings' && (
            <ConnectionSettings
              config={config}
              isLiveMode={isLiveMode}
              onUpdateConfig={setConfig}
              onSyncFromGas={handleSyncFromGas}
              onResetSampleData={handleResetSampleData}
              onGoScript={() => handleNavigate('script')}
            />
          )}
        </main>
      </div>

      {/* Instant Document Preview Modal */}
      <DocumentPreviewModal
        doc={previewDoc}
        organizationName={config.organizationName || 'หน่วยงานราชการ'}
        isLiveMode={isLiveMode}
        onClose={() => setPreviewDoc(null)}
        onDelete={canEdit ? handleDeleteDocument : undefined}
      />

      {/* Edit Document Modal */}
      <DocumentEditModal
        doc={canEdit ? editingDoc : null}
        isLiveMode={isLiveMode}
        onClose={() => setEditingDoc(null)}
        onSave={handleUpdateDocument}
      />

      {/* Officer Login Modal */}
      <OfficerLoginModal
        open={loginModalOpen}
        organizationName={config.organizationName || 'หน่วยงานราชการ'}
        onClose={() => setLoginModalOpen(false)}
        onSubmitToken={handleOfficerLogin}
      />
    </div>
  );
}
