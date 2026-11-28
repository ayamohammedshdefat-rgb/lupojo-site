import { describe, expect, it } from 'vitest';
import { adminSettingsSchema, itemFormSchema, moderationSchema, slugify, toItemInput } from '@/schemas/admin';
import { imageUrlSchema } from '@/schemas/common';
import { itemInputSchema, socialLinksSchema } from '@/schemas/menu';

const baseForm = {
  sectionId: 'burgers',
  nameAr: 'دبل سماش',
  nameEn: 'Double Smash',
  slug: '',
  taglineAr: '',
  taglineEn: '',
  descriptionAr: '',
  descriptionEn: '',
  ingredients: ['جبنة شيدر', 'صوص لوبو'],
  prices: [{ labelAr: '', labelEn: '', amount: '٣٫٥' }],
  calories: '',
  badges: [],
  icon: 'hamburger',
  image: null,
  featured: false,
  visibility: 'visible',
  availability: 'available',
  unavailableNote: 'ignored when available',
} as const;

describe('item form -> item input', () => {
  it('converts JD strings (Arabic digits too) to fils and derives the slug', () => {
    const parsed = itemFormSchema.parse(baseForm);
    const input = toItemInput(parsed);
    expect(input.prices).toEqual([{ labelAr: undefined, labelEn: undefined, amountFils: 3500 }]);
    expect(input.slug).toBe('double-smash');
    expect(input.ingredients).toEqual(['جبنة شيدر', 'صوص لوبو']);
    expect(input.unavailableNote).toBeUndefined();
    expect(input.calories).toBeUndefined();
    expect(itemInputSchema.safeParse(input).success).toBe(true);
  });

  it('rejects bad prices, emoji in ingredients and too many badges', () => {
    const bad = itemFormSchema.safeParse({
      ...baseForm,
      prices: [{ labelAr: '', labelEn: '', amount: 'abc' }],
      ingredients: ['جبنة \u{1F9C0}'],
      badges: ['new', 'spicy', 'bestseller', 'new'],
    });
    expect(bad.success).toBe(false);
    const paths = bad.error!.issues.map((i) => i.path.join('.'));
    expect(paths).toContain('prices.0.amount');
    expect(paths).toContain('ingredients.0');
    expect(paths).toContain('badges');
  });

  it('requires at least one price', () => {
    expect(itemFormSchema.safeParse({ ...baseForm, prices: [] }).success).toBe(false);
  });
});

describe('slugify', () => {
  it('builds URL-safe slugs', () => {
    expect(slugify('Double Smash!')).toBe('double-smash');
    expect(slugify('  Café  Fries ')).toBe('cafe-fries');
    expect(slugify('برجر')).toBe('');
  });
});

describe('social links', () => {
  it('accepts the restaurant profiles and drops share tracking on Instagram', () => {
    const r = socialLinksSchema.parse({
      facebook: 'https://www.facebook.com/share/1M8XCBAhGC/',
      instagram: 'https://www.instagram.com/lupo.foodtruck?hvrq=MTZneTJ5NHV5YmJwNg==',
    });
    expect(r.facebook).toBe('https://www.facebook.com/share/1M8XCBAhGC/');
    expect(r.instagram).toBe('https://www.instagram.com/lupo.foodtruck');
  });

  it('clears empty values and rejects other hosts or plain http', () => {
    expect(socialLinksSchema.parse({ facebook: '', instagram: '  ' })).toEqual({ facebook: undefined, instagram: undefined });
    expect(socialLinksSchema.safeParse({ facebook: 'https://evil.example/facebook.com' }).success).toBe(false);
    expect(socialLinksSchema.safeParse({ instagram: 'http://instagram.com/lupo' }).success).toBe(false);
    expect(socialLinksSchema.safeParse({ facebook: 'javascript:alert(1)' }).success).toBe(false);
  });

  it('is part of the admin settings input', () => {
    expect(adminSettingsSchema.safeParse({ social: {}, autoApproveComments: true }).success).toBe(true);
  });
});

