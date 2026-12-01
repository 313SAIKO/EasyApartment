"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Trash2, Search, Receipt, Plus, Check, X } from "lucide-react";
import PageState from "@/components/PageState";
import { PageHeader, StatusBadge } from "@/components/ui";
import { formatMoney, formatBillingPeriod } from "@/lib/format";
import { uiError } from "@/lib/ui-error";
import { invoiceService } from "@/services/invoice.service";
import Modal from "@/components/Modal";
import ModalAlert from "@/components/ModalAlert";
import InvoiceReviewTimeline from "@/components/InvoiceReviewTimeline";

interface Invoice {
  _id: string;
  tenantId?: {
    name?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    profile?: { firstName?: string; lastName?: string; fullName?: string };
  };
  roomId?: { roomNumber?: string };
  amounts: { grandTotal: number };
  billingPeriod: string;
  payment: {
    status: "pending" | "paid_pending_review" | "paid" | "rejected" | "overdue";
    slipUrl?: string;
    slipId?: string;
  };
  createdAt: string;
}
const paymentStatuses = [
  { value: "all", label: "ทุกสถานะ" },
  { value: "pending", label: "รอชำระ" },
  { value: "paid_pending_review", label: "รอตรวจสอบ" },
  { value: "paid", label: "ชำระแล้ว" },
  { value: "rejected", label: "ถูกปฏิเสธ" },
  { value: "overdue", label: "เกินกำหนด" },
];
const tenantName = (invoice: Invoice) =>
  invoice.tenantId?.profile?.fullName ||
  `${invoice.tenantId?.profile?.firstName || ""} ${invoice.tenantId?.profile?.lastName || ""}`.trim() ||
  invoice.tenantId?.name ||
  "—";

