// app/api/designs/[id]/versions/route.ts
//
//   POST   /api/designs/[id]/versions    — save a new version (snapshot)
//   GET    /api/designs/[id]/versions    — list version history
//
// Saving a version updates `designs.currentVersionId` so subsequent loads of
// the design get the most recent state by default.

import { and, desc, eq } from 'drizzle-orm';
import { auth } from '@/auth';
import { db } from '@/db';
import { designs, designVersions } from '@/db/schema';
import type { SceneState } from '@/lib/library';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function unauthorized() {
  return Response.json({ error: 'Not signed in.' }, { status: 401 });
}

type RouteContext = { params: Promise<{ id: string }> };

// ─── POST — save a snapshot ──────────────────────────────────────────────────

type SaveBody = { sceneJson: SceneState; label?: string };

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();

  const { id: designId } = await params;
  const body = (await request.json()) as SaveBody;

  if (!body.sceneJson || !Array.isArray(body.sceneJson.placedObjects)) {
    return Response.json(
      { error: 'Missing or invalid sceneJson.' },
      { status: 400 }
    );
  }

  // Confirm the design belongs to the caller.
  const [design] = await db
    .select()
    .from(designs)
    .where(and(eq(designs.id, designId), eq(designs.ownerId, session.user.id)))
    .limit(1);

  if (!design) {
    return Response.json(
      { error: 'Design not found or not yours.' },
      { status: 404 }
    );
  }

  // Insert the new version.
  const [version] = await db
    .insert(designVersions)
    .values({
      designId,
      sceneJson: body.sceneJson,
      label: body.label ?? null,
    })
    .returning();

  // Bump the design's current pointer + updatedAt.
  await db
    .update(designs)
    .set({ currentVersionId: version.id, updatedAt: new Date() })
    .where(eq(designs.id, designId));

  return Response.json({ version });
}

// ─── GET — version history ───────────────────────────────────────────────────

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();

  const { id: designId } = await params;

  // Confirm ownership before exposing version list.
  const [design] = await db
    .select()
    .from(designs)
    .where(and(eq(designs.id, designId), eq(designs.ownerId, session.user.id)))
    .limit(1);

  if (!design) {
    return Response.json(
      { error: 'Design not found or not yours.' },
      { status: 404 }
    );
  }

  const versions = await db
    .select({
      id: designVersions.id,
      label: designVersions.label,
      createdAt: designVersions.createdAt,
    })
    .from(designVersions)
    .where(eq(designVersions.designId, designId))
    .orderBy(desc(designVersions.createdAt));

  return Response.json({
    versions,
    currentVersionId: design.currentVersionId,
  });
}
