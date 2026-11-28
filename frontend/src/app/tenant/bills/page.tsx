"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Receipt } from "lucide-react";
import PageState from "@/components/PageState";
import { PageHeader, StatusBadge } from "@/components/ui";
import { formatMoney, formatBillingPeriod } from "@/lib/format";
import { uiError } from "@/lib/ui-error";
import { invoiceService } from "@/services/invoice.service";

type Bill = {
  _id: string;
  billingPeriod: string;
  amounts?: { grandTotal?: number };
  payment?: { status?: string };
};
const filters = [
  { value: "all", label: "ทั้งหมด" },
  { value: "unpaid", label: "รอชำระ" },
  { value: "paid_pending_review", label: "รอตรวจสอบ" },
  { value: "paid", label: "ชำระแล้ว" },
];
export default function BillsPage() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  useEffect(() => {
    let cancelled = false;
    invoiceService
      .getMyInvoices()
      .then((data) => {
        if (!cancelled) setBills(Array.isArray(data) ? data : data?.data || []);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(uiError(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const visible = bills.filter(
    (bill) =>
      filter === "all" ||
      (filter === "unpaid"
        ? ["pending", "rejected", "overdue"].includes(
            bill.payment?.status || "",
          )
        : bill.payment?.status === filter),
  );
  return (
    <div className="ea-page mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader
        eyebrow="บิลและการชำระเงิน"
        title="ใบแจ้งหนี้ของฉัน"
        description="ตรวจสอบค่าเช่า ค่าสาธารณูปโภค และสถานะหลักฐานการชำระเงิน"
      />
      {loading ? (
        <PageState message="กำลังโหลดข้อมูล..." />
      ) : loadError ? (
        <PageState error message={loadError} />
      ) : bills.length === 0 ? (
        <PageState message="ไม่มีใบแจ้งหนี้" />
      ) : (
        <>
          <div className="ea-filter-bar flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="กรองสถานะบิล"
              className="flex flex-wrap gap-2"
            >
              {filters.map((item) => (
                <button
                  type="button"
                  key={item.value}
                  aria-pressed={filter === item.value}
                  onClick={() => setFilter(item.value)}
                  className={`ea-btn ${filter === item.value ? "ea-btn-primary" : "ea-btn-secondary"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span role="status" className="text-sm text-slate-500">
              {visible.length} รายการ
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {visible.map((bill) => {
              const canPay = ["pending", "rejected", "overdue"].includes(
                bill.payment?.status || "",
              );
              return (
                <Link
                  href={`/tenant/bills/${bill._id}`}
                  key={bill._id}
                  className="ea-panel group min-w-0 transition-colors hover:border-blue-300"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <span className="rounded-xl bg-blue-50 p-3 text-blue-700">
                      <Receipt size={22} aria-hidden="true" />
                    </span>
                    <StatusBadge
                      status={bill.payment?.status || ""}
                      kind="payment"
                    />
                  </div>
                  <h2 className="mt-5 text-base font-semibold text-slate-900">
                    ใบแจ้งหนี้ · {formatBillingPeriod(bill.billingPeriod)}
                  </h2>
                  <p className="mt-2 break-words text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                    {formatMoney(bill.amounts?.grandTotal)}
                  </p>
                  <span className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm font-semibold text-blue-700">
                    <span>
                      {canPay ? "ดูรายละเอียดและชำระเงิน" : "ดูรายละเอียดบิล"}
                    </span>
                    <ArrowUpRight aria-hidden="true" size={18} />
                  </span>
                </Link>
              );
            })}
          </div>
          {visible.length === 0 && (
            <PageState message="ไม่มีบิลในสถานะที่เลือก" />
          )}
        </>
      )}
    </div>
  );
}
