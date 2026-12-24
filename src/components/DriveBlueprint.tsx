import { useMemo, useState } from 'react';
import { Folder, FolderPlus, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { REGISTER_TYPE_META } from '../data/standards';
import {
  FolderGroupingMode,
  GasConfig,
  NamingPatternMode,
  RegisterType,
} from '../types/document';
import { buildStandardFileName } from '../utils/gasTemplate';

interface DriveBlueprintProps {
  config: GasConfig;
  isLiveMode: boolean;
  onUpdateConfig: (next: GasConfig) => void;
  onSyncFolders: () => Promise<{ message: string }>;
  onGoScript: () => void;
}

const GROUPING_OPTIONS: { value: FolderGroupingMode; label: string; path: string; note: string }[] = [
  {
    value: 'year_type_dept',
    label: 'ปี พ.ศ. → ประเภทเอกสาร → กลุ่มงาน',
    path: 'SIGNED_DOC_ARCHIVE / 2569 / 01_คำสั่ง / กลุ่มงานอำนวยการ',
    note: 'แนะนำสำหรับหน่วยงานที่ต้องการแยกแฟ้มตามปีและประเภทเอกสารลงนามก่อนแบ่งตามกลุ่มงาน',
  },
  {
    value: 'year_dept_type',
    label: 'ปี พ.ศ. → กลุ่มงาน → ประเภทเอกสาร',
    path: 'SIGNED_DOC_ARCHIVE / 2569 / กลุ่มงานอำนวยการ / 01_คำสั่ง',
    note: 'เหมาะสำหรับหน่วยงานที่แต่ละกองหรือฝ่ายดูแลแฟ้มเอกสารลงนามแยกเป็นอิสระจากกัน',
  },
  {
    value: 'year_type',
    label: 'ปี พ.ศ. → ประเภทเอกสาร',
    path: 'SIGNED_DOC_ARCHIVE / 2569 / 01_คำสั่ง',
    note: 'โครงสร้างกระชับสำหรับหน่วยงานขนาดเล็กที่มีปริมาณเอกสารไม่เกิน 1,000 ฉบับ/ปี',
  },
];

const NAMING_OPTIONS: { value: NamingPatternMode; label: string; note: string }[] = [
  {
    value: 'year_reg_docno_subject',
    label: 'ปี พ.ศ.-ประเภท-เลขจัดเก็บ-เลขที่เอกสาร-เรื่อง',
    note: 'เรียงลำดับตามเลขจัดเก็บได้ตรงตัวและตรวจสอบย้อนกลับกับเอกสารฉบับจริงได้ง่าย',
  },
  {
    value: 'date_type_reg_subject',
    label: 'วันที่ลงนาม(YYYYMMDD)-ประเภท-เลขจัดเก็บ-เรื่อง',
    note: 'เรียงไฟล์ตามลำดับวันที่ลงนามอัตโนมัติในหน้า Google Drive',
  },
  {
    value: 'reg_dept_subject',
    label: 'ปี พ.ศ.-เลขจัดเก็บ-กลุ่มงาน-เรื่อง',
    note: 'ชื่อไฟล์สั้น อ่านง่ายเมื่อแชร์ลิงก์ภายในหน่วยงาน',
  },
];

export function DriveBlueprint({
  config,
  isLiveMode,
  onUpdateConfig,
  onSyncFolders,
  onGoScript,
}: DriveBlueprintProps) {
  const [newDept, setNewDept] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [syncError, setSyncError] = useState('');

  const sampleFileName = useMemo(
    () =>
      buildStandardFileName(config, {
        fiscalYearBE: config.fiscalYearBE,
        registerType: 'command',
        registerNo: `038/${config.fiscalYearBE}`,
        docNumber: `คำสั่งที่38_${config.fiscalYearBE}`,
        docDate: '2026-12-18',
        department: config.departments[0] || 'กลุ่มงานอำนวยการ',
        subject: 'แต่งตั้งคณะกรรมการจัดเก็บเอกสารประจำปี',
        originalFileName: 'signed-command.pdf',
      }),
    [config]
  );

  const handleAddDept = () => {
    const trimmed = newDept.trim();
    if (!trimmed) return;
    if (config.departments.includes(trimmed)) {
      setNewDept('');
      return;
    }
    onUpdateConfig({ ...config, departments: [...config.departments, trimmed] });
    setNewDept('');
  };

  const handleRemoveDept = (dept: string) => {
    if (config.departments.length <= 1) return;
    onUpdateConfig({
      ...config,
      departments: config.departments.filter((d) => d !== dept),
    });
  };

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage('');
    setSyncError('');
    try {
      const res = await onSyncFolders();
      setSyncMessage(res.message);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'ไม่สามารถสร้างโฟลเดอร์ได้');
    } finally {
      setSyncing(false);
    }
  };

  const registerKeys = Object.keys(REGISTER_TYPE_META) as RegisterType[];

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      {/* Configuration Column */}
      <div className="space-y-6 lg:col-span-7">
        {/* Root Folder & Year */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">โครงสร้างโฟลเดอร์ Google Drive</h2>
          <p className="mt-1 text-sm text-slate-500">
            การปรับค่าในหน้านี้จะอัปเดตโค้ด <span className="font-mono">Code.gs</span> และตัวอย่างพาธปลายทางโดยอัตโนมัติ
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600">
                ชื่อโฟลเดอร์หลัก (Root Folder)
              </label>
              <input
                type="text"
                value={config.rootFolderName}
                onChange={(e) => onUpdateConfig({ ...config, rootFolderName: e.target.value })}
                placeholder="SIGNED_DOC_ARCHIVE"
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                ปี พ.ศ. ตั้งต้นสำหรับการสร้างโฟลเดอร์
              </label>
              <input
                type="number"
                min={2550}
                max={2650}
                value={config.fiscalYearBE}
                onChange={(e) =>
                  onUpdateConfig({ ...config, fiscalYearBE: Number(e.target.value) || 2569 })
                }
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6">
            <label className="block text-xs font-medium text-slate-600">
              รูปแบบการจัดหมวดหมู่โฟลเดอร์ย่อย
            </label>
            <div className="mt-2 space-y-2">
              {GROUPING_OPTIONS.map((opt) => {
                const selected = config.folderGrouping === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors ${
                      selected
                        ? 'border-[#1E3A5F] bg-slate-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50/70'
                    }`}
                  >
                    <input
                      type="radio"
                      name="folderGrouping"
                      checked={selected}
                      onChange={() => onUpdateConfig({ ...config, folderGrouping: opt.value })}
                      className="mt-1 h-4 w-4 text-[#1E3A5F]"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">{opt.label}</div>
                      <div className="mt-0.5 break-all font-mono text-xs text-slate-600">
                        {opt.path
                          .replace('SIGNED_DOC_ARCHIVE', config.rootFolderName || 'SIGNED_DOC_ARCHIVE')
                          .replace('2569', String(config.fiscalYearBE))}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">{opt.note}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Naming Pattern */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">มาตรฐานการตั้งชื่อไฟล์</h3>
          <p className="mt-1 text-sm text-slate-500">
            สคริปต์จะตัดอักขระพิเศษที่อาจทำให้เปิดไฟล์ยาก และเปลี่ยนชื่อไฟล์อัตโนมัติก่อนบันทึกลง Google Drive
          </p>
          <div className="mt-4 space-y-2">
            {NAMING_OPTIONS.map((opt) => {
              const selected = config.namingPattern === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors ${
                    selected
                      ? 'border-[#1E3A5F] bg-slate-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50/70'
                  }`}
                >
                  <input
                    type="radio"
                    name="namingPattern"
                    checked={selected}
                    onChange={() => onUpdateConfig({ ...config, namingPattern: opt.value })}
                    className="mt-1 h-4 w-4 text-[#1E3A5F]"
                  />
                  <div>
                    <div className="text-sm font-medium text-slate-900">{opt.label}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{opt.note}</div>
                  </div>
                </label>
              );
            })}
          </div>
          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
            <div className="text-slate-500">ตัวอย่างชื่อไฟล์ผลลัพธ์</div>
            <div className="mt-1 break-all font-mono font-medium text-slate-900">
              {sampleFileName}
            </div>
          </div>
        </div>

        {/* Departments */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">รายชื่อกลุ่มงาน / แฟ้มหน่วยงานย่อย</h3>
          <p className="mt-1 text-sm text-slate-500">
            ใช้สำหรับสร้างโฟลเดอร์ย่อยและแสดงตัวเลือกผู้ปฏิบัติในฟอร์มลงทะเบียน
          </p>

          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddDept();
                }
              }}
              placeholder="เพิ่มกลุ่มงานใหม่ เช่น กองช่าง หรือ งานประชาสัมพันธ์"
              className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddDept}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#162C49]"
            >
              <Plus className="h-4 w-4" />
              เพิ่ม
            </button>
          </div>

          <ul className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
            {config.departments.map((dept) => (
              <li key={dept} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-slate-800">{dept}</span>
                <button
                  type="button"
                  disabled={config.departments.length <= 1}
                  onClick={() => handleRemoveDept(dept)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-700 disabled:opacity-30"
                  aria-label={`ลบ ${dept}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Live Folder Tree Preview */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900">แผนผังโฟลเดอร์ Google Drive</h3>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              พ.ศ. {config.fiscalYearBE}
            </span>
          </div>

          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50/70 p-4 font-mono text-xs leading-relaxed text-slate-800">
            <div className="flex items-center gap-2 font-semibold text-[#1E3A5F]">
              <Folder className="h-4 w-4 shrink-0" />
              <span>{config.rootFolderName || 'SIGNED_DOC_ARCHIVE'}/</span>
            </div>

            <div className="ml-5 mt-1.5 border-l border-slate-300 pl-3">
              <div className="flex items-center gap-2 font-medium text-slate-900">
                <Folder className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span>{config.fiscalYearBE}/</span>
              </div>

              {config.folderGrouping === 'year_dept_type' ? (
                <div className="ml-4 mt-1.5 space-y-2 border-l border-slate-300 pl-3">
                  {config.departments.slice(0, 4).map((dept) => (
                    <div key={dept}>
                      <div className="flex items-center gap-2 text-slate-800">
                        <Folder className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{dept}/</span>
                      </div>
                      <div className="ml-4 mt-1 space-y-0.5 text-slate-500">
                        {registerKeys.slice(0, 3).map((k) => (
                          <div key={k}>├─ {REGISTER_TYPE_META[k].folderName}/</div>
                        ))}
                        <div>└─ ... (+1 ประเภท)</div>
                      </div>
                    </div>
                  ))}
                  {config.departments.length > 4 && (
                    <div className="text-slate-500">
                      ... และอีก {config.departments.length - 4} กลุ่มงาน
                    </div>
                  )}
                </div>
              ) : (
                <div className="ml-4 mt-1.5 space-y-2 border-l border-slate-300 pl-3">
                  {registerKeys.map((k, idx) => (
                    <div key={k}>
                      <div className="flex items-center gap-2 text-slate-800">
                        <Folder className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{REGISTER_TYPE_META[k].folderName}/</span>
                      </div>
                      {config.folderGrouping === 'year_type_dept' && idx < 2 && (
                        <div className="ml-4 mt-1 space-y-0.5 text-slate-500">
                          {config.departments.slice(0, 3).map((dept, dIdx) => (
                            <div key={dept}>
                              {dIdx === Math.min(2, config.departments.length - 1) ? '└─ ' : '├─ '}
                              {dept}/
                            </div>
                          ))}
                          {config.departments.length > 3 && (
                            <div className="pl-3">... (+{config.departments.length - 3} กลุ่มงาน)</div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {isLiveMode ? (
              <button
                type="button"
                disabled={syncing}
                onClick={handleSync}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#162C49] disabled:opacity-50"
              >
                {syncing ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <FolderPlus className="h-4 w-4" />
                )}
                {syncing
                  ? 'กำลังสร้างโฟลเดอร์บน Google Drive...'
                  : `สร้างโฟลเดอร์ปี พ.ศ. ${config.fiscalYearBE} ใน Drive จริง`}
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoScript}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#162C49]"
              >
                นำไปสร้างโค้ด Apps Script
              </button>
            )}

            {syncMessage && (
              <div className="text-xs font-medium text-green-700">{syncMessage}</div>
            )}
            {syncError && <div className="text-xs font-medium text-red-700">{syncError}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
