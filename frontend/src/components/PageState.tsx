"use client";
import { CircleAlert, Info, RotateCcw } from "lucide-react";
export default function PageState({
  message,
  error = false,
  retry,
}: {
  message: string;
  error?: boolean;
  retry?: () => void;
}) {
  return (
    <div
      role={error ? "alert" : "status"}
      className={`my-4 flex flex-col items-center gap-3 rounded-2xl border p-6 text-center ${error ? "border-rose-200 bg-rose-50 text-rose-800" : "border-slate-200 bg-white text-slate-600"}`}
    >
      {error ? (
        <CircleAlert aria-hidden="true" size={24} />
      ) : (
        <Info aria-hidden="true" size={24} className="text-slate-400" />
      )}
      <p className="text-sm leading-6">{message}</p>
      {error && (
        <button
          type="button"
          onClick={retry ?? (() => window.location.reload())}
          className="ea-btn ea-btn-secondary"
        >
          <RotateCcw aria-hidden="true" size={16} /> ลองใหม่
        </button>
      )}
    </div>
  );
}
