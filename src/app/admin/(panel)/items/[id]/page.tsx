import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ItemForm } from '@/components/admin/ItemForm';
import { FormSkeleton } from '@/components/admin/FormSkeleton';
import { ar } from '@/i18n/ar';
import { getAdminItem, getAdminSections } from '@/server/repos/admin';

export default function EditItemPage({ params }: PageProps<'/admin/items/[id]'>) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl leading-heading font-bold text-fg">{ar.admin.form.editTitle}</h1>
      <Suspense fallback={<FormSkeleton />}>
        <EditItemForm params={params} />
      </Suspense>
    </div>
  );
}

async function EditItemForm({ params }: { params: PageProps<'/admin/items/[id]'>['params'] }) {
  const { id } = await params;
  const [item, sections] = await Promise.all([getAdminItem(id), getAdminSections()]);
  if (!item) notFound();
  return <ItemForm key={`${item.id}:${item.updatedAt ?? ''}`} item={item} sections={sections} />;
}
