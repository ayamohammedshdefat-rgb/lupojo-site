'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition, type FormEvent } from 'react';
import { LoaderCircle, ShieldCheck, UserMinus, UserPlus } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { ar } from '@/i18n/ar';
import { DATE_LOCALE, TIME_ZONE } from '@/lib/format';
import { addTeamMember, setTeamRole } from '@/server/actions/admin-team';
import type { TeamMember } from '@/server/repos/admin';
import { ConfirmDialog } from './ConfirmDialog';
import { Field, FormCard } from './fields';
import { cardCls, inputCls, primaryBtn } from './styles';

const t = ar.admin.team;
const dateFormat = new Intl.DateTimeFormat(DATE_LOCALE, { dateStyle: 'medium', timeZone: TIME_ZONE });

export function TeamManager({ members }: { members: TeamMember[] }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'owner' | 'staff'>('staff');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const [pending, start] = useTransition();

  function onAdd(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await addTeamMember({ email, role, password });
      if (res.ok) {
        toast(res.created ? t.added : t.addedExisting);
        setEmail('');
        setPassword('');
        setRole('staff');
        setErrors({});
        router.refresh();
      } else {
        setErrors(res.fieldErrors ?? {});
        toast(res.message, 'error');
      }
    });
  }

  function change(uid: string, next: 'owner' | 'staff' | 'none') {
    start(async () => {
      const res = await setTeamRole({ uid, role: next });
      if (res.ok) {
        toast(next === 'none' ? t.removed : t.roleChanged);
        setRemoving(null);
        router.refresh();
      } else {
        toast(res.message, 'error');
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <FormCard title={t.add} hint={t.intro} id="card-team-add">
        <form onSubmit={onAdd} noValidate className="grid gap-4 sm:grid-cols-2" data-team-form>
          <Field label={t.email} htmlFor="t-email" error={errors.email} className="sm:col-span-2">
            <input
              id="t-email"
              type="email"
              dir="ltr"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={errors.email ? true : undefined}
              className={`${inputCls} text-start`}
            />
          </Field>
          <Field label={t.role} htmlFor="t-role">
            <select id="t-role" value={role} onChange={(e) => setRole(e.target.value as 'owner' | 'staff')} className={inputCls}>
              <option value="staff">{t.roles.staff}</option>
              <option value="owner">{t.roles.owner}</option>
            </select>
          </Field>
          <Field label={t.password} htmlFor="t-password" error={errors.password} hint={t.passwordHint}>
            <input
              id="t-password"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={errors.password ? true : undefined}
              className={`${inputCls} text-start`}
            />
          </Field>
          <div className="flex justify-end sm:col-span-2">
            <button type="submit" className={primaryBtn} disabled={pending || !email} data-team-submit>
              {pending ? (
                <LoaderCircle size={18} strokeWidth={2} className="animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus size={18} strokeWidth={1.75} aria-hidden="true" />
              )}
              {pending ? t.adding : t.submit}
            </button>
          </div>
        </form>
      </FormCard>

      <section aria-labelledby="team-members" className="flex flex-col gap-2">
        <h2 id="team-members" className="px-1 text-sm leading-ui font-bold text-muted">
          {t.members}
        </h2>
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li key={m.uid} className={`${cardCls} flex flex-wrap items-center gap-3 p-4`} data-team-member={m.email}>
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent/15 text-accent-hi">
                <ShieldCheck size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span dir="ltr" className="truncate text-start text-[15px] leading-ui font-semibold text-fg">
                  {m.email}
                </span>
                <span className="text-xs leading-ui text-muted">
                  {m.isSelf && <span className="me-2 font-bold text-accent-hi">{t.you}</span>}
                  {m.disabled && <span className="me-2 text-danger">{t.disabled}</span>}
                  {m.lastSignIn ? `${t.lastSignIn}: ${dateFormat.format(new Date(m.lastSignIn))}` : t.neverSignedIn}
                </span>
              </div>
              {m.isSelf ? (
                <span className="rounded-full bg-white/8 px-3 py-1 text-sm leading-ui font-semibold text-fg">{t.roles[m.role]}</span>
              ) : (
                <div className="flex items-center gap-1">
                  <label htmlFor={`role-${m.uid}`} className="sr-only">
                    {t.changeRole(m.email)}
                  </label>
                  <select
                    id={`role-${m.uid}`}
                    value={m.role}
                    disabled={pending}
                    onChange={(e) => change(m.uid, e.target.value as 'owner' | 'staff')}
                    className={`${inputCls} min-h-10 w-auto py-2`}
                    data-team-role
                  >
                    <option value="staff">{t.roles.staff}</option>
                    <option value="owner">{t.roles.owner}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setRemoving(m)}
                    disabled={pending}
                    aria-label={`${t.remove}: ${m.email}`}
                    title={t.remove}
                    className="inline-flex size-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger/15 hover:text-danger"
                    data-team-remove
                  >
                    <UserMinus size={20} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {removing && (
        <ConfirmDialog
          open
          title={t.removeTitle(removing.email)}
          body={t.removeBody}
          confirmLabel={t.remove}
          pending={pending}
          onConfirm={() => change(removing.uid, 'none')}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
