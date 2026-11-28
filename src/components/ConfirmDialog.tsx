"use client";
import { useEffect, useRef } from "react";

/** One-step confirmation as an accessible modal (focus moves to the safe choice). */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[400px] rounded-2xl bg-card p-5 text-ink shadow-2xl"
      >
        <h2 id="confirm-title" className="text-[22px] font-extrabold leading-tight">{title}</h2>
        <p id="confirm-body" className="mt-2 text-[16px] leading-snug text-muted">{body}</p>
        <div className="mt-5 grid gap-2">
          <button type="button" onClick={onConfirm} className="min-h-13 rounded-xl bg-ink px-4 text-[17px] font-extrabold text-surface">
            {confirmLabel}
          </button>
          <button ref={cancelRef} type="button" onClick={onCancel} className="min-h-13 rounded-xl border-2 border-line px-4 text-[17px] font-bold">
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
