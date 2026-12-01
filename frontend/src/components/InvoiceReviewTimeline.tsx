"use client";

import { useEffect, useState } from "react";
import { formatDateTime } from "@/lib/format";
import { uiError } from "@/lib/ui-error";
import { invoiceService } from "@/services/invoice.service";
import type { InvoiceReviewHistory } from "@/types/invoice";
import PageState from "./PageState";

export default function InvoiceReviewTimeline({
  invoiceId,
}: {
  invoiceId: string;
}) {
  const [history, setHistory] = useState<InvoiceReviewHistory | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    invoiceService
      .getReviewHistory(invoiceId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setHistory(result);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(uiError(cause, "โหลดประวัติการตรวจสลิปไม่สำเร็จ"));
      });
    return () => controller.abort();
  }, [invoiceId, attempt]);

  return (
    <section
      aria-labelledby="review-history-title"
      className="mb-5 border-t border-slate-200 pt-5"
    >
      <h3 id="review-history-title" className="font-semibold text-slate-900">
        ประวัติการตรวจสลิป
      </h3>
      {error ? (
        <PageState
          error
          message={error}
          retry={() => {
            setError("");
            setAttempt((value) => value + 1);
          }}
        />
      ) : !history ? (
        <p role="status" className="ea-help mt-2">
          กำลังโหลดประวัติ…
        </p>
      ) : (
        <>
          <p className="ea-help mt-1">
            เริ่มเก็บประวัติบิลนี้ {formatDateTime(history.historyStartedAt)}
          </p>
          {history.reviewEvents.length === 0 ? (
            <p className="mt-3 text-sm">
              ยังไม่มีรายการส่งหรือตรวจสลิปหลังวันเริ่มเก็บประวัติ
            </p>
          ) : (
            <ol className="mt-3 divide-y divide-slate-200">
              {history.reviewEvents.map((event) => {
                const submission = event.toStatus === "paid_pending_review";
                const label = submission
                  ? event.fromStatus === "rejected"
                    ? "ส่งสลิปใหม่"
                    : "ส่งสลิป"
                  : event.toStatus === "paid"
                    ? "อนุมัติการชำระเงิน"
                    : "ปฏิเสธสลิป";
                return (
                  <li key={event.id} className="py-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="text-sm font-medium">{label}</span>
                      <time className="ea-help" dateTime={event.recordedAt}>
                        {formatDateTime(event.recordedAt)}
                      </time>
                    </div>
                    <p className="ea-help mt-1 break-all">
                      รหัส{submission ? "ผู้ส่ง" : "ผู้ตรวจ"} {event.actorId}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
