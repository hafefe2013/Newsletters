import { useState } from 'react';
import { Check, Copy, RefreshCw, RotateCcw } from 'lucide-react';
import { ConnectionTestResult, GasConfig } from '../types/document';
import { buildViewerShareUrl, isValidGasUrl, testGasConnection } from '../utils/gasClient';

interface ConnectionSettingsProps {
  config: GasConfig;
  isLiveMode: boolean;
  onUpdateConfig: (next: GasConfig) => void;
  onSyncFromGas: () => Promise<void>;
  onResetSampleData: () => void;
  onGoScript: () => void;
}

export function ConnectionSettings({
  config,
  isLiveMode,
  onUpdateConfig,
  onSyncFromGas,
  onResetSampleData,
  onGoScript,
}: ConnectionSettingsProps) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);

  const urlLooksValid = !config.webAppUrl.trim() || isValidGasUrl(config.webAppUrl);
  const viewerShareUrl = isValidGasUrl(config.webAppUrl)
    ? buildViewerShareUrl(config.webAppUrl)
    : '';

  const handleCopyShareUrl = async () => {
    if (!viewerShareUrl) return;
    try {
      await navigator.clipboard.writeText(viewerShareUrl);
      setCopiedShareUrl(true);
      window.setTimeout(() => setCopiedShareUrl(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testGasConnection(config);
      setTestResult(result);
    } finally {
      setTesting(false);
    }
  };

  const handlePullData = async () => {
    setSyncing(true);
    setSyncStatus('');
    try {
      await onSyncFromGas();
      setSyncStatus('ดึงข้อมูลล่าสุดจาก Google Sheets เรียบร้อยแล้ว');
    } catch (err) {
      setSyncStatus(err instanceof Error ? err.message : 'ดึงข้อมูลไม่สำเร็จ');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
        {/* Apps Script Endpoint */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                การเชื่อมต่อ Google Apps Script Web App
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                วาง Web App URL ที่ได้จากการ Deploy โค้ด <span className="font-mono">Code.gs</span> เพื่อใช้งานร่วมกับ Google Drive และ Google Sheets จริง
              </p>
            </div>
            <button
              type="button"
              onClick={onGoScript}
              className="whitespace-nowrap text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              ดูโค้ด Code.gs
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Web App URL (ลงท้ายด้วย /exec)
              </label>
              <input
                type="url"
                value={config.webAppUrl}
                onChange={(e) => onUpdateConfig({ ...config, webAppUrl: e.target.value })}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className={`mt-1.5 w-full rounded-md border bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:outline-none ${
                  urlLooksValid
                    ? 'border-slate-300 focus:border-[#1E3A5F]'
                    : 'border-red-400 focus:border-red-600'
                }`}
              />
              {!urlLooksValid && (
                <p className="mt-1 text-xs text-red-700">
                  URL ต้องขึ้นต้นด้วย https://script.google.com/macros/s/ และลงท้ายด้วย /exec
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                รหัสผ่านเจ้าหน้าที่ / SECRET_TOKEN (แนะนำให้ตั้งให้ตรงกับใน Code.gs)
              </label>
              <input
                type="password"
                value={config.secretToken}
                onChange={(e) => onUpdateConfig({ ...config, secretToken: e.target.value })}
                placeholder="ตั้งใน Code.gs เพื่อบังคับล็อกอินก่อนเพิ่ม/แก้ไข/ลบ"
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-500">
                ระบบจะไม่บันทึกรหัสผ่านนี้ลงเครื่องถาวร และเมื่อผู้อื่นเปิดลิงก์จะต้องกรอกรหัสนี้หากต้องการเพิ่ม/แก้ไข/ลบเอกสาร
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={testing || !config.webAppUrl.trim()}
                onClick={handleTest}
                className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#162C49] disabled:opacity-50"
              >
                {testing && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                ทดสอบการเชื่อมต่อ
              </button>

              {isLiveMode && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handlePullData}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  ดึงทะเบียนจาก Google Sheets
                </button>
              )}

              {config.webAppUrl.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateConfig({ ...config, webAppUrl: '' });
                    setTestResult(null);
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  ตัดการเชื่อมต่อ (กลับไปใช้ข้อมูลต้นแบบ)
                </button>
              )}
            </div>

            {testResult && (
              <div
                className={`rounded-md border px-4 py-3 text-xs ${
                  testResult.ok
                    ? 'border-green-200 bg-green-50 text-green-800'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                <div className="font-semibold">
                  {testResult.ok ? 'เชื่อมต่อสำเร็จ' : 'เชื่อมต่อไม่สำเร็จ'}
                  {testResult.latencyMs > 0 && (
                    <span className="ml-2 font-mono font-normal tabular-nums opacity-80">
                      ({testResult.latencyMs} ms)
                    </span>
                  )}
                </div>
                <div className="mt-1">{testResult.message}</div>
                {testResult.serverInfo && (
                  <div className="mt-2 grid grid-cols-1 gap-1 border-t border-green-200/80 pt-2 sm:grid-cols-2">
                    <div>Spreadsheet: {testResult.serverInfo.spreadsheetName}</div>
                    <div>Root Folder: {testResult.serverInfo.rootFolderName}</div>
                    <div className="tabular-nums">
                      จำนวนเอกสาร: {testResult.serverInfo.documentCount ?? 0} รายการ
                    </div>
                    <div>หน่วยงาน: {testResult.serverInfo.organization}</div>
                  </div>
                )}
              </div>
            )}

            {syncStatus && <div className="text-xs font-medium text-slate-700">{syncStatus}</div>}
          </div>
        </div>

        {/* Organization & Backend Config */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">
            ข้อมูลหน่วยงานและพารามิเตอร์สำหรับโค้ด Code.gs
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            ค่าที่แก้ไขที่นี่จะถูกนำไปใส่ในไฟล์ <span className="font-mono">Code.gs</span> และป้ายจัดเก็บเอกสารภายใน (แบบที่ 20) อัตโนมัติ (กรอก <span className="font-mono">SHEET_ID</span>, <span className="font-mono">FOLDER_ID</span> และชีต <span className="font-mono">Newsletters</span> จากโค้ดเดิมไว้ให้แล้ว และยังใช้งานร่วมกับ <span className="font-mono">Index.html</span> เดิมได้ครบทุก endpoint)
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600">ชื่อหน่วยงาน</label>
              <input
                type="text"
                value={config.organizationName}
                onChange={(e) => onUpdateConfig({ ...config, organizationName: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                รหัสพยัญชนะประจำส่วนราชการ
              </label>
              <input
                type="text"
                value={config.departmentCode}
                onChange={(e) => onUpdateConfig({ ...config, departmentCode: e.target.value })}
                placeholder="เช่น มท 0810.2 หรือ ศธ 04002"
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Google Drive Root Folder ID (เว้นว่างให้สร้างอัตโนมัติ)
              </label>
              <input
                type="text"
                value={config.rootFolderId}
                onChange={(e) => onUpdateConfig({ ...config, rootFolderId: e.target.value })}
                placeholder="1AbCdEfGhIjKlMn..."
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Google Spreadsheet ID (เว้นว่างหากผูกกับ Sheet เดิม)
              </label>
              <input
                type="text"
                value={config.spreadsheetId}
                onChange={(e) => onUpdateConfig({ ...config, spreadsheetId: e.target.value })}
                placeholder="1XyZ..."
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">ชื่อแท็บชีตทะเบียน</label>
              <input
                type="text"
                value={config.sheetName}
                onChange={(e) => onUpdateConfig({ ...config, sheetName: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                สิทธิ์การแชร์ไฟล์ที่อัปโหลดลง Drive
              </label>
              <select
                value={config.sharingPermission}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    sharingPermission: e.target.value as GasConfig['sharingPermission'],
                  })
                }
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="private">ส่วนตัวเฉพาะเจ้าของบัญชี (ปลอดภัยสูงสุด)</option>
                <option value="domain_view">ทุกคนในโดเมนองค์กรดูได้</option>
                <option value="anyone_link_view">ทุกคนที่มีลิงก์ดูได้</option>
              </select>
            </div>
          </div>

          <div className="mt-5 space-y-2.5 border-t border-slate-200 pt-5 text-sm text-slate-700">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={config.useScriptLock}
                onChange={(e) => onUpdateConfig({ ...config, useScriptLock: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#1E3A5F]"
              />
              เปิดใช้ LockService ป้องกันเลขจัดเก็บซ้ำเมื่อบันทึกพร้อมกันหลายคน
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={config.autoCreateFolders}
                onChange={(e) =>
                  onUpdateConfig({ ...config, autoCreateFolders: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#1E3A5F]"
              />
              สร้างโฟลเดอร์ย่อยตามปี พ.ศ./ประเภทอัตโนมัติ (หากไม่เลือก ระบบจะอัปโหลดไฟล์ตรงลงใน FOLDER_ID เหมือนโค้ดเดิม)
            </label>
          </div>
        </div>
      </div>

      {/* Right Info Column */}
      <div className="space-y-5 lg:col-span-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">สถานะโหมดการทำงานปัจจุบัน</h3>
          <div className="mt-3 text-sm font-medium text-slate-900">
            {isLiveMode ? 'เชื่อมต่อ Google Apps Script จริง' : 'โหมดข้อมูลต้นแบบในเครื่อง'}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            {isLiveMode
              ? 'การเพิ่มและย้ายเอกสารลงถังขยะต้องยืนยันรหัสผ่านเจ้าหน้าที่ฝั่งเซิร์ฟเวอร์ (SECRET_TOKEN) ส่วนบุคคลทั่วไปดูและพิมพ์ได้อย่างเดียว'
              : 'ข้อมูลทั้งหมดถูกเก็บไว้ในเบราว์เซอร์ (localStorage) เพื่อใช้ทดลองระบบและตรวจความถูกต้องของพาธก่อน Deploy จริง'}
          </p>
        </div>

        {viewerShareUrl && (
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              ลิงก์สำหรับส่งให้ผู้อื่น (อ่านอย่างเดียว)
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              ผู้รับลิงก์จะเปิดดูและพิมพ์เอกสารได้ทันทีโดยไม่ต้องล็อกอิน แต่ไม่สามารถเพิ่ม แก้ไข หรือลบเอกสารได้ (ลิงก์นี้ไม่รวมรหัสผ่านเจ้าหน้าที่)
            </p>
            <div className="mt-3 break-all rounded-md border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-700">
              {viewerShareUrl}
            </div>
            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#1E3A5F] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#162C49]"
            >
              {copiedShareUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedShareUrl ? 'คัดลอกลิงก์ผู้ชมแล้ว' : 'คัดลอกลิงก์สำหรับผู้ชม'}
            </button>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">รีเซ็ตข้อมูลตัวอย่าง</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            คืนค่ารายการเอกสารลงนามตัวอย่างในเครื่องกลับเป็นชุดเริ่มต้น 5 รายการ (ไม่มีผลกับไฟล์บน Google Drive จริง)
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              คืนค่าข้อมูลตัวอย่าง
            </button>
          ) : (
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetSampleData();
                  setConfirmReset(false);
                }}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                ยืนยันคืนค่า
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
