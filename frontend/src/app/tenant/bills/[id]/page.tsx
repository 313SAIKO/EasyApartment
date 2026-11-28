"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Upload, Receipt, CheckCircle2, Clock3 } from "lucide-react";
import { invoiceService } from "@/services/invoice.service";
import PageState from "@/components/PageState";
import { PageHeader, StatusBadge } from "@/components/ui";
import { formatMoney, formatBillingPeriod } from "@/lib/format";
import { uiError } from "@/lib/ui-error";
import ModalAlert from "@/components/ModalAlert";

type Bill = {
  _id: string;
  billingPeriod: string;
  amounts?: {
    rent?: number;
    waterTotal?: number;
    electricTotal?: number;
    serviceFee?: number;
    grandTotal?: number;
  };
  payment?: { status?: string };
};
export default function BillDetailPage() {
  const params = useParams();
  const router = useRouter();
  const billId = params.id as string;
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [bill, setBill] = useState<Bill | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertMessage, setAlertMessage] = useState("");
  const status = bill?.payment?.status || "";
  const canPay = ["pending", "rejected", "overdue"].includes(status);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    if (billId)
      invoiceService
        .getInvoiceById(billId)
        .then((data) => {
          if (!cancelled) setBill(data);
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
  }, [billId]);
  const handleUpload = async () => {
    if (uploading) return;
    if (!file) {
      setAlertType("error");
      setAlertMessage("กรุณาเลือกไฟล์สลิปก่อนครับ");
      setAlertOpen(true);
      return;
    }
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setAlertType("error");
      setAlertMessage("กรุณาเลือกรูป JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB");
      setAlertOpen(true);
      return;
    }
    setUploading(true);
    try {
      await invoiceService.payInvoice(billId, file, new Date().toISOString());
      setAlertType("success");
      setAlertMessage("อัพโหลดสลิปเรียบร้อยแล้ว");
      setAlertOpen(true);
      const updated = await invoiceService.getInvoiceById(billId);
      setBill(updated);
    } catch (error) {
      setAlertType("error");
      setAlertMessage(uiError(error));
      setAlertOpen(true);
    } finally {
      setUploading(false);
    }
  };
  const costs = [
    { label: "ค่าเช่า", value: bill?.amounts?.rent },
    { label: "ค่าน้ำ", value: bill?.amounts?.waterTotal },
    { label: "ค่าไฟ", value: bill?.amounts?.electricTotal },
    { label: "ค่าบริการอื่น ๆ", value: bill?.amounts?.serviceFee },
  ];
  return (
    <div className="ea-page mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader
        eyebrow="บิลค่าเช่า"
        title="รายละเอียดชำระเงิน"
        description={
          bill
            ? `รอบบิล ${formatBillingPeriod(bill.billingPeriod)}`
            : "ตรวจสอบยอดและแนบหลักฐานการชำระเงิน"
        }
        action={
          <button
            type="button"
            aria-label="กลับหน้ารายการบิล"
            onClick={() => router.push("/tenant/bills")}
            className="ea-btn ea-btn-secondary"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            กลับหน้ารายการบิล
          </button>
        }
      />
      {loading ? (
        <PageState message="กำลังโหลด..." />
      ) : loadError ? (
        <PageState error message={loadError} />
      ) : !bill ? (
        <PageState message="ไม่พบใบแจ้งหนี้" />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="ea-panel min-w-0" aria-label="สรุปใบแจ้งหนี้">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-blue-50 p-3 text-blue-700">
                  <Receipt size={23} aria-hidden="true" />
                </span>
                <h2 className="text-lg font-semibold text-slate-900">
                  ใบแจ้งหนี้
                </h2>
              </div>
              <StatusBadge status={status} kind="payment" />
            </div>
            <p className="ea-help mt-6">ยอดชำระทั้งหมด</p>
            <p className="mt-1 break-words text-4xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {formatMoney(bill.amounts?.grandTotal)}
            </p>
            <dl className="mt-7 space-y-4 border-t border-slate-200 pt-6">
              {costs.map(({ label, value }) => (
                <div
                  key={label}
                  className="flex flex-wrap justify-between gap-2 text-sm"
                >
                  <dt className="text-slate-600">{label}</dt>
                  <dd className="font-medium text-slate-900 tabular-nums">
                    {formatMoney(value)}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
              <span className="font-semibold text-slate-900">ยอดสุทธิ</span>
              <span className="text-xl font-semibold text-slate-900 tabular-nums">
                {formatMoney(bill.amounts?.grandTotal)}
              </span>
            </div>
          </section>
          {canPay ? (
            <div className="space-y-6">
              {status === "rejected" && (
                <PageState message="หลักฐานเดิมถูกปฏิเสธ กรุณาตรวจสอบยอดและแนบสลิปใหม่ หรือติดต่อผู้ดูแล" />
              )}
              <section className="ea-panel" aria-label="ข้อมูลการโอนเงิน">
                <h2 className="text-base font-semibold text-slate-900">
                  ช่องทางการโอนเงิน
                </h2>
                <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
                  <img
                    src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=EasyApartment-1234567890"
                    alt="QR Code สาธิต ไม่ใช่ QR สำหรับโอนเงินจริง"
                    width={144}
                    height={144}
                    className="self-center rounded-xl border border-slate-200"
                  />
                  <dl className="min-w-0 flex-1 space-y-3 text-sm">
                    <div>
                      <dt className="text-slate-500">ชื่อบัญชี</dt>
                      <dd className="mt-1 font-medium text-slate-900">
                        EasyApartment Co.,Ltd.
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">ธนาคาร</dt>
                      <dd className="mt-1 text-slate-900">ธนาคารกสิกรไทย</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">เลขที่บัญชี</dt>
                      <dd className="mt-1 font-medium text-slate-900 tabular-nums">
                        123-4-56789-0
                      </dd>
                    </div>
                  </dl>
                </div>
                <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
                  ข้อมูลสาธิตเท่านั้น ไม่ใช่ QR สำหรับโอนเงินจริง
                </p>
              </section>
              <section className="ea-panel" aria-label="แนบหลักฐานการชำระเงิน">
                <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <Upload size={18} aria-hidden="true" />
                  แนบสลิปโอนเงิน
                </h2>
                <p id="slip-help" className="ea-help mt-2">
                  เลือกรูป JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB
                </p>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploading}
                  aria-label="เลือกไฟล์สลิป"
                  aria-describedby="slip-help"
                  className="ea-field mt-4 w-full file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-blue-700"
                  onChange={(event) => setFile(event.target.files?.[0] || null)}
                />
                {file && (
                  <p
                    role="status"
                    className="mt-3 flex items-start gap-2 break-all text-sm text-slate-600"
                  >
                    <CheckCircle2
                      size={17}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-blue-600"
                    />
                    {file.name}
                  </p>
                )}
                <button
                  type="button"
                  disabled={uploading || !file}
                  aria-busy={uploading}
                  onClick={handleUpload}
                  className="ea-btn ea-btn-primary mt-5 w-full"
                >
                  {uploading ? "กำลังส่งหลักฐาน…" : "ยืนยันการชำระเงิน"}
                </button>
                <p className="ea-help mt-3">
                  สถานะจะเป็นรอตรวจสอบหลังส่งหลักฐานสำเร็จ
                </p>
              </section>
            </div>
          ) : (
            <section className="ea-panel" aria-label="ขั้นตอนการชำระเงิน">
              <span
                className={`inline-flex rounded-xl p-3 ${status === "paid" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"}`}
              >
                {status === "paid" ? (
                  <CheckCircle2 size={24} aria-hidden="true" />
                ) : (
                  <Clock3 size={24} aria-hidden="true" />
                )}
              </span>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                {status === "paid"
                  ? "ชำระเงินเรียบร้อยแล้ว"
                  : status === "paid_pending_review"
                    ? "ส่งหลักฐานแล้ว รอผู้ดูแลตรวจสอบ"
                    : "ตรวจสอบสถานะกับผู้ดูแล"}
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {status === "paid"
                  ? "คุณสามารถกลับไปดูประวัติบิลทั้งหมดได้จากหน้ารายการบิล"
                  : status === "paid_pending_review"
                    ? "ไม่ต้องส่งหลักฐานซ้ำ ผู้ดูแลจะอัปเดตสถานะเมื่อการตรวจสอบเสร็จสิ้น"
                    : "ยังไม่สามารถระบุขั้นตอนถัดไปจากสถานะบิลนี้ได้ กรุณาติดต่อผู้ดูแล"}
              </p>
            </section>
          )}
        </div>
      )}
      <ModalAlert
        open={alertOpen}
        type={alertType}
        message={alertMessage}
        onClose={() => setAlertOpen(false)}
      />
    </div>
  );
}
