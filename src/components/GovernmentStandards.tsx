import {
  ARCHIVAL_STAGE_OPTIONS,
  GAS_BEST_PRACTICES,
  OFFICIAL_FORMS_REFERENCE,
  REFERENCE_SYSTEM_EXAMPLES,
  RETENTION_META,
} from '../data/standards';
import { RetentionPolicy } from '../types/document';

interface GovernmentStandardsProps {
  onGoScript: () => void;
  onGoCreate: () => void;
}

export function GovernmentStandards({ onGoScript, onGoCreate }: GovernmentStandardsProps) {
  const retentionKeys: RetentionPolicy[] = ['ห้ามทำลาย', '10 ปี', '5 ปี', '1 ปี'];

  return (
    <div className="space-y-8">
      {/* Intro */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="max-w-3xl">
          <h2 className="text-xl font-semibold text-slate-900">
            ตัวอย่างระบบจัดเก็บเอกสารที่ลงนามภายในหน่วยงาน
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            สรุปแนวปฏิบัติเฉพาะด้านการจัดเก็บเอกสารจากระเบียบสำนักนายกรัฐมนตรีว่าด้วยงานสารบรรณ (หมวด 3)
            ร่วมกับสถาปัตยกรรมบน Google Apps Script และ Google Drive
            เพื่อใช้จัดเก็บคำสั่ง ประกาศ บันทึกข้อความ และเอกสารลงนามภายในหน่วยงานอย่างเป็นระบบ
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoCreate}
            className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            ทดลองจัดเก็บเอกสาร
          </button>
          <button
            type="button"
            onClick={onGoScript}
            className="whitespace-nowrap rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#162C49]"
          >
            เปิดโค้ด Apps Script
          </button>
        </div>
      </div>

      {/* Section 1: Reference Architectures */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          1. เปรียบเทียบรูปแบบระบบจัดเก็บเอกสารราชการที่ใช้จริง
        </h3>
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">รูปแบบระบบ</th>
                <th className="px-4 py-3">กลุ่มหน่วยงานที่เหมาะสม</th>
                <th className="px-4 py-3">การจัดเก็บข้อมูลและไฟล์</th>
                <th className="px-4 py-3">ข้อดี</th>
                <th className="px-5 py-3">ข้อจำกัดที่ควรคำนึง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {REFERENCE_SYSTEM_EXAMPLES.map((item) => (
                <tr key={item.name} className="align-top">
                  <td className="px-5 py-4 font-medium text-slate-900">{item.name}</td>
                  <td className="px-4 py-4 text-xs leading-relaxed text-slate-700">
                    {item.agencyType}
                  </td>
                  <td className="px-4 py-4 text-xs leading-relaxed text-slate-700">
                    {item.storageModel}
                  </td>
                  <td className="px-4 py-4 text-xs leading-relaxed text-slate-700">
                    {item.strengths}
                  </td>
                  <td className="px-5 py-4 text-xs leading-relaxed text-slate-600">
                    {item.limitations}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: 3 Archival Stages */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          2. ระยะการจัดเก็บหนังสือราชการ 3 ระยะ (หมวด 3)
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {ARCHIVAL_STAGE_OPTIONS.map((stage, idx) => (
            <div key={stage.value} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">ระยะที่ {idx + 1}</div>
              <div className="mt-1.5 text-base font-semibold text-slate-900">{stage.value}</div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{stage.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Retention Period & Stamps */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <h3 className="text-base font-semibold text-slate-900">
            3. เกณฑ์อายุการเก็บหนังสือ (ข้อ 57) และตราประทับ
          </h3>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="whitespace-nowrap px-4 py-3">อายุการเก็บ</th>
                  <th className="whitespace-nowrap px-4 py-3">ตราประทับ</th>
                  <th className="px-4 py-3">เกณฑ์การพิจารณา</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {retentionKeys.map((key) => {
                  const meta = RETENTION_META[key];
                  return (
                    <tr key={key} className="align-top">
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-900">
                        {meta.summary}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold">
                        <span className={meta.ink === 'red' ? 'text-red-700' : 'text-blue-700'}>
                          {meta.ink === 'red' ? 'หมึกแดง: ห้ามทำลาย' : 'หมึกน้ำเงิน: เก็บถึง พ.ศ.'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs leading-relaxed text-slate-600">
                        {meta.criteria}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-6">
          <h3 className="text-base font-semibold text-slate-900">
            4. แบบฟอร์มท้ายระเบียบที่แปลงเป็นโครงสร้างข้อมูล
          </h3>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="whitespace-nowrap px-4 py-3">แบบ</th>
                  <th className="whitespace-nowrap px-4 py-3">ชื่อแบบฟอร์ม</th>
                  <th className="px-4 py-3">การนำไปใช้ในระบบดิจิทัล</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {OFFICIAL_FORMS_REFERENCE.map((form) => (
                  <tr key={form.code} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-slate-900">
                      {form.code}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-800">
                      {form.name}
                    </td>
                    <td className="px-4 py-3 text-xs leading-relaxed text-slate-600">
                      {form.usage}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 4: Apps Script Engineering Best Practices */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          5. แนวทางออกแบบโค้ด Google Apps Script ให้เสถียรและปลอดภัย
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {GAS_BEST_PRACTICES.map((bp, idx) => (
            <div key={bp.title} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="text-sm font-semibold text-slate-900">
                {idx + 1}. {bp.title}
              </div>
              <div className="mt-2.5 text-xs leading-relaxed text-slate-600">
                <span className="font-medium text-slate-800">ปัญหาที่พบบ่อย:</span> {bp.problem}
              </div>
              <div className="mt-2 text-xs leading-relaxed text-slate-700">
                <span className="font-medium text-[#1E3A5F]">วิธีแก้ในโค้ดชุดนี้:</span> {bp.solution}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
