import { Suspense } from 'react';
import { FormSkeleton } from '@/components/admin/FormSkeleton';
import { SettingsForm } from '@/components/admin/SettingsForm';
import { ar } from '@/i18n/ar';
import { getAdminSettings } from '@/server/repos/admin';
import { requireOwner } from '@/server/session';

export default function AdminSettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl leading-heading font-bold text-fg">{ar.admin.settings.title}</h1>
      <Suspense fallback={<FormSkeleton />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  await requireOwner();
  const settings = await getAdminSettings();
  return (
    <SettingsForm
      facebook={settings.social.facebook ?? ''}
      instagram={settings.social.instagram ?? ''}
      mapsUrl={settings.location.mapsUrl ?? ''}
      autoApproveComments={settings.reviews.autoApproveComments}
    />
  );
}