export default function AdminInvoicesPage() {
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [period, setPeriod] = useState("");
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertMessage, setAlertMessage] = useState("");
  const [alertConfirmAction, setAlertConfirmAction] = useState<
    (() => void) | undefined
  >(undefined);
  useEffect(() => {
    const fetchInvoices = async () => {
      try {
        const data = await invoiceService.getAllInvoices();
        setInvoices(data.data || data);
      } catch (error) {
        setLoadError(uiError(error));
      } finally {
        setLoading(false);
      }
    };
    fetchInvoices();
  }, []);
  const filteredInvoices = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return invoices.filter(
      (inv) =>
        (status === "all" || inv.payment?.status === status) &&
        (!period || inv.billingPeriod === period) &&
        [
          inv._id,
          tenantName(inv),
          inv.tenantId?.email,
          inv.roomId?.roomNumber,
        ].some((value) => value?.toLocaleLowerCase().includes(query)),
    );
  }, [search, invoices, status, period]);
  const total = invoices
    .filter((inv) => inv.payment?.status === "paid")
    .reduce((sum, inv) => sum + (inv.amounts?.grandTotal || 0), 0);
  const outstanding = invoices
    .filter((inv) => inv.payment?.status !== "paid")
    .reduce((sum, inv) => sum + (inv.amounts?.grandTotal || 0), 0);
  const handleDelete = (id: string) => {
    setAlertType("info");
    setAlertMessage("คุณต้องการลบบิลนี้ใช่หรือไม่?");
    setAlertConfirmAction(() => async () => {
      try {
        await invoiceService.deleteInvoice(id);
        setInvoices((prev) => prev.filter((inv) => inv._id !== id));
        setAlertType("success");
        setAlertMessage("ลบบิลสำเร็จ");
        setAlertConfirmAction(undefined);
      } catch (error) {
        setAlertType("error");
        setAlertMessage(uiError(error, "ลบใบแจ้งหนี้ไม่สำเร็จ"));
        setAlertConfirmAction(undefined);
      }
    });
    setAlertOpen(true);
  };
  const handleConfirm = async (invoice: Invoice, nextStatus: "paid" | "rejected") => {
    if (saving) return false;
    setSaving(true);
    try {
      await invoiceService.confirmInvoice(invoice._id, nextStatus, invoice.payment.slipId);
      setInvoices((prev) =>
        prev.map((inv) =>
          inv._id === invoice._id
            ? { ...inv, payment: { ...inv.payment, status: nextStatus } }
            : inv,
        ),
      );
      return true;
    } catch (error) {
      setAlertType("error");
      setAlertMessage(uiError(error));
      setAlertConfirmAction(undefined);
      setAlertOpen(true);
      return false;
    } finally {
      setSaving(false);
    }
  };
  const actions = (inv: Invoice) => (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-label="ดูรายละเอียดบิล"
        onClick={() => setSelectedInvoice(inv)}
        className="ea-btn ea-btn-secondary"
      >
        <Eye size={16} aria-hidden="true" />
        <span>รายละเอียด</span>
      </button>
      {inv.payment?.status === "paid_pending_review" && (
        <>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleConfirm(inv, "paid")}
            className="ea-btn ea-btn-secondary text-emerald-700"
          >
            <Check size={16} aria-hidden="true" />
            อนุมัติ
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleConfirm(inv, "rejected")}
            className="ea-btn ea-btn-danger"
          >
            <X size={16} aria-hidden="true" />
            ปฏิเสธ
          </button>
        </>
      )}
      <button
        type="button"
        aria-label="ลบบิล"
        disabled={inv.payment?.status !== "pending" || !!inv.payment?.slipUrl}
        onClick={() => handleDelete(inv._id)}
        className="ea-btn ea-btn-ghost text-rose-700"
      >
        <Trash2 size={17} aria-hidden="true" />
      </button>
    </div>
  );
  return (
    <div className="ea-page">
      <PageHeader
        title="บิลและการชำระเงิน"
        eyebrow="ใบแจ้งหนี้"
        description="ค้นหาบิล ตรวจสอบหลักฐาน และจัดการสถานะการชำระเงิน"
        action={
          <Link href="/admin/billing" className="ea-btn ea-btn-primary">
            <Plus size={18} aria-hidden="true" />
            สร้างใบแจ้งหนี้
          </Link>
        }
      />
      {loadError && <PageState error message={loadError} />}
      {!loadError && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section className="ea-panel">
            <p className="ea-label">รายรับที่ชำระแล้ว</p>
            <p className="mt-3 break-words text-2xl font-semibold tabular-nums text-slate-900">
              {loading ? "—" : formatMoney(total)}
            </p>
            <p className="ea-help mt-2">รวมใบแจ้งหนี้ทุกช่วงเวลา</p>
          </section>
          <section className="ea-panel">
            <p className="ea-label">ยอดที่ยังไม่ยืนยันชำระ</p>
            <p className="mt-3 break-words text-2xl font-semibold tabular-nums text-amber-800">
              {loading ? "—" : formatMoney(outstanding)}
            </p>
            <p className="ea-help mt-2">
              รวมรายการรอชำระ รอตรวจสอบ และยังไม่สำเร็จ
            </p>
          </section>
        </div>
      )}
      <section className="ea-panel" aria-label="ค้นหาและกรองใบแจ้งหนี้">
        <div className="ea-filter-bar">
          <div className="min-w-0 flex-1">
            <label htmlFor="invoice-search" className="ea-label">
              ค้นหาใบแจ้งหนี้
            </label>
            <div className="relative">
              <Search
                size={18}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="invoice-search"
                type="search"
                placeholder="ค้นหารหัสบิล ผู้เช่า หรือห้องพัก"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="ea-field pl-10"
              />
            </div>
          </div>
          <div className="min-w-0 sm:w-44">
            <label htmlFor="invoice-status" className="ea-label">
              สถานะ
            </label>
            <select
              id="invoice-status"
              className="ea-field"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {paymentStatuses.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 sm:w-44">
            <label htmlFor="invoice-period" className="ea-label">
              รอบบิล
            </label>
            <input
              id="invoice-period"
              type="month"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="ea-field"
            />
          </div>
        </div>
        {!loading && !loadError && (
          <p role="status" className="ea-help mt-3">
            แสดง {filteredInvoices.length} จาก {invoices.length} ใบแจ้งหนี้
          </p>
        )}
      </section>
      {loading && <PageState message="กำลังโหลดใบแจ้งหนี้..." />}
      {!loading && !loadError && filteredInvoices.length === 0 && (
        <section className="ea-panel text-center">
          <Receipt
            size={32}
            aria-hidden="true"
            className="mx-auto mb-3 text-slate-400"
          />
          <h2 className="text-base font-semibold text-slate-900">
            ไม่พบใบแจ้งหนี้
          </h2>
          <p className="ea-help mt-2">
            {invoices.length
              ? "ลองเปลี่ยนคำค้นหา สถานะ หรือรอบบิล"
              : "สร้างใบแจ้งหนี้เมื่อมีสัญญาเช่าใช้งานแล้ว"}
          </p>
          {invoices.length > 0 && (
            <button
              type="button"
              className="ea-btn ea-btn-secondary mt-4"
              onClick={() => {
                setSearch("");
                setStatus("all");
                setPeriod("");
              }}
            >
              ล้างตัวกรอง
            </button>
          )}
        </section>
      )}
      {!loading && !loadError && filteredInvoices.length > 0 && (
        <>
          <div className="grid gap-4 lg:hidden">
            {filteredInvoices.map((inv) => (
              <article key={inv._id} className="ea-panel">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="ea-help">ห้องพัก</p>
                    <h2 className="text-xl font-semibold text-slate-900">
                      {inv.roomId?.roomNumber || "—"}
                    </h2>
                  </div>
                  <StatusBadge status={inv.payment?.status} kind="payment" />
                </div>
                <p className="font-medium text-slate-800 break-words">
                  {tenantName(inv)}
                </p>
                <p className="ea-help mt-1">
                  {formatBillingPeriod(inv.billingPeriod)}
                </p>
                <p className="my-4 text-2xl font-semibold tabular-nums text-slate-900">
                  {formatMoney(inv.amounts?.grandTotal || 0)}
                </p>
                <p className="ea-help mb-4 break-all">รหัสบิล {inv._id}</p>
                {actions(inv)}
              </article>
            ))}
          </div>
          <div className="ea-panel hidden overflow-x-auto lg:block">
            <table className="ea-table">
              <thead>
                <tr>
                  <th>ห้อง / รหัสบิล</th>
                  <th>ผู้เช่า</th>
                  <th>รอบบิล</th>
                  <th>ยอดชำระ</th>
                  <th>สถานะ</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((inv) => (
                  <tr key={inv._id}>
                    <td>
                      <p className="font-semibold">
                        ห้อง {inv.roomId?.roomNumber || "—"}
                      </p>
                      <p className="ea-help max-w-40 break-all">{inv._id}</p>
                    </td>
                    <td>
                      <p className="font-medium">{tenantName(inv)}</p>
                      <p className="ea-help break-all">
                        {inv.tenantId?.email || ""}
                      </p>
                    </td>
                    <td className="whitespace-nowrap">
                      {formatBillingPeriod(inv.billingPeriod)}
                    </td>
                    <td className="font-semibold tabular-nums whitespace-nowrap">
                      {formatMoney(inv.amounts?.grandTotal || 0)}
                    </td>
                    <td className="min-w-32">
                      <StatusBadge
                        status={inv.payment?.status}
                        kind="payment"
                      />
                    </td>
                    <td>{actions(inv)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {selectedInvoice && (
        <Modal
          panelClassName="max-w-2xl p-0"
          isOpen={!!selectedInvoice}
          onClose={() => {
            if (!saving) setSelectedInvoice(null);
          }}
        >
          <div className="p-5 sm:p-7">
            <p className="ea-help mb-1">
              ห้อง {selectedInvoice.roomId?.roomNumber || "—"} ·{" "}
              {formatBillingPeriod(selectedInvoice.billingPeriod)}
            </p>
            <h2 className="pr-10 text-xl font-semibold text-slate-900">
              รายละเอียดใบแจ้งหนี้
            </h2>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
              <p className="text-2xl font-semibold tabular-nums">
                {formatMoney(selectedInvoice.amounts?.grandTotal || 0)}
              </p>
              <StatusBadge
                status={selectedInvoice.payment?.status}
                kind="payment"
              />
            </div>
            <dl className="my-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="ea-help">ผู้เช่า</dt>
                <dd className="font-medium break-words">
                  {tenantName(selectedInvoice)}
                </dd>
              </div>
              <div>
                <dt className="ea-help">อีเมล</dt>
                <dd className="break-all">
                  {selectedInvoice.tenantId?.email || "—"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="ea-help">รหัสใบแจ้งหนี้</dt>
                <dd className="break-all text-sm">{selectedInvoice._id}</dd>
              </div>
            </dl>
            <InvoiceReviewTimeline key={selectedInvoice._id} invoiceId={selectedInvoice._id} />
            {selectedInvoice.payment?.slipUrl && (
              <section className="border-t border-slate-200 pt-5">
                <h3 className="mb-3 text-sm font-semibold">
                  หลักฐานการชำระเงิน
                </h3>
                <img
                  src={selectedInvoice.payment.slipUrl}
                  alt="สลิปหลักฐานการชำระเงิน"
                  className="mx-auto max-h-80 max-w-full rounded-xl border border-slate-200 object-contain"
                />
              </section>
            )}
            {selectedInvoice.payment?.status === "paid_pending_review" && (
              <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    if (await handleConfirm(selectedInvoice, "paid"))
                      setSelectedInvoice(null);
                  }}
                  className="ea-btn ea-btn-primary flex-1"
                >
                  <Check size={17} aria-hidden="true" />
                  อนุมัติการชำระเงิน
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    if (await handleConfirm(selectedInvoice, "rejected"))
                      setSelectedInvoice(null);
                  }}
                  className="ea-btn ea-btn-danger flex-1"
                >
                  <X size={17} aria-hidden="true" />
                  ปฏิเสธการชำระเงิน
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}
      <ModalAlert
        open={alertOpen}
        type={alertType}
        message={alertMessage}
        onClose={() => {
          setAlertOpen(false);
          setAlertConfirmAction(undefined);
        }}
        onConfirm={alertConfirmAction}
      />
    </div>
  );
}
