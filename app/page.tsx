'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSession, signIn, signOut } from 'next-auth/react';

// Viewers are client-only (use WebGL, Web Workers, window APIs)
const SplatViewer = dynamic(() => import('@/components/SplatViewer'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-black text-zinc-500 text-sm">
      Initializing renderer&hellip;
    </div>
  ),
});

const USDZViewer = dynamic(() => import('@/components/USDZViewer'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-black text-zinc-500 text-sm">
      Loading room scan&hellip;
    </div>
  ),
});

const SceneGallery = dynamic(() => import('@/components/SceneGallery'), {
  ssr: false,
});

const ACCEPTED_SPLAT = ['.splat', '.ply', '.ksplat'];

const DEMO_SCENES: { name: string; slug: string; note: string }[] = [
  { name: 'Plush', slug: 'plush', note: 'small & fast (~9 MB)' },
  { name: 'Train', slug: 'train', note: 'classic gsplat demo (~33 MB)' },
  { name: 'Garden', slug: 'garden', note: 'large outdoor scene' },
];

// Which tab is active on the landing screen
type Tab = 'splats' | 'myScans';

// What type of viewer to show
type ViewerType = 'splat' | 'usdz';

export default function Home() {
  const { data: session, status } = useSession();
  const [activeTab, setActiveTab] = useState<Tab>('splats');

  // Active viewer state
  const [viewerType, setViewerType] = useState<ViewerType | null>(null);
  const [sceneSource, setSceneSource] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [urlInput, setUrlInput] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  // Free any object URLs we create
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  // Load a Gaussian Splat file from disk
  const acceptSplatFile = useCallback((file: File) => {
    const lower = file.name.toLowerCase();
    if (!ACCEPTED_SPLAT.some((ext) => lower.endsWith(ext))) {
      alert(`Unsupported file type. Use one of: ${ACCEPTED_SPLAT.join(', ')}`);
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setSourceLabel(file.name);
    setSceneSource(url);
    setViewerType('splat');
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) acceptSplatFile(file);
    },
    [acceptSplatFile]
  );

  const onPickFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) acceptSplatFile(file);
    },
    [acceptSplatFile]
  );

  const loadSplatFromUrl = useCallback((rawUrl: string, label?: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setSourceLabel(
      label ?? (() => {
        try {
          const u = new URL(trimmed);
          return u.pathname.split('/').pop() || trimmed;
        } catch {
          return trimmed;
        }
      })()
    );
    setSceneSource(trimmed);
    setViewerType('splat');
  }, []);

  // Load a room scan (USDZ/GLB) from Vercel Blob
  const loadRoomScan = useCallback((url: string, name: string) => {
    setSourceLabel(name);
    setSceneSource(url);
    setViewerType('usdz');
  }, []);

  const onClear = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setSceneSource(null);
    setSourceLabel('');
    setViewerType(null);
  }, []);

  return (
    <div className="flex-1 w-full flex flex-col bg-black text-white">
      {/* Top bar */}
      <header className="flex items-center justify-between px-5 py-3 border-b border-white/10 backdrop-blur bg-black/40 z-10">
        <div className="flex items-baseline gap-3">
          <span className="text-lg font-semibold tracking-tight">3DOnline</span>
          <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            phase 2 &middot; room capture
          </span>
        </div>
        <div className="flex items-center gap-3">
          {sceneSource && (
            <>
              <span className="text-xs font-mono text-zinc-400 truncate max-w-[40vw]">
                {sourceLabel}
              </span>
              <button
                type="button"
                onClick={onClear}
                className="text-xs px-3 py-1.5 rounded-md border border-white/15 hover:bg-white/10 transition-colors"
              >
                ← Back
              </button>
            </>
          )}
          {status !== 'loading' &&
            (session?.user ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-400 hidden sm:inline">
                  {session.user.email ?? session.user.name}
                </span>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: '/' })}
                  className="text-xs px-3 py-1.5 rounded-md border border-white/15 hover:bg-white/10 transition-colors"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => signIn(undefined, { callbackUrl: '/' })}
                className="text-xs px-3 py-1.5 rounded-md bg-white text-black hover:bg-zinc-200 transition-colors"
              >
                Sign in
              </button>
            ))}
        </div>
      </header>

      {/* Main viewport */}
      <main className="relative flex-1">
        {sceneSource ? (
          // Show the appropriate viewer based on file type
          viewerType === 'usdz' ? (
            <USDZViewer sceneUrl={sceneSource} />
          ) : (
            <SplatViewer splatSource={sceneSource} />
          )
        ) : (
          // Landing screen — tabs for Splat demos vs My Scans
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={`absolute inset-0 flex items-center justify-center transition-colors ${
              dragOver ? 'bg-white/5' : 'bg-black'
            }`}
          >
            <div className="w-full max-w-2xl px-6 py-10">

              {/* Tab switcher */}
              <div className="flex gap-1 p-1 rounded-xl bg-white/5 mb-6">
                <button
                  type="button"
                  onClick={() => setActiveTab('splats')}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                    activeTab === 'splats'
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Demo Splats
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('myScans')}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                    activeTab === 'myScans'
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  My Room Scans
                </button>
              </div>

              {activeTab === 'splats' ? (
                /* --- Splat viewer tab --- */
                <div
                  className={`border-2 border-dashed rounded-2xl p-10 text-center transition-colors ${
                    dragOver ? 'border-white/60 bg-white/5' : 'border-white/15'
                  }`}
                >
                  <h1 className="text-3xl font-semibold tracking-tight">Drop a Gaussian Splat</h1>
                  <p className="mt-3 text-zinc-400 max-w-md mx-auto">
                    Drag a <code className="text-white">.splat</code>,{' '}
                    <code className="text-white">.ply</code>, or{' '}
                    <code className="text-white">.ksplat</code> file here, or pick one below.
                  </p>

                  <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                    <label className="cursor-pointer inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-white text-black text-sm font-medium hover:bg-zinc-200 transition-colors">
                      Choose file
                      <input
                        type="file"
                        accept={ACCEPTED_SPLAT.join(',')}
                        onChange={onPickFile}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="mt-8 pt-6 border-t border-white/10">
                    <p className="text-xs uppercase tracking-widest text-zinc-500 mb-3">
                      Or try a demo scene
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {DEMO_SCENES.map((d) => (
                        <button
                          key={d.slug}
                          type="button"
                          onClick={() =>
                            loadSplatFromUrl(`/api/demo/${d.slug}.splat`, `${d.name} (demo)`)
                          }
                          className="group inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/15 hover:border-white/40 hover:bg-white/5 text-sm transition-colors"
                        >
                          <span className="font-medium">{d.name}</span>
                          <span className="text-[11px] text-zinc-500 group-hover:text-zinc-300">
                            {d.note}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 pt-6 border-t border-white/10">
                    <p className="text-xs uppercase tracking-widest text-zinc-500 mb-3">
                      Or load from URL
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="https://…/scene.splat"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') loadSplatFromUrl(urlInput); }}
                        className="flex-1 px-4 py-2.5 rounded-md bg-white/5 border border-white/10 text-sm font-mono placeholder-zinc-600 focus:outline-none focus:border-white/30"
                      />
                      <button
                        type="button"
                        onClick={() => loadSplatFromUrl(urlInput)}
                        disabled={!urlInput.trim()}
                        className="px-5 py-2.5 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed text-sm font-medium transition-colors"
                      >
                        Load
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* --- My Room Scans tab --- */
                <div className="rounded-2xl border border-white/10 p-6">
                  <SceneGallery onSelect={loadRoomScan} />
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
