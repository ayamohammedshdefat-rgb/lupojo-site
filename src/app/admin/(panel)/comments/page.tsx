import Link from 'next/link';
import { Suspense } from 'react';
import { CommentActions } from '@/components/admin/CommentActions';
import { cardCls } from '@/components/admin/styles';
import { Stars } from '@/components/ui/Stars';
import { ar } from '@/i18n/ar';
import { DATE_LOCALE, TIME_ZONE } from '@/lib/format';
import { COMMENT_STATUSES, getAdminComments, type CommentStatus } from '@/server/repos/admin';

const t = ar.admin.comments;
const LABELS: Record<CommentStatus, string> = { pending: t.pending, approved: t.approved, rejected: t.rejected };
const EMPTY: Record<CommentStatus, string> = { pending: t.emptyPending, approved: t.emptyApproved, rejected: t.emptyRejected };

const dateFormat = new Intl.DateTimeFormat(DATE_LOCALE, { dateStyle: 'medium', timeStyle: 'short', timeZone: TIME_ZONE });

export default function AdminCommentsPage({ searchParams }: PageProps<'/admin/comments'>) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl leading-heading font-bold text-fg">{t.title}</h1>
      <Suspense fallback={<div className="skeleton h-64 rounded-[24px]" aria-busy="true" />}>
        <CommentsList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CommentsList({ searchParams }: { searchParams: PageProps<'/admin/comments'>['searchParams'] }) {
  const { status: raw } = await searchParams;
  const status: CommentStatus = COMMENT_STATUSES.includes(raw as CommentStatus) ? (raw as CommentStatus) : 'pending';
  const comments = await getAdminComments(status);

  return (
    <>
      <div role="tablist" aria-label={t.title} className="flex flex-wrap gap-2">
        {COMMENT_STATUSES.map((s) => (
          <Link
            key={s}
            href={s === 'pending' ? '/admin/comments' : `/admin/comments?status=${s}`}
            role="tab"
            aria-selected={s === status}
            className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm leading-ui font-semibold transition-colors ${
              s === status ? 'bg-fg text-canvas' : 'glass text-muted hover:text-fg'
            }`}
          >
            {LABELS[s]}
          </Link>
        ))}
      </div>

      {comments.length === 0 ? (
        <p className={`${cardCls} p-8 text-center text-sm leading-ar text-muted`}>{EMPTY[status]}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {comments.map((c) => (
            <li key={c.id} className={`${cardCls} flex flex-col gap-3 p-4 sm:p-5`} data-admin-comment={c.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-ui">
                  <span className="font-bold text-fg">{c.displayName}</span>
                  <span className="text-muted">{t.onItem}</span>
                  {c.itemSlug ? (
                    <a href={`/item/${c.itemSlug}`} target="_blank" rel="noopener" className="font-semibold text-accent-hi hover:underline">
                      {c.itemName}
                    </a>
                  ) : (
                    <span className="font-semibold text-muted">{c.itemName}</span>
                  )}
                </div>
                <Stars value={c.rating} size={16} label={`${c.rating} / 5`} />
              </div>
              {/* Customer words are shown verbatim (the one place emoji may appear). */}
              <p className="text-[15px] leading-ar whitespace-pre-line text-fg/90">{c.comment}</p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                {c.createdAt && (
                  <time dateTime={c.createdAt} className="text-xs leading-ui text-muted">
                    {dateFormat.format(new Date(c.createdAt))}
                  </time>
                )}
                <CommentActions reviewId={c.id} status={c.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
