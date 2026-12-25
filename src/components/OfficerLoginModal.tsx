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
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2B]/55 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="เข้าสู่ระบบเจ้าหน้าที่"
    >
      <div
        className="w-full max-w-md rounded border border-[#D8D2C6] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#ECE8DF] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[#182B42] text-[#D8BA80]">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-doc text-[17px] font-bold leading-tight text-[#182B42]">
                เข้าสู่ระบบเจ้าหน้าที่
              </h2>
              <p className="mt-0.5 text-xs text-[#646B75]">{organizationName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded text-[#6B727C] hover:bg-[#F4F2ED] hover:text-[#182B42]"
            aria-label="ปิดหน้าต่างเข้าสู่ระบบ"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-[12.5px] leading-relaxed text-[#525862]">
          บุคคลทั่วไปสามารถเปิดดูและพิมพ์เอกสารได้ทันทีโดยไม่ต้องเข้าสู่ระบบ หากต้องการเพิ่ม แก้ไข ลบ หรือตั้งค่าระบบ กรุณากรอกรหัสผ่านเจ้าหน้าที่ (<span className="font-mono text-[#182B42]">SECRET_TOKEN</span> ในไฟล์ <span className="font-mono text-[#182B42]">Code.gs</span>)
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="officer-token-input"
              className="block text-xs font-medium text-[#3C434D]"
            >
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
              className="mt-1.5 h-10 w-full rounded border border-[#D4CEC2] bg-[#FAF8F4] px-3 font-mono text-sm text-[#1A2029] focus:border-[#182B42] focus:bg-white focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded border border-[#E6C5C5] bg-[#FDF3F3] px-3 py-2 text-xs font-medium text-[#8B1E1E]">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[#D4CEC2] bg-white px-4 py-2 text-xs font-medium text-[#3C434D] hover:bg-[#FAF8F4]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-[#182B42] px-4 py-2 text-xs font-medium text-[#FBF9F4] hover:bg-[#101F31] disabled:opacity-50"
            >
              {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
