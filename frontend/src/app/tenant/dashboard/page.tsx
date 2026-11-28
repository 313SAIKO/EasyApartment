"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  FileText,
  Wrench,
  UserRound,
  LogOut,
  Receipt,
  ArrowRight,
  CircleCheck,
  Headphones,
  KeyRound,
  Clock3,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import { getMyContract } from "@/services/contracts.service";
import { invoiceService } from "@/services/invoice.service";
import axios from "axios";
import PageState from "@/components/PageState";
import { StatusBadge } from "@/components/ui";
import { formatMoney, formatBillingPeriod } from "@/lib/format";
import { uiError } from "@/lib/ui-error";
import ModalAlert from "@/components/ModalAlert";

type LatestInvoice = {
  _id: string;
  createdAt: string;
  billingPeriod: string;
  amounts?: { grandTotal?: number };
  payment?: { status?: string };
  status?: string;
};
export default function TenantDashboard() {
  const { logout, user } = useAuth();
  const [loadError, setLoadError] = useState("");
  const [roomNumber, setRoomNumber] = useState("-");
  const [tenantName, setTenantName] = useState("ผู้เช่า");
  const [latest, setLatest] = useState<LatestInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchDashboardData() {
      try {
        const [contract, invoiceResponse] = await Promise.all([
          getMyContract().catch((error) => {
            if (axios.isAxiosError(error) && error.response?.status === 404)
              return null;
            throw error;
          }),
          invoiceService.getMyInvoices(),
        ]);
        if (cancelled) return;
        setTenantName(
          contract?.tenantId?.profile?.fullName ||
            contract?.tenantId?.email ||
            user?.profile?.fullName ||
            user?.email ||
            "ผู้เช่า",
        );
        setRoomNumber(contract?.roomId?.roomNumber || "-");
        const invoices: LatestInvoice[] = Array.isArray(invoiceResponse)
          ? invoiceResponse
          : invoiceResponse?.data || [];
        setLatest(
          [...invoices].sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          )[0] || null,
        );
      } catch (error) {
        if (!cancelled) setLoadError(uiError(error, "โหลดภาพรวมไม่สำเร็จ"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchDashboardData();
    return () => {
      cancelled = true;
    };
  }, [user?.email, user?.profile?.fullName]);

  const status = latest?.payment?.status || latest?.status || "";
  const canPay = ["pending", "rejected", "overdue"].includes(status);
  const nextStep =
    status === "paid"
      ? "ชำระเงินเรียบร้อยแล้ว ดูรายละเอียดและประวัติบิลได้ทุกเมื่อ"
      : status === "paid_pending_review"
        ? "ส่งหลักฐานเรียบร้อยแล้ว รอผู้ดูแลตรวจสอบ"
        : status === "rejected"
          ? "หลักฐานเดิมถูกปฏิเสธ ตรวจสอบรายละเอียดแล้วแนบสลิปใหม่ได้"
          : canPay
            ? "ตรวจสอบรายการค่าใช้จ่ายและแนบหลักฐานการชำระเงิน"
            : "ดูรายละเอียดบิล หรือติดต่อผู้ดูแลเพื่อตรวจสอบสถานะ";

  const paymentStage = !latest
    ? null
    : ["paid", "paid_pending_review"].includes(status)
      ? 3
      : status === "rejected"
        ? 2
        : ["pending", "overdue"].includes(status)
          ? 1
          : null;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-7 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#625caa]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#7770ee]"
              aria-hidden="true"
            />
            พื้นที่ส่วนตัวของคุณ
          </p>
          <h1 className="break-words text-2xl leading-snug font-bold tracking-tight text-[#252a63] sm:text-3xl">
            สวัสดี, {loading ? "…" : tenantName}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            เรื่องที่พักของคุณ พร้อมดูแลในทุกวัน
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setConfirmLogout(true);
            setAlertMessage("คุณแน่ใจที่ต้องการออกจากระบบหรือไม่?");
            setAlertOpen(true);
          }}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-[#e2e0ed] bg-white px-4 text-sm font-medium text-slate-600 hover:border-[#bdb8f0] hover:text-[#494095]"
        >
          <LogOut size={16} aria-hidden="true" />
          ออกจากระบบ
        </button>
      </header>
      {loadError && <PageState error message={loadError} />}
      {loading ? (
        <PageState message="กำลังโหลดข้อมูลที่พักและบิลล่าสุด…" />
      ) : (
        !loadError && (
          <>
            {roomNumber === "-" && (
              <PageState message="ยังไม่มีสัญญาเช่าที่ใช้งาน กรุณาติดต่อผู้ดูแลเพื่อจัดทำสัญญา" />
            )}
            <div className="grid items-stretch gap-5 lg:grid-cols-12">
              <section
                aria-label="บิลล่าสุด"
                className="ea-on-dark relative min-w-0 overflow-hidden rounded-[26px] bg-[#252a63] p-6 text-white shadow-[0_10px_28px_#252a6312] sm:p-8 lg:col-span-8"
              >
                <div
                  className="pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full border-[44px] border-[#7670c9]/15"
                  aria-hidden="true"
                />
                <div className="relative flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#b2aaff]/15 text-[#d5d0ff]">
                      <Receipt size={23} aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold">
                        บิลล่าสุดของคุณ
                      </h2>
                      <p className="mt-1 text-xs text-indigo-200">
                        {latest
                          ? `รอบบิล ${formatBillingPeriod(latest.billingPeriod)}`
                          : "บิลค่าเช่าและค่าสาธารณูปโภค"}
                      </p>
                    </div>
                  </div>
                  {latest && <StatusBadge status={status} kind="payment" />}
                </div>
                {latest ? (
                  <div className="relative">
                    <p className="mt-8 text-xs font-medium text-indigo-200">
                      ยอดตามใบแจ้งหนี้
                    </p>
                    <p className="mt-2 break-words text-5xl leading-tight font-semibold tracking-tight tabular-nums sm:text-6xl">
                      {formatMoney(latest.amounts?.grandTotal)}
                    </p>
                    <p className="mt-4 max-w-xl text-sm leading-7 text-indigo-100">
                      {nextStep}
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <Link
                        href={`/tenant/bills/${latest._id}`}
                        className="inline-flex min-h-12 items-center justify-center gap-3 rounded-2xl bg-[#ffcf8d] px-5 text-sm font-semibold text-[#252a63] hover:bg-[#ffdcaa]"
                      >
                        {canPay ? "ดูบิลและชำระเงิน" : "ดูรายละเอียดบิล"}
                        <ArrowRight size={18} aria-hidden="true" />
                      </Link>
                      <Link
                        href="/tenant/bills"
                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-medium text-indigo-100 hover:bg-white/10 hover:text-white"
                      >
                        ประวัติบิลทั้งหมด
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="relative mt-8 rounded-2xl border border-white/20 bg-white/5 p-5 text-sm leading-7 text-indigo-100">
                    ยังไม่มีใบแจ้งหนี้ เมื่อผู้ดูแลออกบิลจะแสดงที่นี่
                  </div>
                )}
              </section>
              <section
                aria-label="ข้อมูลที่พัก"
                className="relative flex min-w-0 flex-col overflow-hidden rounded-[26px] border border-[#f0dfc2] bg-[#fff0d8] p-6 sm:p-8 lg:col-span-4"
              >
                <svg
                  aria-hidden="true"
                  focusable="false"
                  viewBox="0 0 220 190"
                  className="pointer-events-none absolute right-0 bottom-0 h-44 w-52 opacity-80"
                >
                  <path d="M26 180H218" stroke="#e3bf93" strokeWidth="2" />
                  <path d="m89 45 63-26 35 21v140H89Z" fill="#ffcc8d" />
                  <path d="m89 45 63-26v161H89Z" fill="#f3b772" />
                  <path d="M152 19v161h35V40Z" fill="#f9d8a8" />
                  {[58, 88, 118].map((y) => (
                    <g key={y}>
                      <rect
                        x="104"
                        y={y}
                        width="14"
                        height="17"
                        rx="3"
                        fill="#8f6c8e"
                      />
                      <rect
                        x="129"
                        y={y}
                        width="12"
                        height="17"
                        rx="3"
                        fill="#fff0d8"
                      />
                      <rect
                        x="164"
                        y={y}
                        width="11"
                        height="17"
                        rx="3"
                        fill="#d9ad83"
                      />
                    </g>
                  ))}
                  <path d="M111 180v-27a11 11 0 0 1 22 0v27" fill="#8f6c8e" />
                  <path d="M57 180v-48" stroke="#a2a27b" strokeWidth="4" />
                  <ellipse cx="57" cy="126" rx="19" ry="29" fill="#b8bf91" />
                </svg>
                <div className="relative flex items-center gap-2 text-[#795a3e]">
                  <KeyRound aria-hidden="true" size={19} />
                  <h2 className="text-sm font-semibold">ที่พักของคุณ</h2>
                </div>
                <p className="relative mt-7 text-xs font-medium text-[#795a3e]">
                  หมายเลขห้อง
                </p>
                <p className="relative mt-1 text-5xl font-semibold tracking-tight text-[#4e3c4a] tabular-nums">
                  {roomNumber}
                </p>
                <p className="relative mt-4 max-w-48 text-sm leading-6 text-[#795a3e]">
                  ข้อมูลสัญญาและเงินประกัน ดูได้จากบัญชีของคุณ
                </p>
                <Link
                  href="/tenant/account"
                  className="relative mt-6 inline-flex min-h-11 w-fit items-center gap-2 rounded-xl border border-[#ddc29f] bg-white/80 px-4 text-sm font-semibold text-[#624638] hover:bg-white"
                >
                  ดูข้อมูลสัญญา
                  <ArrowUpRight aria-hidden="true" size={16} />
                </Link>
              </section>
            </div>
            {paymentStage !== null && (
              <section
                aria-label="ขั้นตอนการชำระเงิน"
                className="rounded-[24px] border border-[#e6e4f0] bg-white px-5 py-5 sm:px-7"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#252a63]">
                    การชำระเงินของคุณ
                  </h2>
                  <span className="text-xs text-slate-500">
                    {status === "paid"
                      ? "เรียบร้อยแล้ว"
                      : "ติดตามได้ในหน้ารายละเอียดบิล"}
                  </span>
                </div>
                <ol className="grid grid-cols-3 gap-3 sm:gap-6">
                  {["ตรวจสอบบิล", "ส่งหลักฐาน", "ผู้ดูแลยืนยัน"].map(
                    (label, index) => {
                      const complete =
                        status === "paid" || index + 1 < paymentStage;
                      const current =
                        index + 1 === paymentStage && status !== "paid";
                      return (
                        <li
                          key={label}
                          aria-current={current ? "step" : undefined}
                          className="min-w-0"
                        >
                          <div
                            className={`mb-3 h-1 rounded-full ${complete || current ? "bg-[#7770ee]" : "bg-[#efedf6]"}`}
                          />
                          <div className="flex items-start gap-2">
                            {complete ? (
                              <CircleCheck
                                aria-hidden="true"
                                size={17}
                                className="mt-0.5 shrink-0 text-[#5653b5]"
                              />
                            ) : current ? (
                              <Clock3
                                aria-hidden="true"
                                size={17}
                                className="mt-0.5 shrink-0 text-[#5653b5]"
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="mt-0.5 flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] text-slate-500"
                              >
                                {index + 1}
                              </span>
                            )}
                            <span
                              className={`text-xs leading-6 sm:text-sm ${complete || current ? "font-medium text-[#4d4688]" : "text-slate-500"}`}
                            >
                              {label}
                            </span>
                          </div>
                        </li>
                      );
                    },
                  )}
                </ol>
              </section>
            )}
            <section aria-label="บริการสำหรับผู้เช่า">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-[#252a63]">
                  จัดการเรื่องที่พัก
                </h2>
                <p className="text-xs text-slate-500">
                  เลือกเรื่องที่คุณต้องการดูแล
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    href: "/tenant/bills",
                    title: "บิลค่าเช่า",
                    description: "ตรวจยอดและประวัติการชำระเงิน",
                    icon: FileText,
                    tone: "bg-[#eceaff] text-[#6156bd]",
                    step: "01",
                  },
                  {
                    href: "/tenant/maintenance",
                    title: "แจ้งซ่อม",
                    description: "แจ้งปัญหาและแนบภาพให้ผู้ดูแล",
                    icon: Wrench,
                    tone: "bg-[#ffe9df] text-[#ad5b3d]",
                    step: "02",
                  },
                  {
                    href: "/tenant/account",
                    title: "บัญชีของฉัน",
                    description: "จัดการข้อมูลและความปลอดภัย",
                    icon: UserRound,
                    tone: "bg-[#e2f2ed] text-[#3d7b69]",
                    step: "03",
                  },
                ].map(
                  ({ href, title, description, icon: Icon, tone, step }) => (
                    <Link
                      key={href}
                      href={href}
                      className="group min-w-0 rounded-[24px] border border-[#e6e4f0] bg-white p-5 transition-colors hover:border-[#b9b2ef] sm:p-6"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone}`}
                        >
                          <Icon aria-hidden="true" size={23} />
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-xs font-medium tabular-nums text-slate-400"
                        >
                          {step}
                        </span>
                      </div>
                      <h3 className="mt-5 text-base font-semibold text-[#252a63]">
                        {title}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        {description}
                      </p>
                      <span className="mt-5 flex items-center justify-between border-t border-[#efedf6] pt-4 text-xs font-semibold text-[#6156bd]">
                        เปิดดูรายละเอียด
                        <ArrowUpRight
                          aria-hidden="true"
                          size={17}
                          className="transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none"
                        />
                      </span>
                    </Link>
                  ),
                )}
              </div>
            </section>
            <div className="flex items-start gap-3 rounded-2xl bg-[#eeedf7] px-5 py-4">
              <Headphones
                aria-hidden="true"
                size={19}
                className="mt-0.5 shrink-0 text-[#625c9d]"
              />
              <p className="text-sm leading-6 text-[#625c85]">
                หากต้องการความช่วยเหลือ ติดต่อผู้ดูแลที่สำนักงานอพาร์ตเมนต์
              </p>
            </div>
          </>
        )
      )}
      <ModalAlert
        open={alertOpen}
        type="info"
        message={alertMessage}
        onClose={() => {
          setAlertOpen(false);
          setConfirmLogout(false);
        }}
        onConfirm={confirmLogout ? logout : undefined}
      />
    </div>
  );
}
