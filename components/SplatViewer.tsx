'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

type Status = 'idle' | 'loading' | 'ready' | 'error';

type Props = {
  splatSource: string | null;
};

export default function SplatViewer({ splatSource }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<PointerLockControls | null>(null);
  const viewerRef = useRef<unknown>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [progress, setProgress] = useState(0);
  // Tracks whether the async Three.js init has finished. The load effect
  // depends on this so it doesn't silently no-op on first mount (which was
  // the bug: viewerRef.current was null before init's promise resolved).
  const [viewerReady, setViewerReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    // mkkellogg's library has no shipped types — use a minimal interface
    let viewer: {
      addSplatScene: (url: string, opts?: Record<string, unknown>) => Promise<void>;
      update: () => void;
      render: () => void;
      dispose?: () => void;
    } | null = null;
    let controls: PointerLockControls | null = null;
    let raf = 0;
    let disposed = false;
    let last = performance.now();
    const keys = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    const onResize = () => {
      if (!camera || !renderer || !container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    (async () => {
      try {
        const GS = await import('@mkkellogg/gaussian-splats-3d');

        const w = container.clientWidth;
        const h = container.clientHeight;

        camera = new THREE.PerspectiveCamera(65, w / h, 0.05, 500);
        camera.position.set(0, 1.6, 4);
        camera.lookAt(0, 1.6, 0);

        renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(w, h, false);
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        container.appendChild(renderer.domElement);

        // Cast to satisfy library's loose typings
        const ViewerCtor = (GS as unknown as {
          Viewer: new (opts: Record<string, unknown>) => typeof viewer extends infer V ? V : never;
        }).Viewer;

        viewer = new ViewerCtor({
          renderer,
          camera,
          rootElement: container,
          useBuiltInControls: false,
          selfDrivenMode: false,
          sharedMemoryForWorkers: false,
          gpuAcceleratedSort: true,
          ignoreDevicePixelRatio: false,
          halfPrecisionCovariancesOnGPU: true,
        }) as unknown as typeof viewer;

        viewerRef.current = viewer;
        setViewerReady(true);

        controls = new PointerLockControls(camera, renderer.domElement);
        controlsRef.current = controls;
        controls.addEventListener('lock', () => setLocked(true));
        controls.addEventListener('unlock', () => setLocked(false));

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('resize', onResize);

        const fwd = new THREE.Vector3();
        const right = new THREE.Vector3();
        const up = new THREE.Vector3(0, 1, 0);
        const baseSpeed = 2.0;
        const sprintMul = 3.0;

        const animate = () => {
          if (disposed || !viewer || !camera || !renderer) return;
          raf = requestAnimationFrame(animate);
          const now = performance.now();
          const dt = Math.min((now - last) / 1000, 0.1);
          last = now;

          if (controls?.isLocked) {
            camera.getWorldDirection(fwd);
            fwd.y = 0;
            if (fwd.lengthSq() > 0) fwd.normalize();
            right.crossVectors(fwd, up).normalize();
            const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
            const v = baseSpeed * (sprint ? sprintMul : 1) * dt;
            if (keys.has('KeyW') || keys.has('ArrowUp')) camera.position.addScaledVector(fwd, v);
            if (keys.has('KeyS') || keys.has('ArrowDown')) camera.position.addScaledVector(fwd, -v);
            if (keys.has('KeyD') || keys.has('ArrowRight')) camera.position.addScaledVector(right, v);
            if (keys.has('KeyA') || keys.has('ArrowLeft')) camera.position.addScaledVector(right, -v);
            if (keys.has('Space')) camera.position.y += v;
            if (keys.has('KeyC')) camera.position.y -= v;
          }

          viewer.update();
          viewer.render();
        };
        animate();
      } catch (e) {
        console.error('Viewer init failed:', e);
        setError(e instanceof Error ? e.message : String(e));
        setStatus('error');
      }
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      try { controls?.dispose?.(); } catch { /* noop */ }
      try { viewer?.dispose?.(); } catch { /* noop */ }
      try { renderer?.dispose?.(); } catch { /* noop */ }
      if (renderer?.domElement && renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      controlsRef.current = null;
      viewerRef.current = null;
      setViewerReady(false);
    };
  }, []);

  // Show a loading UI immediately once a source is set, even before the
  // viewer has finished initializing. setStatus inside the effect is the
  // intent here — the rule is too strict for this case.
  useEffect(() => {
    if (!splatSource) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus('loading');
    setProgress(0);
    setError(null);
  }, [splatSource]);

  // Load a new splat once the viewer is ready and a source is provided.
  useEffect(() => {
    if (!splatSource || !viewerReady) return;
    const viewer = viewerRef.current as {
      addSplatScene: (url: string, opts?: Record<string, unknown>) => Promise<void>;
    } | null;
    if (!viewer) return;

    let cancelled = false;

    viewer
      .addSplatScene(splatSource, {
        showLoadingUI: false,
        position: [0, 0, 0],
        rotation: [0, 0, 0, 1],
        scale: [1, 1, 1],
        progressiveLoad: true,
        onProgress: (pct: number) => {
          if (!cancelled) setProgress(Math.round(pct));
        },
      })
      .then(() => {
        if (!cancelled) {
          setStatus('ready');
          setProgress(100);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          console.error('Splat load failed:', e);
          setError(e instanceof Error ? e.message : String(e));
          setStatus('error');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [splatSource, viewerReady]);

  const handleEnter = useCallback(() => {
    controlsRef.current?.lock();
  }, []);

  return (
    <div className="relative w-full h-full bg-black" ref={containerRef}>
      {status === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-black/70 text-white px-6 py-4 rounded-lg backdrop-blur">
            <div className="text-sm uppercase tracking-widest text-zinc-400">Loading splat</div>
            <div className="text-3xl font-mono mt-1">{progress}%</div>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center p-8">
          <div className="bg-red-950/80 text-red-100 px-6 py-4 rounded-lg max-w-md">
            <div className="text-sm uppercase tracking-widest text-red-300">Failed to load</div>
            <div className="mt-1 font-mono text-xs break-all">{error}</div>
          </div>
        </div>
      )}

      {status === 'ready' && !locked && (
        <button
          type="button"
          onClick={handleEnter}
          className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm text-white hover:bg-black/50 transition-colors cursor-pointer"
        >
          <div className="text-2xl font-semibold tracking-tight">Click to enter</div>
          <div className="mt-3 text-sm text-zinc-300 font-mono">
            WASD to move &middot; mouse to look &middot; SHIFT sprint &middot; SPACE up &middot; C down &middot; ESC release
          </div>
        </button>
      )}

      {locked && (
        <>
          <div className="pointer-events-none absolute top-1/2 left-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70 mix-blend-difference" />
          <div className="pointer-events-none absolute bottom-4 left-4 text-[10px] uppercase tracking-widest text-white/70 font-mono">
            ESC to release pointer
          </div>
        </>
      )}
    </div>
  );
}
