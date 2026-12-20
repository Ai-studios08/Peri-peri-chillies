'use client';

import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const headingId = useId();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleClose = () => {
      if (open) onCancel();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [open, onCancel]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={headingId}
      className="cafe-dialog w-[440px]"
      onCancel={(event) => { if (busy) event.preventDefault(); }}
    >
      <div className="max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-warm-white p-4 text-charcoal shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:inline-flex ${
                danger ? 'bg-chilli/10 text-chilli' : 'bg-cream-deep text-coffee'
              }`}
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id={headingId}
                className="font-display text-lg font-bold text-charcoal"
              >
                {title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-cream-deep hover:text-charcoal"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:flex-wrap sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            autoFocus
            disabled={busy}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2 text-sm font-bold text-warm-white shadow-xs disabled:opacity-60 ${
              danger
                ? 'bg-chilli hover:bg-chilli-dark'
                : 'bg-charcoal hover:bg-coffee'
            }`}
          >
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
