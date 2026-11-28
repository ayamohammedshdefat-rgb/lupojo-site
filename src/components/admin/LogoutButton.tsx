'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { ar } from '@/i18n/ar';
import { ghostBtn } from './styles';

export function LogoutButton({ email }: { email: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => undefined);
    router.replace('/admin/login');
    router.refresh();
  }

  return (
    <button type="button" onClick={logout} disabled={pending} className={`${ghostBtn} max-sm:px-2`} title={email}>
      <LogOut size={16} strokeWidth={2} className="rtl:-scale-x-100" aria-hidden="true" />
      <span className="max-sm:sr-only">{ar.admin.logout}</span>
    </button>
  );
}
