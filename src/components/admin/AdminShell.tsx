import Link from 'next/link';
import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { ar } from '@/i18n/ar';
import { DEFAULT_LOGO } from '@/lib/brand';
import { getPendingCount } from '@/server/repos/admin';
import { requireStaff } from '@/server/session';
import { AdminNav } from './AdminNav';
import { LogoutButton } from './LogoutButton';
import { ghostBtn } from './styles';

/** Dashboard chrome: brand, sections, signed-in account. Renders children only for staff. */
export async function AdminShell({ children }: { children: ReactNode }) {
  const staff = await requireStaff();
  const pending = await getPendingCount();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center gap-3 px-4 lg:px-8">
          <Link href="/admin" className="flex shrink-0 items-center gap-3" aria-label={ar.admin.title}>
            {/* eslint-disable-next-line @next/next/no-img-element -- vector logo */}
            <img src={DEFAULT_LOGO} alt="" width={1376} height={404} className="h-7 w-auto" />
            <span className="text-sm leading-ui font-bold text-muted max-sm:hidden">{ar.admin.title}</span>
          </Link>
          <div className="ms-auto flex items-center gap-1">
            <a href="/" target="_blank" rel="noopener" className={`${ghostBtn} max-sm:px-2`}>
              <ExternalLink size={16} strokeWidth={2} aria-hidden="true" />
              <span className="max-sm:sr-only">{ar.admin.viewMenu}</span>
            </a>
            <LogoutButton email={staff.email} />
          </div>
        </div>
        <AdminNav pending={pending} isOwner={staff.role === 'owner'} />
      </header>
      <main id="main" className="mx-auto w-full max-w-[1100px] px-4 pt-6 pb-28 lg:px-8 lg:pt-8">
        {children}
      </main>
    </>
  );
}

export function AdminShellSkeleton() {
  return (
    <div aria-busy="true" aria-label={ar.common.loading}>
      <div className="h-[116px] border-b border-line" />
      <div className="mx-auto flex max-w-[1100px] flex-col gap-3 px-4 pt-8 lg:px-8">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-20 rounded-[24px]" />
        ))}
      </div>
    </div>
  );
}
