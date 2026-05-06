// app/api/upload/route.ts
//
// Vercel Blob "client upload" handler. The browser uploads files DIRECTLY to
// Blob storage (so there's no Next.js body-size limit) and only asks this
// route for an upload token + sanity-checked constraints.
//
// Flow:
//   1. Browser calls upload() from `@vercel/blob/client` with a pathname
//      shaped `users/{userId}/scans/{filename}`.
//   2. That hits this route with a `blob.generate-client-token` payload.
//      We confirm the user is signed in and the pathname matches them.
//   3. Browser uploads the file to Vercel Blob with the token.
//   4. Vercel Blob calls back here with `blob.upload-completed`. We use that
//      to insert a row into the `scans` table (best-effort — see /api/scenes
//      POST for the guaranteed write path).
//
// Per-user storage layout:
//   users/<userId>/scans/<original-filename>

import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { auth } from '@/auth';
import { db } from '@/db';
import { scans } from '@/db/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 500 * 1024 * 1024; // 500 MB — RoomPlan exports stay well under this
const ALLOWED_CONTENT_TYPES = [
  'model/vnd.usdz+zip',
  'model/gltf-binary',
  'application/octet-stream',
];

function userPrefix(userId: string) {
  return `users/${userId}/scans/`;
}

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request,

      // Issuing a token — runs once, before the browser uploads.
      onBeforeGenerateToken: async (pathname) => {
        const session = await auth();
        if (!session?.user?.id) {
          throw new Error('Unauthorized — sign in before uploading.');
        }

        const expected = userPrefix(session.user.id);
        if (!pathname.startsWith(expected)) {
          throw new Error(
            `Forbidden — pathname must start with "${expected}". Received: "${pathname}".`
          );
        }

        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: MAX_BYTES,
          // Carries through to onUploadCompleted so we know whose scan this is
          // even though that callback runs without an HTTP session.
          tokenPayload: JSON.stringify({
            userId: session.user.id,
            uploadedAt: new Date().toISOString(),
          }),
        };
      },

      // Vercel Blob webhook fires this after the upload finishes. Best-effort
      // — `onUploadCompleted` won't run on localhost without a tunnel, so the
      // browser also POSTs to /api/scenes as a guaranteed write path.
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        try {
          const meta = JSON.parse(tokenPayload ?? '{}') as { userId?: string };
          if (!meta.userId) return;

          const filename = decodeURIComponent(
            blob.pathname.split('/').pop() ?? blob.pathname
          );

          // ON CONFLICT skips if the client-side POST got there first.
          await db
            .insert(scans)
            .values({
              ownerId: meta.userId,
              name: filename,
              blobUrl: blob.url,
              blobPathname: blob.pathname,
              contentType: blob.contentType ?? null,
            })
            .onConflictDoNothing();
        } catch (err) {
          // We don't want the upload itself to fail because the webhook had
          // a hiccup — the /api/scenes POST will catch it.
          console.error('onUploadCompleted DB write failed:', err);
        }
      },
    });

    return Response.json(jsonResponse);
  } catch (error) {
    console.error('Upload error:', error);
    return Response.json(
      { error: (error as Error).message },
      { status: 400 }
    );
  }
}
