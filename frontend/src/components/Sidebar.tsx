"use client";

import Link from "next/link";

import {
  Home,
  Calendar,
  FileText,
  Wrench,
  BarChart2,
  Building2,
  UserPlus,
  CreditCard,
} from "lucide-react";

const items = [
  { href: "/admin", label: "Dashboard", icon: Home },
  { href: "/admin/Contracts", label: "Contracts", icon: Calendar },
  { href: "/admin/Invoices", label: "Invoices", icon: FileText },
  { href: "/admin/Register", label: "ลงทะเบียนผู้เช่า", icon: UserPlus },
  { href: "/admin/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/admin/billing", label: "Billing", icon: CreditCard },
  { href: "/admin/reports", label: "Reports", icon: BarChart2 },
  { href: "/admin/account-recovery", label: "กู้บัญชีผู้เช่า", icon: UserPlus },
];

interface SidebarProps {
  pathname: string;
}

export default function Sidebar({ pathname }: SidebarProps) {
  return (
    <aside className="w-full bg-slate-900 text-slate-100 flex flex-col p-3 lg:w-64 lg:h-full lg:p-5 shrink-0">
      <div className="hidden lg:block mb-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/20 text-blue-300 ring-1 ring-blue-400/20">
          <Building2 aria-hidden="true" size={24} />
        </div>
        <div className="text-white text-xl font-bold tracking-tight">
          EasyApartment
        </div>
        <div className="text-sm text-slate-400 mt-1">
          พื้นที่จัดการอพาร์ตเมนต์
        </div>
      </div>

      <p className="mb-1 text-right text-xs text-slate-300 lg:hidden">
        เลื่อนเพื่อดูเมนูทั้งหมด →
      </p>
      <nav
        aria-label="เมนูผู้ดูแล"
        className="flex gap-1 overflow-x-auto lg:flex-1 lg:block lg:space-y-1"
      >
        {items.map((it) => {
          const Icon = it.icon;

          // --- Logic Fix: Dashboard จะ active เฉพาะตอนอยู่หน้า /admin เท่านั้น ---
          const active =
            it.href === "/admin"
              ? pathname === "/admin"
              : pathname === it.href || pathname?.startsWith(it.href + "/");

          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={active ? "page" : undefined}
              className={`group flex shrink-0 items-center gap-3 px-3 py-3 rounded-xl border transition-colors duration-200 ${
                active
                  ? "bg-blue-500/15 border-blue-400/30 text-blue-200"
                  : "border-transparent text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon aria-hidden="true" className="w-5 h-5 shrink-0" />
              <span className="text-sm font-medium">{it.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="hidden lg:block mt-6 text-xs text-slate-400">
        © 2026 EasyApartment
      </div>
    </aside>
  );
}
