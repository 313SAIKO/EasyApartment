"use client";

import { FormEvent, useState } from "react";
import axios from "axios";
import { KeyRound, ShieldCheck, EyeOff } from "lucide-react";
import api from "@/lib/api";
import { uiError } from "@/lib/ui-error";
import { PageHeader } from "@/components/ui";

export default function AccountRecoveryPage() {
  const [email, setEmail] = useState("");
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [resultEmail, setResultEmail] = useState("");
  const [error, setError] = useState("");

  async function reset(event: FormEvent) {
    event.preventDefault();
    if (!verified || busy) return;
    setBusy(true);
    setError("");
    setPassword("");
    try {
      const { data } = await api.post<{ temporaryPassword: string }>(
        "/users/admin/reset-tenant-password",
        { email: email.trim() },
      );
      setPassword(data.temporaryPassword);
      setResultEmail(email.trim());
      setVerified(false);
    } catch (failure) {
      const status = axios.isAxiosError(failure)
        ? failure.response?.status
        : undefined;
      setError(
        status === 404
          ? "ไม่พบบัญชีผู้เช่าที่ใช้อีเมลนี้"
          : status === 403
            ? uiError(failure, "บัญชีนี้รีเซ็ตรหัสผ่านไม่ได้")
            : "รีเซ็ตรหัสผ่านไม่สำเร็จ กรุณาลองอีกครั้ง",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ea-page">
      <PageHeader
        eyebrow="บัญชีผู้ใช้งาน"
        title="กู้บัญชีผู้เช่า"
        description="ช่วยผู้เช่ากลับเข้าสู่ระบบ โดยตรวจสอบตัวตนก่อนสร้างรหัสผ่านชั่วคราว"
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(240px,1fr)]">
        <form onSubmit={reset} className="ea-panel space-y-5">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-blue-50 p-3 text-blue-700">
              <KeyRound size={21} aria-hidden="true" />
            </span>
            <h2 className="text-lg font-semibold text-slate-900">
              รีเซ็ตรหัสผ่าน
            </h2>
          </div>
          <label className="grid gap-2">
            <span className="ea-label">อีเมลผู้เช่า</span>
            <input
              type="email"
              required
              autoComplete="off"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setVerified(false);
                setPassword("");
              }}
              disabled={busy}
              className="ea-field"
              placeholder="tenant@example.com"
            />
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
            <input
              type="checkbox"
              checked={verified}
              onChange={(event) => setVerified(event.target.checked)}
              disabled={busy}
              className="mt-1 h-4 w-4 shrink-0 accent-blue-600"
            />
            <span>ตรวจสอบแล้วว่าผู้ขอรีเซ็ตเป็นเจ้าของบัญชีนี้</span>
          </label>
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={!verified || busy}
            className="ea-btn ea-btn-primary w-full sm:w-auto"
          >
            <KeyRound size={17} aria-hidden="true" />
            {busy ? "กำลังรีเซ็ต…" : "สร้างรหัสผ่านชั่วคราว"}
          </button>
        </form>
        <aside className="ea-panel">
          <ShieldCheck
            size={24}
            className="mb-4 text-blue-700"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-slate-900">
            ก่อนส่งมอบรหัสผ่าน
          </h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-600">
            <li>ตรวจสอบตัวตนและอีเมลของเจ้าของบัญชี</li>
            <li>ระบบจะยกเลิกการเข้าสู่ระบบเดิมทั้งหมด</li>
            <li>
              ส่งรหัสผ่านให้เจ้าของบัญชีโดยตรง และให้เปลี่ยนหลังเข้าสู่ระบบ
            </li>
          </ol>
        </aside>
      </div>
      {password && (
        <div
          role="status"
          className="ea-panel space-y-4 border-emerald-200 bg-emerald-50/40"
        >
          <div className="flex items-center gap-2 text-emerald-800">
            <ShieldCheck size={20} aria-hidden="true" />
            <p className="break-all font-medium">
              รีเซ็ตบัญชี {resultEmail} สำเร็จ
            </p>
          </div>
          <label className="grid gap-2">
            <span className="ea-label">รหัสผ่านชั่วคราว</span>
            <input
              readOnly
              autoComplete="off"
              spellCheck={false}
              value={password}
              onFocus={(event) => event.target.select()}
              className="ea-field font-mono"
            />
          </label>
          <p className="ea-help">
            ส่งรหัสนี้ให้เจ้าของบัญชีโดยตรง และให้เปลี่ยนรหัสผ่านที่หน้า
            “บัญชีของฉัน” หลังเข้าสู่ระบบ
            รหัสนี้จะไม่ถูกเก็บในเบราว์เซอร์เมื่อออกจากหน้านี้
          </p>
          <button
            type="button"
            onClick={() => setPassword("")}
            className="ea-btn ea-btn-secondary"
          >
            <EyeOff size={17} aria-hidden="true" />
            ซ่อนรหัสผ่าน
          </button>
        </div>
      )}
    </section>
  );
}
