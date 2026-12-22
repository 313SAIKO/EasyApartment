"use client";
import { ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";
export default function Modal({
  isOpen,
  onClose,
  children,
  panelClassName = "max-w-lg p-6",
  label = "รายละเอียด",
}: {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  panelClassName?: string;
  label?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current;
    if (!isOpen) {
      panel?.close();
      return;
    }
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    if (panel && !panel.open) panel.showModal();
    return () => {
      panel?.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [isOpen]);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`ui-dialog m-auto w-[calc(100%_-_2rem)] max-h-[90dvh] overflow-y-auto rounded-2xl bg-white shadow-xl ${panelClassName}`}
    >
      <button
        aria-label={`ปิด${label}`}
        onClick={onClose}
        className="absolute z-10 top-2 right-2 flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-white/90 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      >
        <X aria-hidden="true" size={20} />
      </button>
      {children}
    </dialog>
  );
}
