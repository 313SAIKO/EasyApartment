"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { UserRound, LogOut, Loader2, LayoutDashboard } from "lucide-react";
export default function AdminTopNav() {
  const pathname = usePathname();
  const section = pathname.split("/")[2];
  const title =
    (
      {
        Contracts: "สัญญาและผู้เช่า",
        Invoices: "บิลและการชำระเงิน",
        Register: "เพิ่มผู้เช่าใหม่",
        maintenance: "งานแจ้งซ่อม",
        billing: "ออกบิลรายเดือน",
        reports: "รายงานและรายรับ",
        profile: "โปรไฟล์",
        "account-recovery": "กู้บัญชีผู้เช่า",
      } as Record<string, string>
    )[section] || "ศูนย์งานวันนี้";
  const { user, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <header className="flex min-h-20 flex-wrap items-center justify-between gap-3 border-b border-[#e7e7f2] bg-white/95 px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <span className="hidden h-9 w-9 items-center justify-center rounded-xl bg-[#f3f2fc] text-[#6f6a9e] sm:flex">
          <LayoutDashboard size={18} aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs text-[#6d7089]">
            <span className="lg:hidden">EasyApartment · </span>
            พื้นที่ทำงานของคุณ
          </p>
          <p className="mt-1 text-sm font-semibold text-[#343759]">{title}</p>
        </div>
      </div>
      <nav aria-label="บัญชีผู้ดูแล" className="flex items-center gap-3">
        <Link
          href="/admin/profile"
          className="flex min-h-11 items-center gap-2 rounded-xl border border-[#e7e7f2] py-1.5 pl-1.5 pr-3 hover:bg-[#f7f7fc]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eeedff] text-sm font-bold text-[#5653ec]">
            {user?.profile?.fullName?.charAt(0) || (
              <UserRound size={17} aria-hidden="true" />
            )}
          </span>
          <span className="text-sm font-medium text-[#444665]">โปรไฟล์</span>
        </Link>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await logout();
            } finally {
              setBusy(false);
            }
          }}
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 text-sm text-[#73758c] hover:bg-rose-50 hover:text-rose-700"
        >
          {busy ? (
            <Loader2 size={17} aria-hidden="true" className="animate-spin" />
          ) : (
            <LogOut size={17} aria-hidden="true" />
          )}
          <span>{busy ? "กำลังออก…" : "ออกจากระบบ"}</span>
        </button>
      </nav>
    </header>
  );
}
