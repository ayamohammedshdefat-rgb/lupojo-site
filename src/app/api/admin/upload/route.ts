import { writeAudit } from '@/server/audit';
import { isSameOrigin } from '@/server/http';
import { ImageError, MAX_UPLOAD_BYTES } from '@/server/images';
import { storeMenuImage } from '@/server/media';
import { getStaff } from '@/server/session';

/**
 * Item photo upload (multipart, field "file"). The browser downsizes first; the server sniffs the
 * real format, re-encodes to WebP and stores it. Returns the ImageRef the item form saves.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ code: 'forbidden' }, { status: 403 });
  const staff = await getStaff();
  if (!staff) return Response.json({ code: 'unauthorized' }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return Response.json({ code: 'bad_request' }, { status: 400 });
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return Response.json({ code: 'too_large' }, { status: 413 });
  const alt = String(form?.get('alt') ?? '').trim().slice(0, 120);

  try {
    const image = await storeMenuImage(Buffer.from(await file.arrayBuffer()), alt);
    await writeAudit(staff, 'media.upload', { type: 'media', id: image.path });
    return Response.json({ ok: true, image });
  } catch (err) {
    if (err instanceof ImageError) {
      return Response.json({ code: err.message === 'size' ? 'too_large' : 'not_an_image' }, { status: 415 });
    }
    console.error('upload failed', err instanceof Error ? err.message : 'unknown');
    return Response.json({ code: 'unexpected' }, { status: 500 });
  }
}
