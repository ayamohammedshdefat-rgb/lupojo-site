'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Check, EyeOff, X } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { ar } from '@/i18n/ar';
import { moderateComment } from '@/server/actions/admin-reviews';
import type { CommentStatus } from '@/server/repos/admin';
import { dangerBtn, primaryBtn, secondaryBtn } from './styles';

const t = ar.admin.comments;

export function CommentActions({ reviewId, status }: { reviewId: string; status: CommentStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function moderate(next: 'approved' | 'rejected') {
    start(async () => {
      const res = await moderateComment({ reviewId, status: next });
      if (res.ok) {
        toast(next === 'approved' ? t.approvedDone : t.rejectedDone);
        router.refresh();
      } else {
        toast(res.message, 'error');
      }
    });
  }

  return (
    <div className="flex flex-wrap gap-2" data-comment-actions={reviewId}>
      {status !== 'approved' && (
        <button type="button" className={`${primaryBtn} min-h-10`} disabled={pending} onClick={() => moderate('approved')} data-approve>
          <Check size={16} strokeWidth={2} aria-hidden="true" />
          {t.approve}
        </button>
      )}
      {status === 'pending' && (
        <button type="button" className={`${dangerBtn} min-h-10`} disabled={pending} onClick={() => moderate('rejected')} data-reject>
          <X size={16} strokeWidth={2} aria-hidden="true" />
          {t.reject}
        </button>
      )}
      {status === 'approved' && (
        <button type="button" className={`${secondaryBtn} min-h-10`} disabled={pending} onClick={() => moderate('rejected')} data-unpublish>
          <EyeOff size={16} strokeWidth={2} aria-hidden="true" />
          {t.unpublish}
        </button>
      )}
    </div>
  );
}
