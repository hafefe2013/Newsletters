import { FormEvent, useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';

interface OfficerLoginModalProps {
  open: boolean;
  organizationName: string;
  onClose: () => void;
  onSubmitToken: (token: string) => Promise<{ ok: boolean; message: string }>;
}

export function OfficerLoginModal({
  open,
  organizationName,
  onClose,
  onSubmitToken,
}: OfficerLoginModalProps) {
  const [token, setToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) {
      setToken('');
      setErrorMsg('');
      return;
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!token.trim()) {
      setErrorMsg('กรุณากรอกรหัสผ่านเจ้าหน้าที่');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onSubmitToken(token.trim());
      if (!res.ok) {
        setErrorMsg(res.message || 'รหัสผ่านเจ้าหน้าที่ไม่ถูกต้อง');
      } else {
        setToken('');
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="เข้าสู่ระบบเจ้าหน้าที่"
    >
      <div
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[#1E3A5F]">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">เข้าสู่ระบบเจ้าหน้าที่</h2>
              <p className="text-xs text-slate-500">{organizationName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="ปิดหน้าต่างเข้าสู่ระบบ"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-600">
          บุคคลทั่วไปสามารถเปิดดูและพิมพ์เอกสารได้ทันทีโดยไม่ต้องเข้าสู่ระบบ หากต้องการเพิ่ม แก้ไข ลบ หรือตั้งค่าระบบ กรุณายืนยันรหัสผ่านเจ้าหน้าที่ (<span className="font-mono">SECRET_TOKEN</span> ในไฟล์ <span className="font-mono">Code.gs</span>)
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="officer-token-input" className="block text-xs font-medium text-slate-700">
              รหัสผ่านเจ้าหน้าที่ (SECRET_TOKEN)
            </label>
            <input
              id="officer-token-input"
              type="password"
              autoFocus
              autoComplete="current-password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="กรอกรหัสผ่านที่ตั้งไว้ใน Code.gs"
              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#162C49] disabled:opacity-50"
            >
              {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
