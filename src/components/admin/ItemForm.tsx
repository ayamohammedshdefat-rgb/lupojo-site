'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFieldArray, useForm, useWatch, get, type FieldErrors, type Path } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { LoaderCircle, Plus, Save, Trash2 } from 'lucide-react';
import { AppIcon } from '@/components/icons/AppIcon';
import { ICON_KEYS, type IconKey } from '@/components/icons/keys';
import { ICON_REGISTRY } from '@/components/icons/registry';
import { toast } from '@/components/ui/toast';
import { ar } from '@/i18n/ar';
import { formatAmount } from '@/lib/format';
import { itemFormSchema, slugify, toItemInput, type ItemFormValues } from '@/schemas/admin';
import { saveItem } from '@/server/actions/admin-items';
import { BADGES, type Item, type Section } from '@/types/menu';
import { Field, FieldError, FormCard } from './fields';
import { ImageField } from './ImageField';
import { IngredientsField } from './IngredientsField';
import { iconBtn, inputCls, primaryBtn, secondaryBtn, textareaCls } from './styles';

const f = ar.admin.form;

function defaultsFor(item: Item | null, sections: Section[]): ItemFormValues {
  const firstSection = sections[0];
  return {
    sectionId: item?.sectionId ?? firstSection?.id ?? '',
    nameAr: item?.nameAr ?? '',
    nameEn: item?.nameEn ?? '',
    slug: item?.slug ?? '',
    taglineAr: item?.taglineAr ?? '',
    taglineEn: item?.taglineEn ?? '',
    descriptionAr: item?.descriptionAr ?? '',
    descriptionEn: item?.descriptionEn ?? '',
    ingredients: item?.ingredients ?? [],
    prices: item?.prices.length
      ? item.prices.map((p) => ({ labelAr: p.labelAr ?? '', labelEn: p.labelEn ?? '', amount: formatAmount(p.amountFils) }))
      : [{ labelAr: '', labelEn: '', amount: '' }],
    calories: item?.calories ? String(item.calories) : '',
    badges: item?.badges ?? [],
    icon: item?.icon ?? firstSection?.icon ?? 'utensils',
    image: item?.image ?? null,
    featured: item?.featured ?? false,
    visibility: item?.visibility ?? 'visible',
    availability: item?.availability ?? 'available',
    unavailableNote: item?.unavailableNote ?? '',
  };
}

const errorOf = (errors: FieldErrors<ItemFormValues>, name: string): string | undefined => {
  const e = get(errors, name) as { message?: string; root?: { message?: string } } | undefined;
  return e?.message ?? e?.root?.message;
};

