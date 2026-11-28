import { z } from 'zod';
import {
  availabilitySchema,
  badgeSchema,
  iconKeySchema,
  imageRefSchema,
  optionalText,
  priceVariantSchema,
  requiredText,
  slugSchema,
  visibilitySchema,
  plainText,
} from './common';

/** Owner input for a section (shared by the admin form and the server action). */
export const sectionInputSchema = z.object({
  nameAr: requiredText(60),
  nameEn: requiredText(60),
  slug: slugSchema,
  icon: iconKeySchema,
  visibility: visibilitySchema,
});
export type SectionInput = z.infer<typeof sectionInputSchema>;

/** Owner input for an item. */
export const itemInputSchema = z.object({
  sectionId: z.string().min(1, { error: 'اختر القسم' }),
  nameAr: requiredText(80),
  nameEn: requiredText(80),
  slug: slugSchema,
  taglineAr: optionalText(120),
  taglineEn: optionalText(120),
  descriptionAr: optionalText(1000),
  descriptionEn: optionalText(1000),
  ingredients: z.array(requiredText(40)).max(30).default([]),
  prices: z.array(priceVariantSchema).min(1, { error: 'أضف سعرًا واحدًا على الأقل' }).max(6),
  calories: z.number().int().min(0).max(5000).optional(),
  badges: z.array(badgeSchema).max(3).default([]),
  icon: iconKeySchema,
  image: imageRefSchema.optional(),
  cutout: imageRefSchema.optional(),
  featured: z.boolean().default(false),
  visibility: visibilitySchema,
  availability: availabilitySchema,
  unavailableNote: optionalText(80),
});
export type ItemInput = z.infer<typeof itemInputSchema>;

const bilingual = z.object({
  titleAr: plainText(120),
  titleEn: plainText(120),
  bodyAr: plainText(400),
  bodyEn: plainText(400),
});

/** An optional https profile URL on one of the given hosts ('' clears it). */
const profileUrl = (hosts: RegExp, error: string, opts: { dropQuery?: boolean } = {}) =>
  z
    .string()
    .trim()
    .max(300)
    .transform((v, ctx) => {
      if (!v) return undefined;
      let url: URL;
      try {
        url = new URL(v);
      } catch {
        ctx.addIssue({ code: 'custom', message: error });
        return z.NEVER;
      }
      if (url.protocol !== 'https:' || !hosts.test(url.hostname)) {
        ctx.addIssue({ code: 'custom', message: error });
        return z.NEVER;
      }
      // Share links carry tracking parameters (?igsh=, ?hvrq=); the profile URL works without them.
      if (opts.dropQuery) url.search = '';
      url.hash = '';
      return url.toString();
    });

export const socialLinksSchema = z.object({
  facebook: profileUrl(
    /^(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.com|fb\.me)$/i,
    'رابط فيسبوك غير صحيح. انسخه من صفحتكم على فيسبوك.',
  ).optional(),
  instagram: profileUrl(
    /^(?:www\.)?(?:instagram\.com|instagr\.am)$/i,
    'رابط إنستغرام غير صحيح. انسخه من حسابكم على إنستغرام.',
    { dropQuery: true },
  ).optional(),
});
export type SocialLinksInput = z.input<typeof socialLinksSchema>;

const MAPS_TRACKING = ['g_ep', 'g_st', 'entry', 'shorturl', 'utm_source', 'utm_medium', 'utm_campaign'];

/**
 * A Google Maps link to the restaurant. A link that carries the pin's coordinates becomes a clean
 * "search" link (opens the Maps app on phones and drops a pin); short share links are kept as-is.
 */
export function normalizeMapsUrl(url: URL): string {
  const raw = decodeURIComponent(url.pathname + url.search);
  // Pin (!3d/!4d) first, then an explicit query (?query= / ?q=, so saving a clean link is idempotent),
  // then the viewport centre (@lat,lng).
  const pin =
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/.exec(raw) ??
    /[?&](?:query|q)=(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)(?:&|$)/.exec(raw) ??
    /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/.exec(raw);
  if (pin) {
    const lat = Number(pin[1]);
    const lng = Number(pin[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    }
  }
  for (const p of MAPS_TRACKING) url.searchParams.delete(p);
  url.hash = '';
  return url.toString();
}

const isMapsUrl = (url: URL) => {
  const host = url.hostname.toLowerCase();
  if (host === 'maps.app.goo.gl') return true;
  if (host === 'goo.gl') return url.pathname.startsWith('/maps');
  if (/^maps\.google\.[a-z.]{2,7}$/.test(host)) return true;
  return /^(?:www\.)?google\.[a-z.]{2,7}$/.test(host) && url.pathname.startsWith('/maps');
};

export const mapsUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .transform((v, ctx) => {
    if (!v) return undefined;
    let url: URL;
    try {
      url = new URL(v);
    } catch {
      ctx.addIssue({ code: 'custom', message: 'رابط الموقع غير صحيح. انسخه من خرائط Google (زر المشاركة).' });
      return z.NEVER;
    }
    if (url.protocol !== 'https:' || !isMapsUrl(url)) {
      ctx.addIssue({ code: 'custom', message: 'رابط الموقع غير صحيح. انسخه من خرائط Google (زر المشاركة).' });
      return z.NEVER;
    }
    return normalizeMapsUrl(url);
  });

/** Owner input for settings/site. */
export const settingsInputSchema = z.object({
  brandName: requiredText(40),
  metaTitle: requiredText(70),
  metaDescription: requiredText(200),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  taglineEn: plainText(120),
  subtaglineAr: plainText(160),
  subtaglineEn: plainText(160),
  mission: bilingual,
  thanks: bilingual,
  logo: imageRefSchema.nullable().optional(),
  contact: z
    .object({
      phone: optionalText(30),
      whatsapp: optionalText(30),
      instagram: optionalText(60),
      address: optionalText(160),
      hours: optionalText(120),
    })
    .prefault({}),
  social: socialLinksSchema.prefault({}),
  location: z.object({ mapsUrl: mapsUrlSchema.optional() }).prefault({}),
  introEnabled: z.boolean(),
  reviews: z.object({ autoApproveComments: z.boolean() }),
});
export type SettingsInput = z.infer<typeof settingsInputSchema>;
