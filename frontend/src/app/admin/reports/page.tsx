"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw, FileText, Wallet, Clock3 } from "lucide-react";
import api from "@/lib/api";
import { PageHeader, StatusBadge } from "@/components/ui";
import PageState from "@/components/PageState";
import { formatMoney, formatBillingPeriod } from "@/lib/format";

type Report = {
  period: string;
  summary: {
    totalInvoices: number;
    paidInvoices: number;
    totalBilled: number;
    collected: number;
    outstanding: number;
  };
  invoices: {
    id: string;
    roomNumber: string;
    tenant: string;
    amount: number;
    status: string;
  }[];
};
const statuses: Record<string, string> = {
  pending: "รอชำระ",
  paid_pending_review: "รอตรวจสอบ",
  paid: "ชำระแล้ว",
  rejected: "สลิปถูกปฏิเสธ",
  overdue: "เกินกำหนด",
};

export default function ReportsPage() {
  const [period, setPeriod] = useState(() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  });
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setReport(null);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      setError("กรุณาเลือกเดือนที่ต้องการดูรายงาน");
      setLoading(false);
      return;
    }
    api
      .get<Report>("/dashboard-admin/reports", { params: { period } })
      .then(({ data }) => {
        if (active) setReport(data);
      })
      .catch(() => {
        if (active) setError("โหลดรายงานไม่สำเร็จ กรุณาลองอีกครั้ง");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period, reload]);

  function exportCsv() {
    if (!report) return;
    const cell = (value: string | number) => {
      const text = String(value);
      const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const rows = [
      ["รอบบิล", "ห้อง", "ผู้เช่า", "ยอดเงิน", "สถานะ"],
      ...report.invoices.map((item) => [
        report.period,
        item.roomNumber,
        item.tenant,
        item.amount,
        statuses[item.status] ?? item.status,
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob(
        ["\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `invoices-${report.period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="ea-page">
      <PageHeader
        eyebrow="รายงาน"
        title="รายงานใบแจ้งหนี้"
        description="ติดตามยอดออกบิล รับชำระ และยอดคงค้างในแต่ละรอบบิล"
        action={
          <button
            type="button"
            onClick={exportCsv}
            disabled={!report || loading}
            className="ea-btn ea-btn-primary"
          >
            <Download size={17} aria-hidden="true" />
            ดาวน์โหลด CSV
          </button>
        }
      />
      <div className="ea-panel">
        <div className="ea-filter-bar">
          <label className="grid gap-2">
            <span className="ea-label">รอบบิล</span>
            <input
              type="month"
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              className="ea-field"
            />
          </label>
          <button
            type="button"
            onClick={() => setReload((value) => value + 1)}
            disabled={loading}
            className="ea-btn ea-btn-secondary"
          >
            <RefreshCw
              size={16}
              aria-hidden="true"
              className={loading ? "animate-spin" : ""}
            />
            โหลดใหม่
          </button>
        </div>
        <p className="ea-help mt-4">
          ยอดรับชำระนับเฉพาะบิลที่ผู้ดูแลยืนยันแล้ว สรุปตามเดือนของรอบบิล
          ไม่ใช่วันที่รับเงิน
        </p>
      </div>
      {loading && <PageState message="กำลังโหลดรายงาน…" />}
      {error && (
        <PageState
          error
          message={error}
          retry={() => setReload((value) => value + 1)}
        />
      )}
      {report && !loading && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                label: "ยอดออกบิล",
                value: report.summary.totalBilled,
                icon: FileText,
              },
              {
                label: "ยอดรับชำระ",
                value: report.summary.collected,
                icon: Wallet,
              },
              {
                label: "ยอดค้างชำระ",
                value: report.summary.outstanding,
                icon: Clock3,
              },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="ea-panel">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-slate-600">{label}</p>
                  <Icon
                    size={19}
                    className="text-slate-400"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-3 break-words text-2xl font-semibold tabular-nums text-slate-900">
                  {formatMoney(value)}
                </p>
              </div>
            ))}
          </div>
          <div className="ea-panel">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  รายการในรอบ {formatBillingPeriod(report.period)}
                </h2>
                <p className="ea-help mt-1">
                  ทั้งหมด {report.summary.totalInvoices} บิล · ชำระแล้ว{" "}
                  {report.summary.paidInvoices} บิล
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="ea-table w-full text-left">
                <thead>
                  <tr>
                    {["ห้อง", "ผู้เช่า", "ยอดเงิน", "สถานะ"].map((label) => (
                      <th key={label} scope="col">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.invoices.map((item) => (
                    <tr key={item.id}>
                      <td className="font-medium">{item.roomNumber}</td>
                      <td className="break-words">{item.tenant}</td>
                      <td className="whitespace-nowrap tabular-nums">
                        {formatMoney(item.amount)}
                      </td>
                      <td>
                        <StatusBadge status={item.status} kind="payment" />
                      </td>
                    </tr>
                  ))}
                  {!report.invoices.length && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-10 text-center text-slate-500"
                      >
                        ไม่มีใบแจ้งหนี้ในเดือนนี้
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
