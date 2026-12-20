'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface AdminModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Native <dialog> modal wrapper providing top-layer rendering, Escape handling,
 * inert background, focus containment, and focus return automatically.
 */
export function AdminModal({
  open,
  title,
  subtitle,
  maxWidthClass = 'max-w-[560px]',
  onClose,
  children,
}: AdminModalProps) {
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
      if (open) onClose();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [open, onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={headingId}
      className="cafe-dialog w-full"
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className={`mx-auto max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-warm-white p-4 text-charcoal shadow-2xl sm:p-6 ${maxWidthClass}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id={headingId}
              className="font-display text-xl font-bold text-charcoal"
            >
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-cream-deep hover:text-charcoal"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4">{children}</div>
      </div>
    </dialog>
  );
}
