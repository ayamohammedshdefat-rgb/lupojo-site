'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Archive, ArchiveRestore, CircleCheck, CircleSlash, Eye, EyeOff, EllipsisVertical, Pencil, Trash2 } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { ar } from '@/i18n/ar';
import {
  deleteItem,
  setItemArchived,
  setItemAvailability,
  setItemVisibility,
  type ActionResult,
} from '@/server/actions/admin-items';
import type { Availability, Visibility } from '@/types/menu';
import { ConfirmDialog } from './ConfirmDialog';
import { iconBtn, secondaryBtn } from './styles';

const t = ar.admin.items;

type ItemActionsProps = {
  id: string;
  name: string;
  archived: boolean;
  visibility: Visibility;
  availability: Availability;
  canDelete: boolean;
};

const menuItemCls =
  'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm leading-ui text-fg transition-colors hover:bg-white/8 disabled:opacity-50';

export function ItemActions({ id, name, archived, visibility, availability, canDelete }: ItemActionsProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function run(action: () => Promise<ActionResult>, success: string) {
    setOpen(false);
    start(async () => {
      const res = await action();
      if (res.ok) {
        toast(success);
        setConfirmDelete(false);
        router.refresh();
      } else {
        toast(res.message, 'error');
      }
    });
  }

  return (
    <div ref={wrap} className="relative flex shrink-0 items-center gap-1" data-item-actions={id}>
      {!archived && (
        <Link href={`/admin/items/${id}`} className={`${secondaryBtn} min-h-10 px-4 max-sm:hidden`}>
          <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
          {t.edit}
        </Link>
      )}
      <button
        type="button"
        className={iconBtn}
        aria-label={t.more(name)}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        disabled={pending}
        data-item-menu
      >
        <EllipsisVertical size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-full z-30 mt-1 flex w-60 flex-col gap-0.5 rounded-2xl border border-line-strong bg-surface-2 p-1.5 shadow-float">
          {!archived ? (
            <>
              <Link role="menuitem" href={`/admin/items/${id}`} className={`${menuItemCls} sm:hidden`}>
                <Pencil size={18} strokeWidth={1.75} aria-hidden="true" />
                {t.edit}
              </Link>
              <button
                role="menuitem"
                type="button"
                className={menuItemCls}
                onClick={() => run(() => setItemVisibility(id, visibility === 'visible' ? 'hidden' : 'visible'), t.updated)}
              >
                {visibility === 'visible' ? <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" /> : <Eye size={18} strokeWidth={1.75} aria-hidden="true" />}
                {visibility === 'visible' ? t.hide : t.show}
              </button>
              <button
                role="menuitem"
                type="button"
                className={menuItemCls}
                onClick={() =>
                  run(() => setItemAvailability(id, availability === 'available' ? 'unavailable' : 'available'), t.updated)
                }
              >
                {availability === 'available' ? (
                  <CircleSlash size={18} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <CircleCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                )}
                {availability === 'available' ? t.markUnavailable : t.markAvailable}
              </button>
              <button role="menuitem" type="button" className={menuItemCls} onClick={() => run(() => setItemArchived(id, true), t.archived)} data-archive>
                <Archive size={18} strokeWidth={1.75} aria-hidden="true" />
                {t.archive}
              </button>
            </>
          ) : (
            <button role="menuitem" type="button" className={menuItemCls} onClick={() => run(() => setItemArchived(id, false), t.restored)} data-restore>
              <ArchiveRestore size={18} strokeWidth={1.75} aria-hidden="true" />
              {t.restore}
            </button>
          )}
          {canDelete && (
            <button
              role="menuitem"
              type="button"
              className={`${menuItemCls} text-danger`}
              onClick={() => {
                setOpen(false);
                setConfirmDelete(true);
              }}
              data-delete
            >
              <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
              {t.delete}
            </button>
          )}
        </div>
      )}
      {confirmDelete && (
        <ConfirmDialog
          open
          title={t.deleteTitle(name)}
          body={t.deleteBody}
          confirmLabel={t.delete}
          pending={pending}
          onConfirm={() => run(() => deleteItem(id), t.deleted)}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
}
