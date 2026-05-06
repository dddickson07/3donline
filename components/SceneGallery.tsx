'use client';

// SceneGallery.tsx
// Lists the signed-in user's room scans, uploads new ones to Vercel Blob,
// and lets them open or delete each one.
//
// Phase 1 changes:
//   - Requires sign-in. Shows a sign-in prompt when there's no session.
//   - Uploads go to `users/{userId}/scans/{filename}`.
//   - After upload completes, POSTs to /api/scenes so the DB record is
//     guaranteed (without depending on the Blob webhook to fire).

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { upload } from '@vercel/blob/client';
import { useSession, signIn } from 'next-auth/react';

type Scene = {
  id?: string;
  url: string;
  name: string;
  size: number;
  uploadedAt: string;
  contentType: string;
};

type Props = {
  onSelect: (url: string, name: string) => void;
};

export default function SceneGallery({ onSelect }: Props) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const userId = session?.user?.id;

  const [scenes, setScenes] = useState<Scene[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load the list of scans for the current user.
  const fetchScenes = useCallback(async () => {
    if (!userId) {
      setScenes([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/scenes');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setScenes(data.scenes ?? []);
    } catch (err) {
      setError('Could not load your scans.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    // Standard data-fetching effect — fetchScenes intentionally setState's
    // (loading/scenes/error). The set-state-in-effect rule is too strict for
    // this pattern; revisit if we adopt SWR/TanStack Query.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (status !== 'loading') fetchScenes();
  }, [fetchScenes, status]);

  // Upload a file directly to Vercel Blob, then record it in our DB.
  const handleUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !userId) return;

      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.usdz') && !lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
        alert('Please upload a .usdz, .glb, or .gltf file.');
        return;
      }

      setUploading(true);
      setUploadProgress('Preparing upload…');
      setError(null);

      try {
        const pathname = `users/${userId}/scans/${file.name}`;

        setUploadProgress('Uploading scan to cloud…');
        const blob = await upload(pathname, file, {
          access: 'public',
          handleUploadUrl: '/api/upload',
        });

        // Belt-and-braces — also POST so the DB row is written even if the
        // Blob webhook is delayed or unreachable (it is, in local dev).
        setUploadProgress('Saving to your library…');
        await fetch('/api/scenes', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            url: blob.url,
            pathname: blob.pathname,
            name: file.name,
            size: file.size,
            contentType: file.type || undefined,
          }),
        });

        setUploadProgress('Upload complete!');
        await fetchScenes();
      } catch (err) {
        console.error('Upload failed:', err);
        setError('Upload failed. ' + (err instanceof Error ? err.message : ''));
      } finally {
        setUploading(false);
        setUploadProgress('');
        e.target.value = '';
      }
    },
    [fetchScenes, userId]
  );

  // Open the editor for a scan: open the most recent design for it, or
  // create a new one if none exists.
  const handleDesign = useCallback(
    async (scene: Scene) => {
      if (!scene.id) {
        // Old gallery rows didn't have a DB id. Should be rare after Phase 1.
        alert('This scan has no DB record yet — try re-uploading.');
        return;
      }
      setOpening(scene.id);
      try {
        // 1. Look for an existing design.
        const listRes = await fetch(`/api/designs?scanId=${scene.id}`);
        if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`);
        const { designs } = (await listRes.json()) as {
          designs: { id: string }[];
        };

        let designId = designs[0]?.id;

        // 2. Create one if none.
        if (!designId) {
          const createRes = await fetch('/api/designs', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ scanId: scene.id }),
          });
          if (!createRes.ok) throw new Error(`HTTP ${createRes.status}`);
          const { design } = (await createRes.json()) as {
            design: { id: string };
          };
          designId = design.id;
        }

        router.push(`/design/${designId}`);
      } catch (err) {
        console.error('Open design failed:', err);
        alert('Could not open the design. Check the console.');
      } finally {
        setOpening(null);
      }
    },
    [router]
  );

  const handleDelete = useCallback(
    async (scene: Scene) => {
      if (!confirm(`Delete "${scene.name}"? This cannot be undone.`)) return;
      try {
        const res = await fetch('/api/scenes', {
          method: 'DELETE',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(scene.id ? { scanId: scene.id } : { url: scene.url }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setScenes((prev) => prev.filter((s) => s.url !== scene.url));
      } catch (err) {
        alert('Failed to delete scan.');
        console.error(err);
      }
    },
    []
  );

  // ─── Sign-in prompt ───────────────────────────────────────────────────────
  if (status === 'loading') {
    return (
      <div className="text-center py-8 text-zinc-600 text-sm">Loading…</div>
    );
  }

  if (!userId) {
    return (
      <div className="text-center py-10">
        <p className="text-sm text-zinc-400 mb-4">
          Sign in to upload room scans and save your designs.
        </p>
        <button
          type="button"
          onClick={() => signIn(undefined, { callbackUrl: '/' })}
          className="inline-flex items-center px-5 py-2.5 rounded-full bg-white text-black text-sm font-medium hover:bg-zinc-200 transition-colors"
        >
          Sign in
        </button>
      </div>
    );
  }

  // ─── Authed view ─────────────────────────────────────────────────────────
  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs uppercase tracking-widest text-zinc-500">My Room Scans</p>
        <label className={`cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
          uploading
            ? 'bg-white/5 text-zinc-500 cursor-not-allowed'
            : 'bg-white text-black hover:bg-zinc-200'
        }`}>
          {uploading ? (
            <>
              <span className="inline-block w-3 h-3 border-2 border-zinc-500 border-t-transparent rounded-full animate-spin" />
              {uploadProgress}
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Upload Scan
            </>
          )}
          <input
            type="file"
            accept=".usdz,.glb,.gltf"
            onChange={handleUpload}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-lg bg-red-950/60 text-red-300 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-8 text-zinc-600 text-sm">Loading your scans…</div>
      ) : scenes.length === 0 ? (
        <div className="text-center py-8 text-zinc-600 text-sm">
          <p>No scans yet.</p>
          <p className="mt-1">Upload a <code className="text-zinc-400">.usdz</code> file from your iPad scan above.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {scenes.map((scene) => (
            <div
              key={scene.url}
              className="group flex items-center justify-between px-4 py-3 rounded-xl border border-white/10 hover:border-white/25 hover:bg-white/5 transition-all"
            >
              <button
                type="button"
                onClick={() => onSelect(scene.url, scene.name)}
                className="flex-1 text-left min-w-0"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{scene.name}</div>
                    <div className="text-xs text-zinc-500">
                      {formatSize(scene.size)} · {formatDate(scene.uploadedAt)}
                    </div>
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-2 ml-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => handleDesign(scene)}
                  disabled={opening === scene.id}
                  className="text-xs px-3 py-1.5 rounded-md bg-white text-black hover:bg-zinc-200 transition-colors disabled:opacity-50"
                >
                  {opening === scene.id ? 'Opening…' : 'Design'}
                </button>
                <button
                  type="button"
                  onClick={() => onSelect(scene.url, scene.name)}
                  className="text-xs px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white transition-colors"
                >
                  View
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(scene)}
                  className="text-xs px-3 py-1.5 rounded-md bg-red-950/60 hover:bg-red-900/60 text-red-400 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatSize(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
