"use client";

import {
  Building2,
  Home,
  FileText,
  Wrench,
  User,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import PageState from "@/components/PageState";
import { useAuth } from "@/context/AuthContext";

const links = [
  {
    href: "/tenant/dashboard",
    label: "หน้าหลัก",
    mobile: "หน้าแรก",
    icon: Home,
  },
  { href: "/tenant/bills", label: "บิลค่าเช่า", mobile: "บิล", icon: FileText },
  {
    href: "/tenant/maintenance",
    label: "แจ้งซ่อม",
    mobile: "แจ้งซ่อม",
    icon: Wrench,
  },
  {
    href: "/tenant/account",
    label: "บัญชีของฉัน",
    mobile: "บัญชี",
    icon: User,
  },
];

export default function TenantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, error } = useAuth();
  useEffect(() => {
    if (!loading && !error && user?.role !== "tenant") {
      router.replace(user?.role === "admin" ? "/admin" : "/login");
    }
  }, [loading, error, router, user?.role]);
  if (error) return <PageState message={error} error />;
  if (loading) return <PageState message="กำลังโหลดบัญชี…" />;
  if (user?.role !== "tenant") return null;
  const active = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <div className="min-h-screen bg-[#f6f6fa]">
      <a href="#main-content" className="ui-skip">
        ข้ามไปเนื้อหา
      </a>
      <header className="ea-on-dark sticky top-0 z-40 bg-[#252a63] text-white shadow-[0_8px_32px_#252a6310]">
        <div className="mx-auto flex min-h-22 max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 md:min-h-26">
          <Link
            href="/tenant/dashboard"
            className="flex min-w-0 items-center gap-3 rounded-xl"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ffcf8d] text-[#252a63]">
              <Building2 aria-hidden="true" size={25} />
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight sm:text-lg">
                EasyApartment
              </span>
              <span className="mt-0.5 block text-xs text-indigo-200">
                บ้านของคุณ จัดการได้ง่ายขึ้น
              </span>
            </span>
          </Link>
          <nav
            aria-label="เมนูผู้เช่า"
            className="hidden items-center gap-1 rounded-2xl bg-white/8 p-1.5 md:flex"
          >
            {links.slice(0, 3).map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium ${active(href) ? "bg-white text-[#353076] shadow-sm" : "text-indigo-100 hover:bg-white/10 hover:text-white"}`}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            ))}
          </nav>
          <Link
            href="/tenant/account"
            aria-label="บัญชีของฉัน"
            aria-current={active("/tenant/account") ? "page" : undefined}
            className={`flex min-h-11 min-w-11 items-center justify-center gap-2.5 rounded-2xl border p-1.5 ${active("/tenant/account") ? "border-indigo-300 bg-white/12" : "border-white/20 hover:bg-white/10"}`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#e8e5ff] text-sm font-semibold text-[#494095]">
              {user.profile?.avatar?.url ? (
                <img
                  src={user.profile.avatar.url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                user.profile?.fullName?.charAt(0) || "U"
              )}
            </span>
            <span className="hidden max-w-36 truncate text-sm lg:block">
              {user.profile?.fullName || user.email}
            </span>
            <ArrowUpRight
              aria-hidden="true"
              size={16}
              className="mr-1 hidden text-indigo-200 lg:block"
            />
          </Link>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="min-w-0 pb-32 md:pb-8">
        <div key={pathname} className="ui-enter">
          {children}
        </div>
      </main>
      <nav
        aria-label="เมนูผู้เช่าบนมือถือ"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 grid grid-cols-4 gap-1 rounded-[22px] border border-[#e5e3f1] bg-white p-2 shadow-[0_8px_36px_#252a6324] md:hidden"
      >
        {links.map(({ href, mobile, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold ${active(href) ? "bg-[#5653ec] text-white shadow-[0_3px_8px_#5653ec30]" : "text-slate-500 hover:bg-[#f0efff] hover:text-[#494095]"}`}
          >
            <Icon aria-hidden="true" size={21} />
            <span>{mobile}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
