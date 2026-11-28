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
    <div className="fade-in absolute inset-0 z-[60] flex items-end justify-center bg-black/55 p-4 sm:items-center" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        onClick={(e) => e.stopPropagation()}
        className="paper rise-in w-full max-w-[400px] p-5 text-ink shadow-2xl"
      >
        <h2 id="confirm-title" className="display text-[26px] leading-tight font-extrabold">{title}</h2>
        <p id="confirm-body" className="mt-2 text-[16px] leading-snug text-muted">{body}</p>
        <div className="mt-5 grid gap-2">
          <button type="button" onClick={onConfirm} className="btn-primary">
            {confirmLabel}
          </button>
          <button ref={cancelRef} type="button" onClick={onCancel} className="btn-secondary">
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
