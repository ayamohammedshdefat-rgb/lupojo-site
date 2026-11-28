'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageSquareText, Settings, Users, UtensilsCrossed } from 'lucide-react';
import { ar } from '@/i18n/ar';
import { formatInt } from '@/lib/format';

const t = ar.admin.nav;

export function AdminNav({ pending, isOwner }: { pending: number; isOwner: boolean }) {
  const pathname = usePathname();
  const links = [
    { href: '/admin', label: t.items, icon: UtensilsCrossed, active: pathname === '/admin' || pathname.startsWith('/admin/items') },
    { href: '/admin/comments', label: t.comments, icon: MessageSquareText, active: pathname.startsWith('/admin/comments'), badge: pending },
    ...(isOwner
      ? [
          { href: '/admin/team', label: t.team, icon: Users, active: pathname.startsWith('/admin/team') },
          { href: '/admin/settings', label: t.settings, icon: Settings, active: pathname.startsWith('/admin/settings') },
        ]
      : []),
  ];

  return (
    <nav aria-label={t.label} className="mx-auto max-w-[1100px] px-2 lg:px-6">
      <ul className="no-scrollbar flex gap-1 overflow-x-auto">
        {links.map(({ href, label, icon: Icon, active, badge }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative inline-flex min-h-12 items-center gap-2 px-3 text-sm leading-ui font-semibold transition-colors duration-180 ${
                active ? 'text-fg' : 'text-muted hover:text-fg'
              }`}
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
              {label}
              {badge ? (
                <span className="tabular min-w-6 rounded-full bg-accent px-1.5 text-center text-xs leading-5 font-bold text-black" data-pending-count>
                  {formatInt(badge)}
                </span>
              ) : null}
              {active && <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent" />}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
