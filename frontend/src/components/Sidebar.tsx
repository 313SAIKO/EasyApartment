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
  KeyRound,
  ArrowUpRight,
} from "lucide-react";

const groups = [
  {
    title: "พื้นที่ทำงาน",
    items: [
      { href: "/admin", label: "ศูนย์งานวันนี้", icon: Home },
      { href: "/admin/Contracts", label: "สัญญาและผู้เช่า", icon: Calendar },
      { href: "/admin/Register", label: "เพิ่มผู้เช่าใหม่", icon: UserPlus },
      { href: "/admin/maintenance", label: "งานแจ้งซ่อม", icon: Wrench },
    ],
  },
  {
    title: "การเงิน",
    items: [
      { href: "/admin/Invoices", label: "บิลและการชำระเงิน", icon: FileText },
      { href: "/admin/billing", label: "ออกบิลรายเดือน", icon: CreditCard },
      { href: "/admin/reports", label: "รายงานและรายรับ", icon: BarChart2 },
    ],
  },
  {
    title: "ดูแลบัญชี",
    items: [
      {
        href: "/admin/account-recovery",
        label: "กู้บัญชีผู้เช่า",
        icon: KeyRound,
      },
    ],
  },
];
export default function Sidebar({ pathname }: { pathname: string }) {
  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-[#e7e7f2] bg-white p-3 lg:h-full lg:w-64 lg:border-r lg:border-b-0 lg:px-5 lg:py-7">
      <Link
        href="/admin"
        className="mb-7 hidden items-center gap-3 rounded-xl lg:flex"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-[#5653ec] text-white shadow-[0_6px_14px_#5653ec25]">
          <Building2 size={25} aria-hidden="true" />
        </span>
        <span>
          <span className="block text-lg font-bold tracking-tight text-[#252a63]">
            EasyApartment<span className="text-[#ee9664]">.</span>
          </span>
          <span className="mt-0.5 block text-xs text-[#73758c]">
            พื้นที่ดูแลอพาร์ตเมนต์
          </span>
        </span>
      </Link>
      <div className="mb-7 hidden items-center gap-3 rounded-2xl border border-[#e9e8f5] bg-[#f7f7fc] p-3 lg:flex">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#5653ec]">
          <Building2 size={18} aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-[#343759]">
            จัดการอพาร์ตเมนต์
          </p>
          <p className="mt-1 text-xs text-slate-500">พื้นที่สำหรับผู้ดูแล</p>
        </div>
      </div>
      <nav
        aria-label="เมนูผู้ดูแล"
        className="flex gap-1 overflow-x-auto lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-6 lg:overflow-y-auto"
      >
        {groups.map((group) => (
          <div key={group.title} className="flex shrink-0 gap-1 lg:block">
            <p className="mb-2 hidden px-3 text-xs font-medium text-[#6d7089] lg:block">
              {group.title}
            </p>
            <div className="flex gap-1 lg:block lg:space-y-1">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active =
                  href === "/admin"
                    ? pathname === href
                    : pathname === href || pathname.startsWith(href + "/");
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`group flex min-h-12 shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${active ? "bg-[#eeedff] text-[#5145d4]" : "text-[#6a6d87] hover:bg-[#f6f5ff] hover:text-[#5145d4]"}`}
                  >
                    <Icon size={19} aria-hidden="true" className="shrink-0" />
                    <span>{label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-[#5653ec] lg:block"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <Link
        href="/admin/reports"
        className="mt-6 hidden rounded-2xl bg-[#f1f0ff] p-4 lg:block"
      >
        <span className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#6255dc]">
          <BarChart2 size={18} aria-hidden="true" />
        </span>
        <span className="block text-sm font-semibold text-[#39356a]">
          มองเห็นทุกความเคลื่อนไหว
        </span>
        <span className="mt-2 flex items-center gap-2 text-xs leading-5 text-[#666388]">
          ดูรายรับและยอดคงค้าง
          <ArrowUpRight size={15} aria-hidden="true" />
        </span>
      </Link>
      <p className="mt-5 hidden px-2 text-xs text-[#6d7089] lg:block">
        EasyApartment · พื้นที่ของคุณ
      </p>
    </aside>
  );
}
