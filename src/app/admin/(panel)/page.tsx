import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import { EyeOff, Plus, Star } from 'lucide-react';
import { AppIcon } from '@/components/icons/AppIcon';
import { ItemActions } from '@/components/admin/ItemActions';
import { cardCls, primaryBtn } from '@/components/admin/styles';
import { ar } from '@/i18n/ar';
import { formatInt, formatPriceList, formatRating } from '@/lib/format';
import { getAdminMenu, type AdminItem } from '@/server/repos/admin';
import { getStaff } from '@/server/session';
import type { Section } from '@/types/menu';

const t = ar.admin.items;

export default function AdminItemsPage({ searchParams }: PageProps<'/admin'>) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ItemsList searchParams={searchParams} />
    </Suspense>
  );
}

async function ItemsList({ searchParams }: { searchParams: PageProps<'/admin'>['searchParams'] }) {
  const { tab } = await searchParams;
  const showArchived = tab === 'archived';
  const [{ sections, items }, staff] = await Promise.all([getAdminMenu(), getStaff()]);
  const active = items.filter((i) => !i.archived);
  const archived = items.filter((i) => i.archived);
  const list = showArchived ? archived : active;

  const known = new Set(sections.map((s) => s.id));
  const groups: { section: Section | null; items: AdminItem[] }[] = [
    ...sections.map((s) => ({ section: s, items: list.filter((i) => i.sectionId === s.id) })),
    { section: null, items: list.filter((i) => !known.has(i.sectionId)) },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl leading-heading font-bold text-fg">{t.title}</h1>
        <Link href="/admin/items/new" className={primaryBtn} data-add-item>
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          {t.add}
        </Link>
      </div>

      <div role="tablist" aria-label={t.title} className="flex gap-2">
        {[
          { key: 'active', href: '/admin', label: t.activeTab, count: active.length, current: !showArchived },
          { key: 'archived', href: '/admin?tab=archived', label: t.archivedTab, count: archived.length, current: showArchived },
        ].map((tabItem) => (
          <Link
            key={tabItem.key}
            href={tabItem.href}
            role="tab"
            aria-selected={tabItem.current}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm leading-ui font-semibold transition-colors ${
              tabItem.current ? 'bg-fg text-canvas' : 'glass text-muted hover:text-fg'
            }`}
          >
            {tabItem.label}
            <span className="tabular text-xs opacity-70">{formatInt(tabItem.count)}</span>
          </Link>
        ))}
      </div>

      {groups.length === 0 ? (
        <p className={`${cardCls} p-8 text-center text-sm leading-ar text-muted`}>{showArchived ? t.emptyArchived : t.empty}</p>
      ) : (
        groups.map(({ section, items: rows }) => (
          <section key={section?.id ?? 'other'} aria-labelledby={`sec-${section?.id ?? 'other'}`} className="flex flex-col gap-2">
            <h2 id={`sec-${section?.id ?? 'other'}`} className="flex items-center gap-2 px-1 text-sm leading-ui font-bold text-muted">
              {section && <AppIcon name={section.icon} size={18} />}
              {section?.nameAr ?? t.otherSection}
              {section?.visibility === 'hidden' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2 py-0.5 text-xs">
                  <EyeOff size={12} strokeWidth={2} aria-hidden="true" />
                  {t.hidden}
                </span>
              )}
            </h2>
            <ul className="flex flex-col gap-2">
              {rows.map((item) => (
                <ItemRow key={item.id} item={item} canDelete={staff?.role === 'owner'} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function ItemRow({ item, canDelete }: { item: AdminItem; canDelete: boolean }) {
  const dim = item.visibility === 'hidden' || item.archived;
  return (
    <li className={`${cardCls} flex items-center gap-3 p-3 sm:gap-4`} data-admin-item={item.slug}>
      <div className={`relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-surface-2 sm:size-[72px] ${dim ? 'opacity-55' : ''}`}>
        {item.image ? (
          <Image src={item.image.url} alt="" fill sizes="72px" className="object-cover" />
        ) : (
          <AppIcon name={item.icon} size={30} className="text-accent-hi" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={`/admin/items/${item.id}`} className="truncate text-base leading-heading font-bold text-fg hover:text-accent-hi">
            {item.nameAr}
          </Link>
          {item.visibility === 'hidden' && <Chip tone="muted">{t.hidden}</Chip>}
          {item.availability === 'unavailable' && <Chip tone="danger">{t.unavailable}</Chip>}
          {item.featured && <Chip tone="accent">{t.featured}</Chip>}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-ui text-muted">
          <span dir="ltr" className="tabular">
            {formatPriceList(item.prices.map((p) => p.amountFils))}
          </span>
          <span className="inline-flex items-center gap-1">
            <Star size={14} strokeWidth={2} className="text-gold" fill="currentColor" aria-hidden="true" />
            {item.ratingCount > 0 ? (
              <>
                <span className="tabular">{formatRating(item.ratingAvg)}</span>
                <span>· {t.ratings(item.ratingCount)}</span>
              </>
            ) : (
              t.ratings(0)
            )}
          </span>
        </div>
      </div>
      <ItemActions
        id={item.id}
        name={item.nameAr}
        archived={item.archived}
        visibility={item.visibility}
        availability={item.availability}
        canDelete={canDelete}
      />
    </li>
  );
}

function Chip({ tone, children }: { tone: 'muted' | 'danger' | 'accent'; children: string }) {
  const cls = {
    muted: 'bg-white/8 text-muted',
    danger: 'bg-danger/15 text-danger',
    accent: 'bg-accent/15 text-accent-hi',
  }[tone];
  return <span className={`rounded-full px-2 py-0.5 text-xs leading-ui font-semibold ${cls}`}>{children}</span>;
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label={ar.common.loading}>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="skeleton h-[90px] rounded-[24px]" />
      ))}
    </div>
  );
}
