import { Suspense } from 'react';
import { AdminShell, AdminShellSkeleton } from '@/components/admin/AdminShell';

/**
 * Signed-in dashboard. The session is read inside the Suspense boundary (Cache Components),
 * and AdminShell renders the pages only after requireStaff() succeeds.
 */
export default function PanelLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <Suspense fallback={<AdminShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
