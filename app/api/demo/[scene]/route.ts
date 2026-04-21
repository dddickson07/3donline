import type { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The upstream CDN for these splats (HuggingFace -> cas-bridge) restricts CORS
// to `huggingface.co`, so the browser can't fetch them directly from the
// viewer. This route proxies them so they appear same-origin.
const DEMO_UPSTREAM: Record<string, string> = {
  plush: 'https://huggingface.co/cakewalk/splat-data/resolve/main/plush.splat',
  train: 'https://huggingface.co/cakewalk/splat-data/resolve/main/train.splat',
  garden: 'https://huggingface.co/cakewalk/splat-data/resolve/main/garden.splat',
};

export async function GET(
  request: NextRequest,
  ctx: { params: Promise<{ scene: string }> },
) {
  const { scene } = await ctx.params;
  // Callers use `/api/demo/plush.splat` so the splat loader detects the format
  // from the URL. Strip the extension before looking up the upstream.
  const key = scene.replace(/\.(splat|ply|ksplat)$/i, '');
  const upstream = DEMO_UPSTREAM[key];
  if (!upstream) {
    return new Response(`Unknown demo scene: ${scene}`, { status: 404 });
  }

  const forwardHeaders: HeadersInit = {};
  const range = request.headers.get('range');
  if (range) forwardHeaders['range'] = range;

  const upstreamRes = await fetch(upstream, {
    headers: forwardHeaders,
    redirect: 'follow',
    cache: 'no-store',
  });

  if (!upstreamRes.ok && upstreamRes.status !== 206) {
    return new Response(`Upstream error: ${upstreamRes.status}`, {
      status: upstreamRes.status,
    });
  }

  const headers = new Headers();
  headers.set('content-type', 'application/octet-stream');
  const len = upstreamRes.headers.get('content-length');
  if (len) headers.set('content-length', len);
  const contentRange = upstreamRes.headers.get('content-range');
  if (contentRange) headers.set('content-range', contentRange);
  const acceptRanges = upstreamRes.headers.get('accept-ranges');
  if (acceptRanges) headers.set('accept-ranges', acceptRanges);
  headers.set('cache-control', 'public, max-age=3600');

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers,
  });
}
