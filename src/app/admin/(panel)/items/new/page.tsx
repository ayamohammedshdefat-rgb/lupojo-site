import { Suspense } from 'react';
import { ItemForm } from '@/components/admin/ItemForm';
import { FormSkeleton } from '@/components/admin/FormSkeleton';
import { ar } from '@/i18n/ar';
import { getAdminSections } from '@/server/repos/admin';

export default function NewItemPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl leading-heading font-bold text-fg">{ar.admin.form.newTitle}</h1>
      <Suspense fallback={<FormSkeleton />}>
        <NewItemForm />
      </Suspense>
    </div>
  );
}

async function NewItemForm() {
  const sections = await getAdminSections();
  return <ItemForm item={null} sections={sections} />;
}
