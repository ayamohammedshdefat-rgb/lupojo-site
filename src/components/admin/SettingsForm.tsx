'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition, type FormEvent } from 'react';
import { LoaderCircle, Save } from 'lucide-react';
import { FacebookIcon, InstagramIcon } from '@/components/icons/social';
import { toast } from '@/components/ui/toast';
import { ar } from '@/i18n/ar';
import { saveSettings } from '@/server/actions/admin-settings';
import { Field, FormCard } from './fields';
import { inputCls, primaryBtn } from './styles';

const t = ar.admin.settings;

type SettingsFormProps = { facebook: string; instagram: string; autoApproveComments: boolean };

export function SettingsForm(initial: SettingsFormProps) {
  const router = useRouter();
  const [facebook, setFacebook] = useState(initial.facebook);
  const [instagram, setInstagram] = useState(initial.instagram);
  const [autoApprove, setAutoApprove] = useState(initial.autoApproveComments);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await saveSettings({ social: { facebook, instagram }, autoApproveComments: autoApprove });
      if (res.ok) {
        setErrors({});
        toast(t.saved);
        router.refresh();
      } else {
        setErrors(res.fieldErrors ?? {});
        toast(res.message, 'error');
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5" data-settings-form>
      <FormCard title={t.social} hint={t.socialHint} id="card-social">
        <Field label={t.facebook} htmlFor="s-facebook" error={errors['social.facebook']}>
          <div className="relative" dir="ltr">
            <FacebookIcon size={20} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id="s-facebook"
              type="url"
              dir="ltr"
              inputMode="url"
              placeholder="https://www.facebook.com/…"
              value={facebook}
              onChange={(e) => setFacebook(e.target.value)}
              aria-invalid={errors['social.facebook'] ? true : undefined}
              className={`${inputCls} ps-12 text-start`}
            />
          </div>
        </Field>
        <Field label={t.instagram} htmlFor="s-instagram" error={errors['social.instagram']}>
          <div className="relative" dir="ltr">
            <InstagramIcon size={20} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id="s-instagram"
              type="url"
              dir="ltr"
              inputMode="url"
              placeholder="https://www.instagram.com/…"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              aria-invalid={errors['social.instagram'] ? true : undefined}
              className={`${inputCls} ps-12 text-start`}
            />
          </div>
        </Field>
      </FormCard>

      <FormCard title={t.reviews} hint={t.autoApproveHint} id="card-reviews">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm leading-ui text-fg">
          <input type="checkbox" checked={autoApprove} onChange={(e) => setAutoApprove(e.target.checked)} className="size-5 accent-[var(--color-accent)]" />
          {t.autoApprove}
        </label>
      </FormCard>

      <div className="flex justify-end">
        <button type="submit" className={primaryBtn} disabled={pending} data-save>
          {pending ? (
            <LoaderCircle size={18} strokeWidth={2} className="animate-spin" aria-hidden="true" />
          ) : (
            <Save size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
          {pending ? ar.admin.saving : ar.admin.save}
        </button>
      </div>
    </form>
  );
}
