import { Suspense } from 'react';
import { FormSkeleton } from '@/components/admin/FormSkeleton';
import { TeamManager } from '@/components/admin/TeamManager';
import { ar } from '@/i18n/ar';
import { getTeam } from '@/server/repos/admin';

export default function AdminTeamPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl leading-heading font-bold text-fg">{ar.admin.team.title}</h1>
      <Suspense fallback={<FormSkeleton />}>
        <Team />
      </Suspense>
    </div>
  );
}

async function Team() {
  const members = await getTeam();
  return <TeamManager members={members} />;
}
