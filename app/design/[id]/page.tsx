// app/design/[id]/page.tsx
//
// Server component for the editor route. Auth-checks, fetches the design
// (with its current scene + scan blob URL) directly from the DB, then hands
// off to the client editor.

import { redirect, notFound } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import dynamic from 'next/dynamic';
import { auth } from '@/auth';
import { db } from '@/db';
import { designs, designVersions, scans } from '@/db/schema';
import { EMPTY_SCENE, type SceneState } from '@/lib/library';

// Editor is heavy + Three.js → client-only.
const DesignEditor = dynamic(() => import('@/components/DesignEditor'), {
  ssr: false,
});

type PageProps = { params: Promise<{ id: string }> };

export default async function DesignPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect(`/signin?callbackUrl=/design`);
  }

  const { id } = await params;

  const [row] = await db
    .select({ design: designs, scan: scans })
    .from(designs)
    .innerJoin(scans, eq(scans.id, designs.scanId))
    .where(and(eq(designs.id, id), eq(designs.ownerId, session.user.id)))
    .limit(1);

  if (!row) notFound();

  let initialScene: SceneState = EMPTY_SCENE;
  if (row.design.currentVersionId) {
    const [version] = await db
      .select()
      .from(designVersions)
      .where(eq(designVersions.id, row.design.currentVersionId))
      .limit(1);
    if (version?.sceneJson) {
      initialScene = version.sceneJson as SceneState;
    }
  }

  return (
    <DesignEditor
      designId={row.design.id}
      designName={row.design.name}
      scanUrl={row.scan.blobUrl}
      scanContentType={row.scan.contentType}
      initialScene={initialScene}
    />
  );
}
