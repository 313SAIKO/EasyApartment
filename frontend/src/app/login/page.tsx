"use client";

import { useState, ChangeEvent, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Building2,
  KeyRound,
  ShieldCheck,
  FileText,
  Wrench,
  Home as HomeIcon,
} from "lucide-react";

export default function Home() {
  const router = useRouter();
  const { login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e?: FormEvent) {
    if (e) e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await login(email, password);
      if (!result.ok) {
        setError(result.message ?? "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }
      // Client-side navigation keeps the in-memory session; a full page load
      // here would immediately rotate the refresh cookie again.
      router.replace(result.role === "admin" ? "/admin" : "/tenant/dashboard");
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#f6f6fa] text-[#252a63]">
      <header className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 px-5 py-6 sm:px-10 lg:py-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5653ec] text-white shadow-[0_6px_16px_#5653ec26]">
            <Building2 aria-hidden="true" size={25} strokeWidth={1.8} />
          </span>
          <div>
            <p className="text-lg font-bold tracking-tight sm:text-xl">
              EasyApartment<span className="text-[#5653ec]">.</span>
            </p>
            <p className="mt-0.5 text-xs text-[#72758e]">
              พื้นที่ของทุกเรื่องที่พัก
            </p>
          </div>
        </div>
        <span className="hidden rounded-full border border-[#e1e1f0] bg-white px-4 py-2 text-xs font-medium text-[#626580] sm:inline-flex">
          สำหรับผู้ดูแลและผู้เช่า
        </span>
      </header>

      <main className="mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-8 px-5 pt-3 pb-8 sm:px-10 sm:pt-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)] lg:gap-14 lg:pt-2 lg:pb-12">
        <section
          aria-label="ยินดีต้อนรับสู่ EasyApartment"
          className="min-w-0 lg:pr-3"
        >
          <div className="mb-5 hidden w-fit items-center gap-2 rounded-full border border-[#deddf8] bg-[#eeedff] px-3 py-2 text-xs font-semibold text-[#5653b7] sm:flex">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#7671ec]"
              aria-hidden="true"
            />
            ให้ทุกวันของการดูแลที่พักง่ายขึ้น
          </div>
          <h1 className="text-[clamp(1.8rem,4.4vw,3.5rem)] font-bold leading-[1.4] tracking-tight text-[#252a63]">
            ทุกเรื่องที่พัก
            <br className="hidden lg:block" />{" "}
            <span className="text-[#5653ec]">ดูแลได้ง่ายขึ้น</span>
          </h1>
          <p className="mt-3 max-w-[43ch] text-sm leading-7 text-[#626580] sm:mt-5 sm:text-base">
            ห้องพัก สัญญา ค่าเช่า และงานซ่อม
            <br className="hidden sm:block" />{" "}
            เชื่อมต่อผู้ดูแลกับผู้เช่าในพื้นที่เดียว
          </p>
          <div
            className="relative mt-8 hidden lg:mt-7 lg:block"
            aria-hidden="true"
          >
            <div className="relative overflow-hidden rounded-[32px] border border-[#e3e1f7] bg-[#eae8fc]">
              <span className="absolute -top-12 -right-7 h-48 w-48 rounded-full border-[28px] border-[#dedbf9]" />
              <BuildingIllustration />
              <div className="absolute top-6 left-5 flex items-center gap-3 rounded-2xl border border-white bg-white px-4 py-3 shadow-[0_8px_28px_#3733770d]">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff1d6] text-[#946224]">
                  <HomeIcon size={21} strokeWidth={1.7} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#252a63]">
                    ที่พักที่ดูแลง่าย
                  </p>
                  <p className="mt-1 text-xs text-[#72758e]">
                    เริ่มจากการจัดการที่เป็นระบบ
                  </p>
                </div>
              </div>
              <div className="absolute right-5 bottom-5 flex items-center gap-2 rounded-xl bg-[#252a63] px-3.5 py-3 text-xs font-medium text-white shadow-sm">
                <ShieldCheck size={16} className="text-[#d5d2ff]" />
                ทุกหน้าที่ ในพื้นที่เดียว
              </div>
            </div>
          </div>
          <div className="mt-5 hidden flex-wrap gap-x-5 gap-y-3 text-xs font-medium text-[#626580] lg:mt-6 lg:flex">
            {[
              { label: "ห้องพักและสัญญา", icon: Building2 },
              { label: "บิลค่าเช่า", icon: FileText },
              { label: "งานแจ้งซ่อม", icon: Wrench },
            ].map(({ label, icon: Icon }) => (
              <span key={label} className="inline-flex items-center gap-2">
                <Icon aria-hidden="true" size={16} className="text-[#7773d3]" />
                {label}
              </span>
            ))}
          </div>
        </section>

        <section
          aria-label={
            mode === "login" ? "เข้าสู่ระบบ" : "ช่วยเหลือเรื่องรหัสผ่าน"
          }
          className="ui-enter mx-auto w-full max-w-[480px] min-w-0 rounded-[28px] border border-[#e6e5f0] bg-white p-6 shadow-[0_18px_60px_#252a6309] sm:p-9 lg:p-10"
        >
          <span className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eeedff] text-[#5653ec]">
            <KeyRound size={23} aria-hidden="true" strokeWidth={1.8} />
          </span>
          {mode === "login" ? (
            <>
              <h2 className="text-2xl font-bold leading-relaxed tracking-tight text-[#252a63] sm:text-[28px]">
                ยินดีต้อนรับกลับมา
              </h2>
              <p className="mt-2 mb-7 text-sm leading-6 text-[#72758e]">
                เข้าสู่ระบบเพื่อจัดการเรื่องที่พักของคุณ
              </p>
              <form
                className="space-y-5"
                onSubmit={handleLogin}
                aria-busy={busy}
              >
                <Input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setEmail(event.target.value)
                  }
                />
                <Input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setPassword(event.target.value)
                  }
                />
                {error && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-left text-sm leading-6 text-rose-800"
                  >
                    {error}
                  </p>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="min-h-11 rounded-lg px-1 text-sm font-semibold text-[#5653c9] underline-offset-4 hover:underline focus-visible:outline-[#5653ec]"
                  >
                    ลืมรหัสผ่าน?
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-13 w-full items-center justify-center gap-3 rounded-xl bg-[#5653ec] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_6px_18px_#5653ec24] transition-colors hover:bg-[#4541ca] active:bg-[#3834b7] focus-visible:outline-[#5653ec]"
                >
                  {busy ? (
                    <Loader2
                      aria-hidden="true"
                      size={19}
                      className="animate-spin"
                    />
                  ) : null}
                  {busy ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
                  {!busy && <ArrowRight aria-hidden="true" size={18} />}
                </button>
              </form>
              <div className="mt-7 border-t border-[#eeedf5] pt-5">
                <p className="flex items-center gap-2 text-xs font-medium text-[#72758e]">
                  <ShieldCheck
                    aria-hidden="true"
                    size={16}
                    className="shrink-0 text-[#8b88c4]"
                  />
                  ช่องทางเข้าสู่ระบบสำหรับผู้ดูแลและผู้เช่า
                </p>
                <p className="mt-3 text-xs leading-6 text-[#72758e]">
                  ผู้เช่าใหม่? ติดต่อผู้ดูแลเพื่อรับบัญชีเข้าใช้งาน
                </p>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-bold leading-relaxed text-[#252a63]">
                ลืมรหัสผ่าน?
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#626580]">
                หากคุณเป็นผู้เช่า
                ให้ติดต่อผู้ดูแลอพาร์ตเมนต์และแจ้งอีเมลที่ใช้สมัคร
                หลังตรวจสอบตัวตน ผู้ดูแลจะสร้างรหัสผ่านชั่วคราวให้คุณ
              </p>
              <div className="mt-5 rounded-2xl border border-[#e5e3f7] bg-[#f6f5ff] p-4 text-sm leading-7 text-[#626580]">
                เข้าสู่ระบบด้วยรหัสผ่านชั่วคราว แล้วเปลี่ยนรหัสผ่านในหน้า
                “บัญชีของฉัน”
              </div>
              <p className="mt-5 text-xs leading-6 text-[#72758e]">
                ระบบสาธิตนี้ไม่มีบริการส่งอีเมลรีเซ็ตอัตโนมัติ
                หากเป็นบัญชีผู้ดูแล ให้ติดต่อผู้ดูแลระบบที่ติดตั้งโปรเจกต์
              </p>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="mt-7 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#dedcf4] bg-white px-4 py-3 text-sm font-semibold text-[#5653c9] hover:bg-[#f5f4ff] focus-visible:outline-[#5653ec]"
              >
                <ArrowLeft aria-hidden="true" size={17} />
                กลับเข้าสู่ระบบ
              </button>
            </>
          )}
        </section>
      </main>
      <footer className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-6 text-xs leading-6 text-[#6c708a] sm:px-10">
        <span>© 2026 EasyApartment</span>
        <span>จัดการที่พัก ให้มีเวลามากขึ้น</span>
      </footer>
    </div>
  );
}

function Input({
  placeholder,
  type = "text",
  value,
  onChange,
}: {
  placeholder: string;
  type?: string;
  value?: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const [visible, setVisible] = useState(false);
  const passwordField = type === "password";
  const id = passwordField ? "login-password" : "login-email";
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2.5 block text-sm font-semibold text-[#3b3f6f]"
      >
        {passwordField ? "รหัสผ่าน" : "อีเมล"}
      </label>
      <div className="relative">
        <input
          id={id}
          required
          autoComplete={passwordField ? "current-password" : "username"}
          type={passwordField && visible ? "text" : type}
          value={value}
          placeholder={placeholder}
          onChange={onChange}
          className={`min-h-13 w-full min-w-0 rounded-xl border border-[#8b8faa] bg-[#fdfdff] px-4 py-3.5 text-base leading-6 text-[#252a63] placeholder:text-[#6c708a] focus:border-[#7772ed] focus:ring-4 focus:ring-[#5653ec12] focus-visible:outline-[#5653ec] ${passwordField ? "pr-14" : ""}`}
        />
        {passwordField && (
          <button
            type="button"
            aria-label={visible ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
            aria-pressed={visible}
            aria-controls={id}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-1 right-1 flex w-11 items-center justify-center rounded-lg text-[#777b99] hover:bg-[#eeedff] hover:text-[#5653ec] focus-visible:outline-[#5653ec]"
          >
            {visible ? (
              <EyeOff size={19} aria-hidden="true" />
            ) : (
              <Eye size={19} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

function BuildingIllustration() {
  return (
    <svg
      viewBox="0 0 560 320"
      fill="none"
      className="relative block w-full"
      focusable="false"
    >
      <ellipse cx="308" cy="286" rx="203" ry="17" fill="#d5d1f1" />
      <path
        d="M88 275H479"
        stroke="#bdb7e7"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M166 83 225 57h163l-60 26H166Z" fill="#7770dc" />
      <path d="m328 83 60-26v218h-60V83Z" fill="#b5adf0" />
      <rect x="166" y="83" width="162" height="192" rx="3" fill="#fff" />
      <path d="M346 126 393 106h76l-47 20h-76Z" fill="#8e85e1" />
      <path d="m422 126 47-20v169h-47V126Z" fill="#a39ae9" />
      <path d="M346 126h76v149h-76V126Z" fill="#ddd8ff" />
      <rect x="157" y="77" width="179" height="14" rx="4" fill="#252a63" />
      <path d="m336 77 58-25v14l-58 25V77Z" fill="#44417d" />
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) => (
          <g key={`${row}-${col}`}>
            <rect
              x={186 + col * 44}
              y={109 + row * 44}
              width="27"
              height="29"
              rx="4"
              fill={(row + col) % 3 === 0 ? "#ffe2a9" : "#dbd7fa"}
            />
            <path
              d={`M${199.5 + col * 44} ${109 + row * 44}v29`}
              stroke="white"
              strokeWidth="2"
            />
          </g>
        )),
      )}
      {[0, 1, 2].map((row) => (
        <g key={row}>
          <path
            d={`m347 ${108 + row * 44} 21-9v27l-21 9v-27Z`}
            fill="#ded9fb"
          />
          <path
            d={`m381 ${142 + row * 40} 20-8v25l-20 8v-25Z`}
            fill="#f5f3ff"
          />
        </g>
      ))}
      <path d="M228 245a19 19 0 0 1 38 0v30h-38v-30Z" fill="#5653ec" />
      <path d="M247 232v43" stroke="#aaa3ff" strokeWidth="2" />
      <circle cx="255" cy="254" r="2" fill="#fff" />
      <rect x="175" y="270" width="144" height="7" rx="3" fill="#ece9fd" />
      <path
        d="M122 276v-48"
        stroke="#6d7198"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M122 254c-31 0-39-27-29-40 15 0 31 13 29 40Z" fill="#f3a18b" />
      <path d="M123 240c0-30 14-48 28-47 9 18-2 38-28 47Z" fill="#f4bc94" />
      <path d="M112 275h21l5 10h-31l5-10Z" fill="#aaa3db" />
      <path
        d="M448 276v-38"
        stroke="#6d7198"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M449 258c21-2 29-22 22-32-13 3-23 17-22 32Z" fill="#f3a18b" />
      <path d="M447 248c-14-7-16-24-9-30 11 7 15 19 9 30Z" fill="#f4bc94" />
      <rect x="437" y="274" width="23" height="12" rx="4" fill="#aaa3db" />
      <circle cx="478" cy="60" r="17" fill="#ffe2a9" />
      <path
        d="M476 56v8m-4-4h8"
        stroke="#b68b45"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="m88 121 6-5m-3-6v12"
        stroke="#a49bdf"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="404" cy="35" r="4" fill="#f3a18b" />
    </svg>
  );
}
