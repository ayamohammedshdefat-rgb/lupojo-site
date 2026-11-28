'use client';

import { useEffect, useRef } from 'react';
import { ar } from '@/i18n/ar';
import { dangerBtn, secondaryBtn } from './styles';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/** Native modal dialog (focus trap, Escape and inert background come from the platform). */
export function ConfirmDialog({ open, title, body, confirmLabel, pending, onConfirm, onClose }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby="confirm-title"
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[24px] border border-line-strong bg-surface-1 p-0 text-fg shadow-float backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-4 p-6">
        <h2 id="confirm-title" className="text-lg leading-heading font-bold">
          {title}
        </h2>
        <p className="text-sm leading-ar text-muted">{body}</p>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" className={secondaryBtn} onClick={onClose} autoFocus>
            {ar.admin.cancel}
          </button>
          <button type="button" className={dangerBtn} onClick={onConfirm} disabled={pending} data-confirm>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
