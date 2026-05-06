// app/api/designs/[id]/route.ts
//
//   GET    /api/designs/[id]   — fetch a design + its current scene + scan info
//   DELETE /api/designs/[id]   — delete a design (cascades to versions)

import { and, eq } from 'drizzle-orm';
import { auth } from '@/auth';
import { db } from '@/db';
import { designs, designVersions, scans } from '@/db/schema';
import { EMPTY_SCENE, type SceneState } from '@/lib/library';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function unauthorized() {
  return Response.json({ error: 'Not signed in.' }, { status: 401 });
}

// Auth.js v5 + Next.js 16 give async params.
type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();

  const { id } = await params;

  // Fetch design + scan in one query (caller's design only).
  const [row] = await db
    .select({ design: designs, scan: scans })
    .from(designs)
    .innerJoin(scans, eq(scans.id, designs.scanId))
    .where(and(eq(designs.id, id), eq(designs.ownerId, session.user.id)))
    .limit(1);

  if (!row) {
    return Response.json(
      { error: 'Design not found or not yours.' },
      { status: 404 }
    );
  }

  // Pull the current version's scene if there is one.
  let scene: SceneState = EMPTY_SCENE;
  if (row.design.currentVersionId) {
    const [version] = await db
      .select()
      .from(designVersions)
      .where(eq(designVersions.id, row.design.currentVersionId))
      .limit(1);
    if (version?.sceneJson) {
      scene = version.sceneJson as SceneState;
    }
  }

  return Response.json({
    design: row.design,
    scan: {
      id: row.scan.id,
      name: row.scan.name,
      blobUrl: row.scan.blobUrl,
      contentType: row.scan.contentType,
    },
    scene,
  });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();

  const { id } = await params;

  const result = await db
    .delete(designs)
    .where(and(eq(designs.id, id), eq(designs.ownerId, session.user.id)))
    .returning({ id: designs.id });

  if (result.length === 0) {
    return Response.json(
      { error: 'Design not found or not yours.' },
      { status: 404 }
    );
  }

  return Response.json({ success: true });
}
