import { z } from 'zod';
import { parseJDToFils, toWesternDigits } from '@/lib/format';
import {
  availabilitySchema,
  badgeSchema,
  iconKeySchema,
  imageRefSchema,
  plainText,
  requiredText,
  visibilitySchema,
} from './common';
import { mapsUrlSchema, socialLinksSchema, type ItemInput } from './menu';

/**
 * Dashboard form shapes. Inputs stay strings while editing (prices in JD, calories);
 * `toItemInput` converts them, and the server re-validates with `itemInputSchema`.
 */
export const itemFormSchema = z.object({
  sectionId: z.string().min(1, { error: 'اختر القسم' }),
  nameAr: requiredText(80),
  nameEn: requiredText(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60)
    .refine((s) => s === '' || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s), {
      error: 'استخدم أحرفًا إنجليزية صغيرة وأرقامًا وشرطات فقط',
    }),
  taglineAr: plainText(120),
  taglineEn: plainText(120),
  descriptionAr: plainText(1000),
  descriptionEn: plainText(1000),
  ingredients: z.array(requiredText(40)).max(30, { error: '30 مكونًا كحد أقصى' }),
  prices: z
    .array(
      z.object({
        labelAr: plainText(30),
        labelEn: plainText(30),
        amount: z.string().refine((s) => parseJDToFils(s) !== null, { error: 'اكتب السعر بالدينار، مثل 2.75' }),
      }),
    )
    .min(1, { error: 'أضف سعرًا واحدًا على الأقل' })
    .max(6),
  calories: z
    .string()
    .trim()
    .refine((s) => s === '' || /^\d{1,4}$/.test(toWesternDigits(s)), { error: 'رقم صحيح فقط' }),
  badges: z.array(badgeSchema).max(3),
  icon: iconKeySchema,
  image: imageRefSchema.nullable(),
  featured: z.boolean(),
  visibility: visibilitySchema,
  availability: availabilitySchema,
  unavailableNote: plainText(80),
});
export type ItemFormValues = z.input<typeof itemFormSchema>;

const opt = (s: string) => (s.trim() ? s.trim() : undefined);

/** Form values -> server input (the server validates again). */
export function toItemInput(v: z.output<typeof itemFormSchema>): ItemInput {
  const calories = v.calories ? Number(toWesternDigits(v.calories)) : undefined;
  return {
    sectionId: v.sectionId,
    nameAr: v.nameAr,
    nameEn: v.nameEn,
    slug: v.slug || slugify(v.nameEn),
    taglineAr: opt(v.taglineAr),
    taglineEn: opt(v.taglineEn),
    descriptionAr: opt(v.descriptionAr),
    descriptionEn: opt(v.descriptionEn),
    ingredients: v.ingredients.map((i) => i.trim()).filter(Boolean),
    prices: v.prices.map((p) => ({
      labelAr: opt(p.labelAr),
      labelEn: opt(p.labelEn),
      amountFils: parseJDToFils(p.amount) ?? 0,
    })),
    calories: calories && calories > 0 ? calories : undefined,
    badges: v.badges,
    icon: v.icon,
    image: v.image ?? undefined,
    featured: v.featured,
    visibility: v.visibility,
    availability: v.availability,
    unavailableNote: v.availability === 'unavailable' ? opt(v.unavailableNote) : undefined,
  };
}

/** "Double Smash!" -> "double-smash". Arabic-only names give '' (the server then picks a unique id). */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

export const moderationSchema = z.object({
  reviewId: z.string().min(1).max(128),
  status: z.enum(['approved', 'rejected']),
});
export type ModerationInput = z.infer<typeof moderationSchema>;

export const adminSettingsSchema = z.object({
  social: socialLinksSchema,
  mapsUrl: mapsUrlSchema.optional(),
  autoApproveComments: z.boolean(),
});
export type AdminSettingsInput = z.input<typeof adminSettingsSchema>;

export const itemIdSchema = z.string().min(1).max(128).regex(/^[\w-]+$/);

export const teamRoleSchema = z.enum(['owner', 'staff']);

/** Owner adds a dashboard member. A password is needed only when the account doesn't exist yet. */
export const teamMemberSchema = z.object({
  // Trim first: pasted addresses often carry spaces, and the format check runs on the raw value.
  email: z.string().trim().toLowerCase().max(254).pipe(z.email({ error: 'أدخل بريدًا إلكترونيًا صحيحًا' })),
  role: teamRoleSchema,
  password: z
    .string()
    .max(128)
    .refine((p) => p === '' || p.length >= 8, { error: 'كلمة المرور 8 أحرف على الأقل' })
    .optional()
    .transform((p) => (p ? p : undefined)),
});
export type TeamMemberInput = z.input<typeof teamMemberSchema>;

export const teamRoleChangeSchema = z.object({
  uid: z.string().min(1).max(128),
  role: z.enum(['owner', 'staff', 'none']),
});
export type TeamRoleChange = z.infer<typeof teamRoleChangeSchema>;
