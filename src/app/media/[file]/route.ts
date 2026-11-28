import { readMedia } from '@/server/media';

/**
 * Dashboard uploads stored in Firestore (no Cloud Storage on the free plan).
 * Names are content hashes, so responses are immutable and cached by the CDN for a year.
 */
export async function GET(_request: Request, ctx: RouteContext<'/media/[file]'>) {
  const { file } = await ctx.params;
  const match = /^([a-f0-9]{16})\.webp$/.exec(file);
  const data = match ? await readMedia(match[1]!) : null;
  if (!data) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': 'image/webp',
      'Content-Length': String(data.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
