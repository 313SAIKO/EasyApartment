"use client";
import React from "react";
import { CircleCheck, CircleX, Info } from "lucide-react";

type ModalProps = {
  open: boolean;
  type?: "success" | "error" | "info";
  title?: string;
  message: string;
  onClose: () => void;
  autoClose?: boolean;
  duration?: number;
  onConfirm?: () => void | Promise<void>;
};

export default function ModalAlert({
  open,
  type = "info",
  title,
  message,
  onClose,
  onConfirm,
  autoClose = false,
  duration = 2000,
}: ModalProps) {
  const [busy, setBusy] = React.useState(false);
  const pending = React.useRef(false);
  const dialog = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open) dialog.current?.close();
  }, [open]);
  React.useEffect(() => {
    if (autoClose && open && !busy) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [autoClose, open, duration, onClose, busy]);

  const Icon =
    type === "success" ? CircleCheck : type === "error" ? CircleX : Info;

  // ── Icon ring & accent colours ──────────────────────────────────────────────
  const iconRing =
    type === "success"
      ? "bg-green-50 ring-4 ring-green-100"
      : type === "error"
        ? "bg-red-50 ring-4 ring-red-100"
        : "bg-blue-50 ring-4 ring-blue-100";

  // ── Top accent bar ────────────────────────────────────────────────────────────
  const accentBar =
    type === "success"
      ? "from-emerald-400 to-green-500"
      : type === "error"
        ? "from-red-400 to-rose-500"
        : "from-blue-400 to-sky-500";

  return (
    <dialog
      ref={dialog}
      aria-label={title || "แจ้งเตือน"}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending.current) onClose();
      }}
      className="m-auto w-[calc(100%_-_2rem)] max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-transparent p-0 backdrop:bg-black/50"
    >
      {/* Card */}
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Top accent bar */}
        <div className={`h-1 w-full bg-gradient-to-r ${accentBar}`} />

        <div className="px-8 pb-8 pt-7 text-center">
          {/* Icon */}
          <div
            className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full text-3xl ${iconRing}`}
          >
            <Icon
              aria-hidden="true"
              size={30}
              className={
                type === "success"
                  ? "text-emerald-700"
                  : type === "error"
                    ? "text-rose-700"
                    : "text-blue-700"
              }
            />
          </div>

          {/* Title */}
          <h2 className="mb-2 text-[1.1rem] font-bold tracking-tight text-gray-800">
            {title ||
              (type === "success"
                ? "สำเร็จ"
                : type === "error"
                  ? "เกิดข้อผิดพลาด"
                  : "แจ้งเตือน")}
          </h2>

          {/* Message */}
          <p className="mb-6 whitespace-pre-line break-words text-sm leading-relaxed text-slate-600">
            {message}
          </p>

          {/* Buttons */}
          <div className="flex flex-col gap-2.5">
            {onConfirm && (
              <button
                disabled={busy}
                onClick={async () => {
                  if (pending.current || !onConfirm) return;
                  pending.current = true;
                  setBusy(true);
                  try {
                    await onConfirm();
                  } finally {
                    pending.current = false;
                    setBusy(false);
                  }
                }}
                className="ea-btn ea-btn-primary w-full"
              >
                {busy ? "กำลังดำเนินการ..." : "ยืนยัน"}
              </button>
            )}
            <button
              disabled={busy}
              onClick={onClose}
              className={`ea-btn w-full ${onConfirm ? "ea-btn-secondary" : "ea-btn-primary"}`}
            >
              ปิด
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
