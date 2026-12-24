import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { GasConfig } from '../types/document';
import {
  generateAppsScriptManifest,
  generateClientSnippet,
  generateCodeGs,
} from '../utils/gasTemplate';

interface AppsScriptStudioProps {
  config: GasConfig;
  onGoSettings: () => void;
}

type CodeFileTab = 'code_gs' | 'manifest' | 'client';

const FILE_TABS: { id: CodeFileTab; label: string; filename: string; mime: string }[] = [
  { id: 'code_gs', label: 'Code.gs', filename: 'Code.gs', mime: 'text/javascript;charset=utf-8' },
  {
    id: 'manifest',
    label: 'appsscript.json',
    filename: 'appsscript.json',
    mime: 'application/json;charset=utf-8',
  },
  {
    id: 'client',
    label: 'client-upload.js',
    filename: 'client-upload.js',
    mime: 'text/javascript;charset=utf-8',
  },
];

const DEPLOY_STEPS = [
  {
    title: 'สร้าง Google Sheets และเปิด Apps Script',
    detail:
      'สร้างไฟล์ Google Sheets ใหม่สำหรับเก็บทะเบียนเอกสารลงนาม จากนั้นไปที่เมนู Extensions → Apps Script',
  },
  {
    title: 'วางโค้ด Code.gs และตรวจสอบค่า CONFIG',
    detail:
      'คัดลอกโค้ดจากแท็บ Code.gs ไปแทนที่โค้ดเดิมใน Apps Script (รองรับทั้งเว็บแอปนี้และ Index.html เดิม รวมถึงชีต Newsletters และไฟล์หลายหน้าคั่นด้วย ||)',
  },
  {
    title: 'รันฟังก์ชัน setupDatabase() ครั้งแรก (ถ้าต้องการ)',
    detail:
      'สามารถรัน setupDatabase เพื่อเพิ่มคอลัมน์เสริม G–N ต่อท้าย 6 คอลัมน์เดิมโดยไม่กระทบข้อมูลเก่า (ข้อมูลเดิมในคอลัมน์ A–F ยังคงอยู่ครบ)',
  },
  {
    title: 'Deploy เป็น Web App เวอร์ชันใหม่',
    detail:
      'กด Deploy → Manage deployments → Edit → เลือก New version หรือ New deployment (ประเภท Web app, Execute as: Me, Who has access: Anyone) แนะนำให้ตั้ง SECRET_TOKEN ฝั่งเซิร์ฟเวอร์แทนรหัสผ่านหน้าเว็บ',
  },
  {
    title: 'คัดลอก URL ไปตั้งค่าในเว็บแอป',
    detail:
      'นำ Web App URL ที่ลงท้ายด้วย /exec ไปวางในหน้า "ตั้งค่าการเชื่อมต่อ" แล้วกดทดสอบการเชื่อมต่อเพื่อใช้งานกับ Google Drive จริง',
  },
];

export function AppsScriptStudio({ config, onGoSettings }: AppsScriptStudioProps) {
  const [activeFile, setActiveFile] = useState<CodeFileTab>('code_gs');
  const [copied, setCopied] = useState(false);

  const codeGs = useMemo(() => generateCodeGs(config), [config]);
  const manifestJson = useMemo(() => generateAppsScriptManifest(config), [config]);
  const clientSnippet = useMemo(() => generateClientSnippet(config), [config]);

  const activeContent =
    activeFile === 'code_gs'
      ? codeGs
      : activeFile === 'manifest'
        ? manifestJson
        : clientSnippet;

  const activeMeta = FILE_TABS.find((t) => t.id === activeFile) || FILE_TABS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeContent], { type: activeMeta.mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeMeta.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const lineCount = activeContent.split('\n').length;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      {/* Code Viewer */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            {FILE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveFile(tab.id);
                  setCopied(false);
                }}
                className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                  activeFile === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden font-mono text-xs tabular-nums text-slate-500 sm:inline">
              {lineCount} บรรทัด
            </span>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              ดาวน์โหลด
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#162C49]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}
            </button>
          </div>
        </div>

        <div className="max-h-[680px] overflow-auto bg-[#0F172A] p-5 text-[#E2E8F0]">
          <pre className="font-mono text-xs leading-6">
            <code>{activeContent}</code>
          </pre>
        </div>
      </div>

      {/* Deployment Guide & Embedded Config Summary */}
      <div className="space-y-5 lg:col-span-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            ค่าที่ฝังอยู่ในโค้ดชุดนี้โดยอัตโนมัติ
          </h3>
          <dl className="mt-3 divide-y divide-slate-200 text-xs">
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-slate-500">ชื่อชีตทะเบียน</dt>
              <dd className="truncate font-mono text-slate-900">
                {config.sheetName || 'Newsletters'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-slate-500">SHEET_ID</dt>
              <dd className="truncate font-mono text-slate-900">
                {config.spreadsheetId ? 'ผูกไว้แล้ว' : 'ยังไม่ระบุ'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-slate-500">FOLDER_ID</dt>
              <dd className="truncate font-mono text-slate-900">
                {config.rootFolderId ? 'ผูกไว้แล้ว' : 'สร้างอัตโนมัติ'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-slate-500">จัดเก็บหลายหน้า</dt>
              <dd className="font-mono text-slate-900">คั่นด้วย || (ตามโค้ดเดิม)</dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-slate-500">โหมดโฟลเดอร์</dt>
              <dd className="text-slate-900">
                {config.autoCreateFolders ? 'แยกโฟลเดอร์ย่อย' : 'ตรงลง FOLDER_ID'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-slate-500">Script Lock กันเลขซ้ำ</dt>
              <dd className="text-slate-900">{config.useScriptLock ? 'เปิดใช้งาน' : 'ปิด'}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-slate-500">การป้องกันด้วย Token</dt>
              <dd className="text-slate-900">
                {config.secretToken ? 'ตั้งค่าไว้แล้ว' : 'ยังไม่ตั้งค่า'}
              </dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={onGoSettings}
            className="mt-4 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            แก้ไขค่าการตั้งค่าและเชื่อมต่อ URL
          </button>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">ขั้นตอนติดตั้งบน Google Apps Script</h3>
          <ol className="mt-4 space-y-4">
            {DEPLOY_STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-3 text-xs">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-300 font-mono text-[11px] font-medium tabular-nums text-slate-700">
                  {i + 1}
                </span>
                <div>
                  <div className="font-medium text-slate-900">{step.title}</div>
                  <p className="mt-1 leading-relaxed text-slate-600">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
