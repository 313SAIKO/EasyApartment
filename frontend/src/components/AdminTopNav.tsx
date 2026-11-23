"use client";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { UserRound, LogOut, Loader2 } from "lucide-react";

export default function AdminTopNav() {
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <header className="flex min-h-18 flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-4 py-3 sm:px-6">
      <span className="font-bold text-slate-800">
        EasyApartment <span className="text-sm font-normal">· ผู้ดูแล</span>
      </span>
      <nav
        aria-label="บัญชีผู้ดูแล"
        className="flex items-center gap-2 text-sm"
      >
        <Link
          className="ui-button px-3 text-slate-600 hover:bg-slate-100"
          href="/admin/profile"
        >
          <UserRound size={16} aria-hidden="true" /> โปรไฟล์
        </Link>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await logout();
            } finally {
              setBusy(false);
            }
          }}
          className="ui-button border border-slate-200 px-3 text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 size={16} aria-hidden="true" className="animate-spin" />
          ) : (
            <LogOut size={16} aria-hidden="true" />
          )}
          {busy ? "กำลังออก…" : "ออกจากระบบ"}
        </button>
      </nav>
    </header>
  );
}
