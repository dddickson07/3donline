// app/api/designs/route.ts
//
//   POST   /api/designs              — create a new design for a scan
//   GET    /api/designs?scanId=...   — list the user's designs for a given scan
//
// All endpoints require an Auth.js session.

import { and, desc, eq } from 'drizzle-orm';
import { auth } from '@/auth';
import { db } from '@/db';
import { designs, scans, designVersions } from '@/db/schema';
import { EMPTY_SCENE } from '@/lib/library';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function unauthorized() {
  return Response.json({ error: 'Not signed in.' }, { status: 401 });
}

// ─── POST — create a new design ──────────────────────────────────────────────

type CreateBody = { scanId: string; name?: string };

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();

  const body = (await request.json()) as CreateBody;
  if (!body.scanId) {
    return Response.json({ error: 'Missing scanId.' }, { status: 400 });
  }

  // Confirm the scan exists and belongs to the caller.
  const [scan] = await db
    .select()
    .from(scans)
    .where(and(eq(scans.id, body.scanId), eq(scans.ownerId, session.user.id)))
    .limit(1);

  if (!scan) {
    return Response.json(
      { error: 'Scan not found or not yours.' },
      { status: 404 }
    );
  }

  // Insert the design.
  const [design] = await db
    .insert(designs)
    .values({
      scanId: scan.id,
      ownerId: session.user.id,
      name: body.name ?? `${scan.name} — Design`,
    })
    .returning();

  // Seed an empty initial version so the editor always has something to load.
  const [version] = await db
    .insert(designVersions)
    .values({
      designId: design.id,
      sceneJson: EMPTY_SCENE,
      label: 'Initial',
    })
    .returning();

  await db
    .update(designs)
    .set({ currentVersionId: version.id, updatedAt: new Date() })
    .where(eq(designs.id, design.id));

  return Response.json({
    design: { ...design, currentVersionId: version.id },
  });
}

// ─── GET — list designs for a scan ───────────────────────────────────────────

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();

  const url = new URL(request.url);
  const scanId = url.searchParams.get('scanId');
  if (!scanId) {
    return Response.json({ error: 'Missing scanId.' }, { status: 400 });
  }

  const rows = await db
    .select()
    .from(designs)
    .where(
      and(eq(designs.scanId, scanId), eq(designs.ownerId, session.user.id))
    )
    .orderBy(desc(designs.updatedAt));

  return Response.json({ designs: rows });
}