describe('image urls and moderation', () => {
  it('only allows images the app serves itself', () => {
    expect(imageUrlSchema.safeParse('/menu/single-smash-abc.webp').success).toBe(true);
    expect(imageUrlSchema.safeParse('/media/0123456789abcdef.webp').success).toBe(true);
    expect(imageUrlSchema.safeParse('https://firebasestorage.googleapis.com/v0/b/x/o/y').success).toBe(true);
    expect(imageUrlSchema.safeParse('https://example.com/a.webp').success).toBe(false);
    expect(imageUrlSchema.safeParse('/../secret').success).toBe(false);
  });

  it('accepts only approve/reject', () => {
    expect(moderationSchema.safeParse({ reviewId: 'r1', status: 'approved' }).success).toBe(true);
    expect(moderationSchema.safeParse({ reviewId: 'r1', status: 'pending' }).success).toBe(false);
  });
});

describe('team members', () => {
  it('normalizes the email and treats an empty password as "existing account"', async () => {
    const { teamMemberSchema, teamRoleChangeSchema } = await import('@/schemas/admin');
    expect(teamMemberSchema.parse({ email: ' Staff@Lupo.Test ', role: 'staff', password: '' })).toEqual({
      email: 'staff@lupo.test',
      role: 'staff',
      password: undefined,
    });
    expect(teamMemberSchema.safeParse({ email: 'a@b.co', role: 'staff', password: 'short' }).success).toBe(false);
    expect(teamMemberSchema.safeParse({ email: 'not-an-email', role: 'owner' }).success).toBe(false);
    expect(teamMemberSchema.safeParse({ email: 'a@b.co', role: 'admin' }).success).toBe(false);
    expect(teamRoleChangeSchema.safeParse({ uid: 'u1', role: 'none' }).success).toBe(true);
  });
});

describe('restaurant location (Google Maps)', () => {
  it('turns a long place link into a clean pin link', async () => {
    const { mapsUrlSchema } = await import('@/schemas/menu');
    const long =
      'https://www.google.com/maps/place/32%C2%B020\'09.4%22N+36%C2%B011\'57.7%22E/@32.3359489,36.20156,17z/data=!3m1!4b1!4m4!3m3!8m2!3d32.3359489!4d36.1993713?hl=ar&entry=ttu&g_ep=EgoyMDI2MTEyMy4wIKXMDSoASAFQAw%3D%3D';
    // The pin (!3d/!4d) wins over the viewport centre (@lat,lng).
    expect(mapsUrlSchema.parse(long)).toBe('https://www.google.com/maps/search/?api=1&query=32.3359489,36.1993713');
  });

  it('is idempotent: saving the clean link again keeps it unchanged', async () => {
    const { mapsUrlSchema } = await import('@/schemas/menu');
    const clean = 'https://www.google.com/maps/search/?api=1&query=32.3359489,36.1993713';
    expect(mapsUrlSchema.parse(clean)).toBe(clean);
    expect(mapsUrlSchema.parse(clean.replace(',', '%2C'))).toBe(clean);
  });

  it('keeps short share links, drops tracking, rejects other sites', async () => {
    const { mapsUrlSchema } = await import('@/schemas/menu');
    expect(mapsUrlSchema.parse('https://maps.app.goo.gl/AbC123?g_st=ic')).toBe('https://maps.app.goo.gl/AbC123');
    expect(mapsUrlSchema.parse('')).toBeUndefined();
    expect(mapsUrlSchema.safeParse('https://evil.example/maps/place/x').success).toBe(false);
    expect(mapsUrlSchema.safeParse('https://www.google.com/search?q=lupo').success).toBe(false);
    expect(mapsUrlSchema.safeParse('http://maps.google.com/?q=1,2').success).toBe(false);
  });
});
