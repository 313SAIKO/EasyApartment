"use client";
import { useEffect, useState } from "react";
import { Check, X, Eye, ExternalLink, ScanLine, Loader2 } from "lucide-react";
import { invoiceService } from "@/services/invoice.service";
import { formatBillingPeriod, formatMoney } from "@/lib/format";
import { uiError } from "@/lib/ui-error";
import PageState from "./PageState";
import Modal from "./Modal";

type Invoice = {
  _id: string;
  billingPeriod: string;
  tenantId?: { email: string; profile?: { fullName?: string } };
  roomId?: { roomNumber: string };
  amounts?: { grandTotal: number };
  payment?: { status: string; slipUrl?: string; slipId?: string };
};

export default function PaymentTable({
  onCountChange,
}: {
  onCountChange?: (count: number | null) => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fetchInvoices = async () => {
    try {
      setError("");
      setLoading(true);
      const response = await invoiceService.getAllInvoices();
      const data = response?.data || response || [];
      setInvoices(
        Array.isArray(data)
          ? data.filter(
              (invoice: Invoice) =>
                invoice.payment?.status === "paid_pending_review",
            )
          : [],
      );
    } catch (error) {
      setError(uiError(error));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchInvoices();
  }, []);
  useEffect(() => {
    onCountChange?.(loading || error ? null : invoices.length);
  }, [loading, error, invoices.length, onCountChange]);
  const handleConfirm = async (invoice: Invoice, status: "paid" | "rejected") => {
    if (saving) return;
    setSaving(true);
    try {
      await invoiceService.confirmInvoice(invoice._id, status, invoice.payment?.slipId);
      setInvoices((previous) =>
        previous.filter((item) => item._id !== invoice._id),
      );
    } catch (error) {
      setError(uiError(error));
    } finally {
      setSaving(false);
    }
  };
  const actions = (invoice: Invoice) => (
    <div className="flex flex-wrap gap-2">
      <button
        disabled={saving}
        onClick={() => handleConfirm(invoice, "paid")}
        className="ea-btn ea-btn-primary"
      >
        <Check aria-hidden="true" size={16} />
        อนุมัติ
      </button>
      <button
        disabled={saving}
        onClick={() => handleConfirm(invoice, "rejected")}
        className="ea-btn ea-btn-danger"
      >
        <X aria-hidden="true" size={16} />
        ปฏิเสธ
      </button>
    </div>
  );
  const slip = (invoice: Invoice) =>
    invoice.payment?.slipUrl ? (
      <button
        type="button"
        onClick={() => setPreviewUrl(invoice.payment!.slipUrl!)}
        className="ea-btn ea-btn-secondary"
      >
        <Eye aria-hidden="true" size={16} />
        ดูสลิป
      </button>
    ) : (
      <span className="text-sm text-slate-500">ไม่มีสลิปแนบ</span>
    );
  return (
    <section className="ea-panel" aria-label="รายการชำระเงินรอตรวจสอบ">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-[#f0eaff] p-3 text-[#795bb5]">
            <ScanLine size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 className="ea-section-title mb-1">รายการชำระเงินรอตรวจสอบ</h2>
            <p className="ea-help">
              ตรวจหลักฐานก่อนอนุมัติหรือปฏิเสธการชำระเงิน
            </p>
          </div>
        </div>
        <span className="ea-badge ea-badge-info">{invoices.length} รายการ</span>
      </div>
      {error && <PageState error message={error} retry={fetchInvoices} />}
      {loading ? (
        <div
          role="status"
          className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500"
        >
          <Loader2 aria-hidden="true" size={18} className="animate-spin" />
          กำลังโหลดรายการชำระเงิน…
        </div>
      ) : error ? null : invoices.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <ScanLine aria-hidden="true" size={28} className="text-slate-400" />
          <p className="text-sm text-slate-600">ไม่มีรายการรอตรวจสอบ</p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="ea-table">
              <caption className="sr-only">
                หลักฐานการชำระเงินที่รออนุมัติ
              </caption>
              <thead>
                <tr>
                  <th scope="col">รอบบิล</th>
                  <th scope="col">ผู้เช่า / ห้อง</th>
                  <th scope="col">ยอดชำระ</th>
                  <th scope="col">หลักฐาน</th>
                  <th scope="col">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice._id}>
                    <td>{formatBillingPeriod(invoice.billingPeriod)}</td>
                    <td>
                      <p className="font-semibold">
                        {invoice.tenantId?.profile?.fullName ||
                          invoice.tenantId?.email ||
                          "ไม่ระบุผู้เช่า"}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        ห้อง {invoice.roomId?.roomNumber || "—"}
                      </p>
                    </td>
                    <td className="ea-amount whitespace-nowrap">
                      {formatMoney(invoice.amounts?.grandTotal)}
                    </td>
                    <td>{slip(invoice)}</td>
                    <td>{actions(invoice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-3 md:hidden">
            {invoices.map((invoice) => (
              <article
                key={invoice._id}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="font-semibold text-slate-900">
                    ห้อง {invoice.roomId?.roomNumber || "—"}
                  </p>
                  <span className="ea-amount text-blue-700">
                    {formatMoney(invoice.amounts?.grandTotal)}
                  </span>
                </div>
                <p className="mt-2 break-words text-sm text-slate-700">
                  {invoice.tenantId?.profile?.fullName ||
                    invoice.tenantId?.email ||
                    "ไม่ระบุผู้เช่า"}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {formatBillingPeriod(invoice.billingPeriod)}
                </p>
                <div className="mt-4">{slip(invoice)}</div>
                <div className="mt-3 border-t border-slate-100 pt-3">
                  {actions(invoice)}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      <Modal isOpen={!!previewUrl} onClose={() => setPreviewUrl(null)}>
        {previewUrl && (
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 pr-8">
              <h3 className="ea-section-title">หลักฐานการชำระเงิน</h3>
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ea-btn ea-btn-secondary"
              >
                เปิดภาพเต็ม
                <ExternalLink aria-hidden="true" size={16} />
              </a>
            </div>
            <div className="flex justify-center rounded-xl bg-slate-50 p-2">
              <img
                src={previewUrl}
                alt="สลิปหลักฐานการชำระเงิน"
                className="max-h-[70vh] rounded-lg object-contain"
              />
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
