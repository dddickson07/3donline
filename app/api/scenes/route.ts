// app/api/scenes/route.ts
//
//   GET    /api/scenes        — list the signed-in user's scans
//   POST   /api/scenes        — record a freshly-uploaded scan in the DB
//                               (the client calls this right after upload()
//                               returns, in case the Vercel Blob webhook is
//                               delayed or unreachable in dev)
//   DELETE /api/scenes        — delete a scan owned by the signed-in user
//                               (body: { scanId } OR { url })
//
// All endpoints require an Auth.js session.

import { del } from '@vercel/blob';
import { and, desc, eq } from 'drizzle-orm';
import { auth } from '@/auth';
import { db } from '@/db';
import { scans } from '@/db/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function unauthorized() {
  return Response.json({ error: 'Not signed in.' }, { status: 401 });
}

// ─── GET — list scans for the current user ───────────────────────────────────

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();

  const rows = await db
    .select()
    .from(scans)
    .where(eq(scans.ownerId, session.user.id))
    .orderBy(desc(scans.createdAt));

  // Shape the response to match what SceneGallery expects.
  const result = rows.map((s) => ({
    id: s.id,
    url: s.blobUrl,
    name: s.name,
    size: s.sizeBytes ?? 0,
    uploadedAt: s.createdAt.toISOString(),
    contentType: s.contentType ?? '',
  }));

  return Response.json({ scenes: result });
}

// ─── POST — record a completed upload ────────────────────────────────────────
//
// The browser sends { url, pathname, name, size, contentType } after upload()
// resolves. We confirm the pathname is in the user's namespace, then insert.

type RecordBody = {
  url: string;
  pathname: string;
  name?: string;
  size?: number;
  contentType?: string;
};

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();

  const body = (await request.json()) as RecordBody;
  if (!body.url || !body.pathname) {
    return Response.json(
      { error: 'Missing url or pathname.' },
      { status: 400 }
    );
  }

  const expectedPrefix = `users/${session.user.id}/scans/`;
  if (!body.pathname.startsWith(expectedPrefix)) {
    return Response.json(
      { error: 'Forbidden — pathname is not in your namespace.' },
      { status: 403 }
    );
  }

  const filename =
    body.name ??
    decodeURIComponent(body.pathname.split('/').pop() ?? body.pathname);

  const [row] = await db
    .insert(scans)
    .values({
      ownerId: session.user.id,
      name: filename,
      blobUrl: body.url,
      blobPathname: body.pathname,
      sizeBytes: body.size ?? null,
      contentType: body.contentType ?? null,
    })
    .onConflictDoNothing()
    .returning();

  return Response.json({ scene: row ?? null });
}

// ─── DELETE — remove a scan ──────────────────────────────────────────────────

type DeleteBody = { scanId?: string; url?: string };

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();

  const { scanId, url } = (await request.json()) as DeleteBody;
  if (!scanId && !url) {
    return Response.json(
      { error: 'Provide scanId or url.' },
      { status: 400 }
    );
  }

  // Look up the row, scoped to the current user.
  const where = and(
    eq(scans.ownerId, session.user.id),
    scanId ? eq(scans.id, scanId) : eq(scans.blobUrl, url!)
  );

  const [target] = await db.select().from(scans).where(where).limit(1);

  if (!target) {
    return Response.json(
      { error: 'Scan not found or not yours.' },
      { status: 404 }
    );
  }

  // Delete the blob first; if that fails, the row stays so we can retry.
  try {
    await del(target.blobUrl);
  } catch (err) {
    console.error('Blob delete failed (DB row left in place):', err);
    return Response.json(
      { error: 'Failed to delete blob.' },
      { status: 500 }
    );
  }

  await db.delete(scans).where(eq(scans.id, target.id));

  return Response.json({ success: true });
}
