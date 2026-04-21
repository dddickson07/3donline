'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

// Splat viewer is client-only (uses Web Workers, WebGL, window APIs)
const SplatViewer = dynamic(() => import('@/components/SplatViewer'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-black text-zinc-500 text-sm">
      Initializing renderer&hellip;
    </div>
  ),
});

const ACCEPTED = ['.splat', '.ply', '.ksplat'];

// Served via our /api/demo proxy because the upstream CDN restricts CORS.
const DEMO_SCENES: { name: string; slug: string; note: string }[] = [
  { name: 'Plush', slug: 'plush', note: 'small & fast (~9 MB)' },
  { name: 'Train', slug: 'train', note: 'classic gsplat demo (~33 MB)' },
  { name: 'Garden', slug: 'garden', note: 'large outdoor scene' },
];

export default function Home() {
  const [splatSource, setSplatSource] = useState<string | null>(null);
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

  const acceptFile = useCallback((file: File) => {
    const lower = file.name.toLowerCase();
    if (!ACCEPTED.some((ext) => lower.endsWith(ext))) {
      alert(`Unsupported file type. Use one of: ${ACCEPTED.join(', ')}`);
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setSourceLabel(file.name);
    setSplatSource(url);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) acceptFile(file);
    },
    [acceptFile],
  );

  const onPickFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) acceptFile(file);
    },
    [acceptFile],
  );

  const loadFromUrl = useCallback((rawUrl: string, label?: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (label) {
      setSourceLabel(label);
    } else {
      try {
        const u = new URL(trimmed);
        setSourceLabel(u.pathname.split('/').pop() || trimmed);
      } catch {
        setSourceLabel(trimmed);
      }
    }
    setSplatSource(trimmed);
  }, []);

  const onLoadUrl = useCallback(() => {
    loadFromUrl(urlInput);
  }, [loadFromUrl, urlInput]);

  const onClear = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setSplatSource(null);
    setSourceLabel('');
  }, []);

  return (
    <div className="flex-1 w-full flex flex-col bg-black text-white">
      {/* Top bar */}
      <header className="flex items-center justify-between px-5 py-3 border-b border-white/10 backdrop-blur bg-black/40 z-10">
        <div className="flex items-baseline gap-3">
          <span className="text-lg font-semibold tracking-tight">3DOnline</span>
          <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            phase 1 &middot; splat viewer
          </span>
        </div>
        {splatSource && (
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-zinc-400 truncate max-w-[40vw]">{sourceLabel}</span>
            <button
              type="button"
              onClick={onClear}
              className="text-xs px-3 py-1.5 rounded-md border border-white/15 hover:bg-white/10 transition-colors"
            >
              Clear
            </button>
          </div>
        )}
      </header>

      {/* Main viewport */}
      <main className="relative flex-1">
        {splatSource ? (
          <SplatViewer splatSource={splatSource} />
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={`absolute inset-0 flex items-center justify-center transition-colors ${
              dragOver ? 'bg-white/5' : 'bg-black'
            }`}
          >
            <div className="w-full max-w-2xl px-6 py-10">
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
                      accept={ACCEPTED.join(',')}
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
                          loadFromUrl(`/api/demo/${d.slug}.splat`, `${d.name} (demo)`)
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
                      placeholder="https://&hellip;/scene.splat"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') onLoadUrl();
                      }}
                      className="flex-1 px-4 py-2.5 rounded-md bg-white/5 border border-white/10 text-sm font-mono placeholder-zinc-600 focus:outline-none focus:border-white/30"
                    />
                    <button
                      type="button"
                      onClick={onLoadUrl}
                      disabled={!urlInput.trim()}
                      className="px-5 py-2.5 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed text-sm font-medium transition-colors"
                    >
                      Load
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-6 text-xs text-zinc-500 leading-relaxed">
                <p className="font-medium text-zinc-400 mb-1">Where to get a splat:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>
                    <a
                      href="https://lumalabs.ai/dashboard/captures"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-white"
                    >
                      Luma AI
                    </a>{' '}
                    &mdash; capture with phone, export <code>.ply</code> or <code>.splat</code>
                  </li>
                  <li>
                    <a
                      href="https://poly.cam"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-white"
                    >
                      Polycam
                    </a>{' '}
                    &mdash; LiDAR + photogrammetry, exports <code>.ply</code>
                  </li>
                  <li>
                    <a
                      href="https://huggingface.co/datasets?sort=trending&search=gaussian+splat"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-white"
                    >
                      HuggingFace
                    </a>{' '}
                    &mdash; community-shared sample splats
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