/** Add / edit an item. Validates with the shared zod schema; the server validates again. */
export function ItemForm({ item, sections }: { item: Item | null; sections: Section[] }) {
  const router = useRouter();
  const form = useForm<ItemFormValues, unknown, z.output<typeof itemFormSchema>>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: defaultsFor(item, sections),
    mode: 'onTouched',
  });
  const { register, control, handleSubmit, setValue, setError, formState } = form;
  const { errors, isSubmitting } = formState;
  const prices = useFieldArray({ control, name: 'prices' });
  const [nameAr, nameEn, ingredients, image, icon, availability] = useWatch({
    control,
    name: ['nameAr', 'nameEn', 'ingredients', 'image', 'icon', 'availability'],
  });

  const onSubmit = handleSubmit(
    async (values) => {
      const res = await saveItem(toItemInput(values), item?.id ?? null);
      if (res.ok) {
        toast(item ? ar.admin.items.updated : f.created);
        router.push('/admin');
        router.refresh();
        return;
      }
      for (const [key, message] of Object.entries(res.fieldErrors ?? {})) {
        setError(key as Path<ItemFormValues>, { message });
      }
      toast(res.message, 'error');
    },
    () => toast(f.fixErrors, 'error'),
  );

  const field = (name: Path<ItemFormValues>) => {
    const error = errorOf(errors, name);
    return {
      id: `f-${name.replace(/\./g, '-')}`,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error ? `f-${name.replace(/\./g, '-')}-error` : undefined,
      error,
    };
  };

  const fSection = field('sectionId');
  const fNameAr = field('nameAr');
  const fNameEn = field('nameEn');
  const fSlug = field('slug');
  const fTagAr = field('taglineAr');
  const fTagEn = field('taglineEn');
  const fDescAr = field('descriptionAr');
  const fDescEn = field('descriptionEn');
  const fCal = field('calories');
  const fNote = field('unavailableNote');

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5" data-item-form>
      <FormCard title={f.basics} id="card-basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={f.section} htmlFor={fSection.id} error={fSection.error} className="sm:col-span-2">
            <select {...register('sectionId')} id={fSection.id} aria-invalid={fSection['aria-invalid']} className={inputCls}>
              <option value="" disabled>
                {f.chooseSection}
              </option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameAr}
                </option>
              ))}
            </select>
          </Field>
          <Field label={f.nameAr} htmlFor={fNameAr.id} error={fNameAr.error}>
            <input {...register('nameAr')} id={fNameAr.id} aria-invalid={fNameAr['aria-invalid']} aria-describedby={fNameAr['aria-describedby']} className={inputCls} />
          </Field>
          <Field label={f.nameEn} htmlFor={fNameEn.id} error={fNameEn.error}>
            <input {...register('nameEn')} id={fNameEn.id} dir="ltr" aria-invalid={fNameEn['aria-invalid']} aria-describedby={fNameEn['aria-describedby']} className={`${inputCls} text-start`} />
          </Field>
          <Field label={f.slug} htmlFor={fSlug.id} error={fSlug.error} hint={f.slugHint} optional={f.optional} className="sm:col-span-2">
            <input
              {...register('slug')}
              id={fSlug.id}
              dir="ltr"
              placeholder={slugify(nameEn ?? '') || 'double-smash'}
              aria-invalid={fSlug['aria-invalid']}
              aria-describedby={fSlug['aria-describedby']}
              className={`${inputCls} text-start`}
            />
          </Field>
        </div>
      </FormCard>

      <FormCard title={f.photo} id="card-photo">
        <ImageField
          value={image ?? null}
          onChange={(img) => setValue('image', img, { shouldDirty: true })}
          alt={[nameAr, nameEn].filter(Boolean).join(' — ')}
          icon={(icon ?? 'utensils') as IconKey}
          error={errorOf(errors, 'image')}
        />
      </FormCard>

      <FormCard title={f.prices} id="card-prices">
        <ul className="flex flex-col gap-3">
          {prices.fields.map((row, i) => {
            const fa = field(`prices.${i}.amount`);
            return (
              <li key={row.id} className="grid grid-cols-[1fr_1fr] gap-3 rounded-[20px] border border-line p-3 sm:grid-cols-[1fr_1fr_160px_auto] sm:items-end" data-price-row>
                <Field label={f.priceLabelAr} htmlFor={`f-prices-${i}-labelAr`} optional={f.optional}>
                  <input {...register(`prices.${i}.labelAr`)} id={`f-prices-${i}-labelAr`} className={inputCls} />
                </Field>
                <Field label={f.priceLabelEn} htmlFor={`f-prices-${i}-labelEn`} optional={f.optional}>
                  <input {...register(`prices.${i}.labelEn`)} id={`f-prices-${i}-labelEn`} dir="ltr" className={`${inputCls} text-start`} />
                </Field>
                <Field label={f.priceAmount} htmlFor={fa.id} error={fa.error}>
                  <input
                    {...register(`prices.${i}.amount`)}
                    id={fa.id}
                    dir="ltr"
                    inputMode="decimal"
                    placeholder="2.75"
                    aria-invalid={fa['aria-invalid']}
                    aria-describedby={fa['aria-describedby']}
                    className={`${inputCls} tabular text-start`}
                  />
                </Field>
                <div className="flex items-end justify-end">
                  <button
                    type="button"
                    onClick={() => prices.remove(i)}
                    disabled={prices.fields.length === 1}
                    aria-label={f.removePrice}
                    className={`${iconBtn} hover:text-danger disabled:pointer-events-none disabled:opacity-30`}
                  >
                    <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        {errorOf(errors, 'prices') && <FieldError message={errorOf(errors, 'prices')!} />}
        <button
          type="button"
          onClick={() => prices.append({ labelAr: '', labelEn: '', amount: '' })}
          disabled={prices.fields.length >= 6}
          className={`${secondaryBtn} self-start`}
        >
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          {f.addPrice}
        </button>
      </FormCard>

      <FormCard title={f.ingredients} id="card-ingredients">
        <IngredientsField
          value={ingredients ?? []}
          onChange={(next) => setValue('ingredients', next, { shouldDirty: true, shouldValidate: true })}
          error={
            errorOf(errors, 'ingredients') ??
            (Array.isArray(errors.ingredients) ? errors.ingredients.find((e) => e?.message)?.message : undefined)
          }
        />
      </FormCard>

      <FormCard title={f.details} id="card-details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={f.taglineAr} htmlFor={fTagAr.id} error={fTagAr.error} optional={f.optional}>
            <input {...register('taglineAr')} id={fTagAr.id} aria-invalid={fTagAr['aria-invalid']} className={inputCls} />
          </Field>
          <Field label={f.taglineEn} htmlFor={fTagEn.id} error={fTagEn.error} optional={f.optional}>
            <input {...register('taglineEn')} id={fTagEn.id} dir="ltr" aria-invalid={fTagEn['aria-invalid']} className={`${inputCls} text-start`} />
          </Field>
          <Field label={f.descriptionAr} htmlFor={fDescAr.id} error={fDescAr.error} optional={f.optional}>
            <textarea {...register('descriptionAr')} id={fDescAr.id} rows={3} aria-invalid={fDescAr['aria-invalid']} className={textareaCls} />
          </Field>
          <Field label={f.descriptionEn} htmlFor={fDescEn.id} error={fDescEn.error} optional={f.optional}>
            <textarea {...register('descriptionEn')} id={fDescEn.id} rows={3} dir="ltr" aria-invalid={fDescEn['aria-invalid']} className={`${textareaCls} text-start`} />
          </Field>
          <Field label={f.calories} htmlFor={fCal.id} error={fCal.error} optional={f.optional}>
            <input {...register('calories')} id={fCal.id} dir="ltr" inputMode="numeric" aria-invalid={fCal['aria-invalid']} className={`${inputCls} tabular text-start`} />
          </Field>
        </div>
      </FormCard>

      <FormCard title={f.badges} id="card-badges">
        <div className="flex flex-wrap gap-2">
          {BADGES.map((b) => (
            <label key={b} className="relative cursor-pointer">
              <input type="checkbox" value={b} {...register('badges')} className="peer sr-only" />
              <span className="glass inline-flex min-h-11 items-center rounded-full px-4 text-sm leading-ui font-semibold text-muted transition-colors peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-fg peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                {ar.badges[b]}
              </span>
            </label>
          ))}
        </div>
        {errorOf(errors, 'badges') && <FieldError message={errorOf(errors, 'badges')!} />}
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm leading-ui text-fg">
          <input type="checkbox" {...register('featured')} className="size-5 accent-[var(--color-accent)]" />
          {f.featured}
        </label>
      </FormCard>

      <FormCard title={f.icon} hint={f.iconHint} id="card-icon">
        <div role="radiogroup" aria-label={f.icon} className="grid grid-cols-5 gap-2 sm:grid-cols-10">
          {ICON_KEYS.map((key) => (
            <label key={key} className="relative cursor-pointer" title={ICON_REGISTRY[key].labelAr}>
              <input type="radio" value={key} {...register('icon')} className="peer sr-only" aria-label={ICON_REGISTRY[key].labelAr} />
              <span className="grid aspect-square place-items-center rounded-2xl border border-line bg-surface-2 text-muted transition-colors hover:text-fg peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-accent-hi peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                <AppIcon name={key} size={24} />
              </span>
            </label>
          ))}
        </div>
      </FormCard>

      <FormCard title={f.status} id="card-status">
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">{f.status}</legend>
            {(['visible', 'hidden'] as const).map((v) => (
              <label key={v} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm leading-ui text-fg">
                <input type="radio" value={v} {...register('visibility')} className="size-5 accent-[var(--color-accent)]" />
                {v === 'visible' ? f.visible : f.hidden}
              </label>
            ))}
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">{f.available}</legend>
            {(['available', 'unavailable'] as const).map((v) => (
              <label key={v} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm leading-ui text-fg">
                <input type="radio" value={v} {...register('availability')} className="size-5 accent-[var(--color-accent)]" />
                {v === 'available' ? f.available : f.unavailable}
              </label>
            ))}
          </fieldset>
          {availability === 'unavailable' && (
            <Field label={f.unavailableNote} htmlFor={fNote.id} error={fNote.error} optional={f.optional} className="sm:col-span-2">
              <input {...register('unavailableNote')} id={fNote.id} placeholder={f.unavailableNotePlaceholder} className={inputCls} />
            </Field>
          )}
        </div>
      </FormCard>

      <div className="sticky bottom-0 z-30 -mx-4 border-t border-line bg-canvas/90 px-4 py-3 backdrop-blur-xl lg:-mx-8 lg:px-8">
        <div className="flex items-center justify-end gap-2">
          <Link href="/admin" className={secondaryBtn}>
            {ar.admin.cancel}
          </Link>
          <button type="submit" className={primaryBtn} disabled={isSubmitting} data-save>
            {isSubmitting ? (
              <LoaderCircle size={18} strokeWidth={2} className="animate-spin" aria-hidden="true" />
            ) : (
              <Save size={18} strokeWidth={1.75} aria-hidden="true" />
            )}
            {isSubmitting ? ar.admin.saving : ar.admin.save}
          </button>
        </div>
      </div>
    </form>
  );
}
