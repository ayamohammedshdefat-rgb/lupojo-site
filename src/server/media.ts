import 'server-only';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from './firebase-admin';
import { ImageError, processImage, uploadPublicImage } from './images';
import type { ImageRef } from '@/types/menu';

/** Firestore documents max out at 1 MiB; keep image bytes well under it. */
const MAX_DOC_BYTES = 900_000;

/**
 * Where dashboard uploads live. `firestore` (default) keeps the processed WebP in `media/{hash}`
 * and serves it from /media/<hash>.webp, so uploads work on the free plan without Cloud Storage.
 * Set MEDIA_BACKEND=storage once the project's Storage bucket exists.
 */
export function mediaBackend(): 'firestore' | 'storage' {
  return process.env.MEDIA_BACKEND === 'storage' ? 'storage' : 'firestore';
}

/** Validates, re-encodes (WebP, EXIF stripped) and stores a menu photo. */
export async function storeMenuImage(input: Buffer, alt: string): Promise<ImageRef> {
  let img = await processImage(input, { width: 1200 });
  if (mediaBackend() === 'storage') return uploadPublicImage(img, 'items', 'item', alt);

  if (img.data.length > MAX_DOC_BYTES) img = await processImage(input, { width: 900 });
  if (img.data.length > MAX_DOC_BYTES) throw new ImageError('size');
  await adminDb().doc(`media/${img.hash}`).set({
    data: img.data,
    contentType: 'image/webp',
    width: img.width,
    height: img.height,
    bytes: img.data.length,
    createdAt: FieldValue.serverTimestamp(),
  });
  return {
    url: `/media/${img.hash}.webp`,
    path: `media/${img.hash}`,
    width: img.width,
    height: img.height,
    blurDataURL: img.blurDataURL,
    alt,
  };
}

/** Raw bytes of a Firestore-backed upload, or null. */
export async function readMedia(hash: string): Promise<Buffer | null> {
  if (!/^[a-f0-9]{16}$/.test(hash)) return null;
  const snap = await adminDb().doc(`media/${hash}`).get();
  const data: unknown = snap.get('data');
  if (!snap.exists || !(data instanceof Uint8Array)) return null;
  return Buffer.from(data);
}
