'use client';

// components/DesignEditor.tsx
//
// The 3D editor: load a scanned room (USDZ/GLB), render a library sidebar
// with starter furniture, click an item to add it to the scene, click a
// placed object to select it, drag the gizmo to move/rotate/scale, save the
// state to the database.
//
// Two view modes:
//   - "edit"        OrbitControls + click-to-select + TransformControls gizmo
//   - "walkthrough" PointerLockControls + WASD (re-uses USDZViewer's flow)
//
// Architecture: Three.js is set up imperatively in refs; React state holds the
// canonical list of placed objects. A sync effect diffs state against the
// scene and adds/removes/repositions meshes.

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { USDZLoader } from 'three/examples/jsm/loaders/USDZLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  CATEGORIES,
  LIBRARY,
  findLibraryItem,
  type LibraryItem,
  type PlacedObject,
  type SceneState,
} from '@/lib/library';
import { buildLibraryMesh, disposeMesh } from '@/lib/library-mesh';

type Mode = 'edit' | 'walkthrough';
type LoadStatus = 'loading' | 'ready' | 'error';
type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

type Props = {
  designId: string;
  designName: string;
  scanUrl: string;
  scanContentType: string | null;
  initialScene: SceneState;
};

export default function DesignEditor({
  designId,
  designName,
  scanUrl,
  scanContentType,
  initialScene,
}: Props) {
  // ─── React state ───────────────────────────────────────────────────────────

  const [placedObjects, setPlacedObjects] = useState<PlacedObject[]>(
    initialScene.placedObjects ?? []
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('edit');
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [pointerLocked, setPointerLocked] = useState(false);

  // ─── Three.js refs (set up imperatively) ──────────────────────────────────

  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const pointerLockRef = useRef<PointerLockControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const placedMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
  const roomRootRef = useRef<THREE.Object3D | null>(null);

  // Mirror selectedId into a ref so animation/drag callbacks see latest value.
  const selectedIdRef = useRef(selectedId);
  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  // Mirror mode for the same reason.
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // ─── Scene init (mount once) ──────────────────────────────────────────────

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Capture refs at effect start so cleanup uses the same instances
    // (the eslint react-hooks rule wants this).
    const placedMeshes = placedMeshesRef.current;

    const w = container.clientWidth;
    const h = container.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111111);

    const camera = new THREE.PerspectiveCamera(60, w / h, 0.05, 500);
    camera.position.set(3, 2.5, 4);
    camera.lookAt(0, 1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Lighting — bright enough that the scan + placed items both read clearly.
    scene.add(new THREE.AmbientLight(0xffffff, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(5, 10, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    scene.add(sun);

    // Edit-mode controls (orbit/pan/zoom).
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.target.set(0, 1, 0);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.05;
    orbit.update();

    // Walkthrough-mode controls.
    const pl = new PointerLockControls(camera, renderer.domElement);
    pl.enabled = false;
    pl.addEventListener('lock', () => setPointerLocked(true));
    pl.addEventListener('unlock', () => setPointerLocked(false));

    // Transform gizmo.
    const transform = new TransformControls(camera, renderer.domElement);
    transform.setSize(0.8);
    scene.add(transform.getHelper());

    // While dragging the gizmo, suppress orbit so they don't fight.
    transform.addEventListener('dragging-changed', (e) => {
      orbit.enabled = !(e.value as boolean) && modeRef.current === 'edit';
    });

    // Commit transform changes back to React state on mouse-up.
    transform.addEventListener('mouseUp', () => {
      const target = transform.object as THREE.Object3D | null;
      if (!target) return;
      const id = target.userData.placedObjectId as string | undefined;
      if (!id) return;

      const q = target.quaternion;
      const p = target.position;
      const s = target.scale;
      setPlacedObjects((prev) =>
        prev.map((obj) =>
          obj.id === id
            ? {
                ...obj,
                position: [p.x, p.y, p.z],
                rotation: [q.x, q.y, q.z, q.w],
                scale: [s.x, s.y, s.z],
              }
            : obj
        )
      );
    });

    // Click-to-select / click-empty-to-deselect.
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onCanvasClick = (ev: MouseEvent) => {
      if (modeRef.current !== 'edit') return;
      // If the user just finished dragging the gizmo, ignore the click.
      if ((transform as unknown as { dragging?: boolean }).dragging) return;

      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      const candidates = Array.from(placedMeshesRef.current.values());
      const hits = raycaster.intersectObjects(candidates, true);

      if (hits.length === 0) {
        // Empty click → deselect
        setSelectedId(null);
        transform.detach();
        return;
      }

      // Walk up to find the placed group.
      let obj: THREE.Object3D | null = hits[0].object;
      while (obj && !obj.userData.placedObjectId) obj = obj.parent;
      if (!obj) return;
      const id = obj.userData.placedObjectId as string;
      setSelectedId(id);
      transform.attach(obj);
    };
    renderer.domElement.addEventListener('pointerdown', onCanvasClick);

    // Keyboard: G/R/S to switch gizmo modes; Delete/Backspace to remove.
    const onKeyDown = (e: KeyboardEvent) => {
      if (modeRef.current !== 'edit') return;
      if (e.key === 'g') transform.setMode('translate');
      else if (e.key === 'r') transform.setMode('rotate');
      else if (e.key === 's') transform.setMode('scale');
      else if (e.key === 'Escape') {
        setSelectedId(null);
        transform.detach();
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedIdRef.current
      ) {
        const id = selectedIdRef.current;
        setSelectedId(null);
        transform.detach();
        setPlacedObjects((prev) => prev.filter((o) => o.id !== id));
      }
    };
    window.addEventListener('keydown', onKeyDown);

    // Resize.
    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    // Walk-mode keys.
    const walkKeys = new Set<string>();
    const onKey = (down: boolean) => (e: KeyboardEvent) => {
      if (modeRef.current !== 'walkthrough') return;
      if (down) walkKeys.add(e.code);
      else walkKeys.delete(e.code);
    };
    const onKeyDownWalk = onKey(true);
    const onKeyUpWalk = onKey(false);
    window.addEventListener('keydown', onKeyDownWalk);
    window.addEventListener('keyup', onKeyUpWalk);

    // Render loop.
    let raf = 0;
    let last = performance.now();
    const fwd = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;

      if (modeRef.current === 'edit') {
        orbit.update();
      } else if (modeRef.current === 'walkthrough' && pl.isLocked) {
        camera.getWorldDirection(fwd);
        fwd.y = 0;
        if (fwd.lengthSq() > 0) fwd.normalize();
        right.crossVectors(fwd, up).normalize();
        const sprint = walkKeys.has('ShiftLeft') || walkKeys.has('ShiftRight');
        const v = 2.5 * (sprint ? 2.5 : 1) * dt;
        if (walkKeys.has('KeyW') || walkKeys.has('ArrowUp'))
          camera.position.addScaledVector(fwd, v);
        if (walkKeys.has('KeyS') || walkKeys.has('ArrowDown'))
          camera.position.addScaledVector(fwd, -v);
        if (walkKeys.has('KeyD') || walkKeys.has('ArrowRight'))
          camera.position.addScaledVector(right, v);
        if (walkKeys.has('KeyA') || walkKeys.has('ArrowLeft'))
          camera.position.addScaledVector(right, -v);
        if (walkKeys.has('Space')) camera.position.y += v;
        if (walkKeys.has('KeyC')) camera.position.y -= v;
      }

      renderer.render(scene, camera);
    };
    animate();

    // Stash refs.
    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;
    orbitRef.current = orbit;
    pointerLockRef.current = pl;
    transformRef.current = transform;

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keydown', onKeyDownWalk);
      window.removeEventListener('keyup', onKeyUpWalk);
      renderer.domElement.removeEventListener('pointerdown', onCanvasClick);
      transform.dispose();
      orbit.dispose();
      pl.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      placedMeshes.forEach(disposeMesh);
      placedMeshes.clear();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      orbitRef.current = null;
      pointerLockRef.current = null;
      transformRef.current = null;
      roomRootRef.current = null;
    };
  }, []);

  // ─── Load the scanned room ────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const isGLB =
      scanUrl.toLowerCase().includes('.glb') ||
      scanUrl.toLowerCase().includes('.gltf') ||
      scanContentType === 'model/gltf-binary';

    let cancelled = false;
    const loader = isGLB ? new GLTFLoader() : new USDZLoader();

    loader.load(
      scanUrl,
      (result: unknown) => {
        if (cancelled) return;
        const root =
          // GLTFLoader returns { scene, ... }; USDZLoader returns a Group
          (result as { scene?: THREE.Object3D }).scene ??
          (result as THREE.Object3D);
        // The room mesh is just background; raycasts should miss it.
        root.traverse((obj) => {
          obj.userData.isRoom = true;
          if (obj instanceof THREE.Mesh) obj.receiveShadow = true;
        });
        scene.add(root);
        roomRootRef.current = root;

        // Frame the camera around the loaded geometry.
        const camera = cameraRef.current;
        const orbit = orbitRef.current;
        if (camera && orbit) fitCamera(camera, orbit, root);

        setLoadStatus('ready');
      },
      undefined,
      (err: unknown) => {
        if (cancelled) return;
        console.error('Room load failed:', err);
        setLoadError(err instanceof Error ? err.message : String(err));
        setLoadStatus('error');
      }
    );

    return () => {
      cancelled = true;
      const scene = sceneRef.current;
      const room = roomRootRef.current;
      if (scene && room) {
        scene.remove(room);
        disposeMesh(room);
        roomRootRef.current = null;
      }
    };
  }, [scanUrl, scanContentType]);

  // ─── Sync placedObjects → THREE scene ─────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const map = placedMeshesRef.current;
    const ids = new Set(placedObjects.map((o) => o.id));

    // Remove deleted.
    for (const [id, group] of map) {
      if (!ids.has(id)) {
        scene.remove(group);
        disposeMesh(group);
        map.delete(id);
      }
    }

    // Add new + sync transforms.
    for (const obj of placedObjects) {
      const item = findLibraryItem(obj.libraryItemId);
      if (!item) continue;

      let group = map.get(obj.id);
      if (!group) {
        group = buildLibraryMesh(item);
        group.userData.placedObjectId = obj.id;
        scene.add(group);
        map.set(obj.id, group);
      }
      group.position.set(obj.position[0], obj.position[1], obj.position[2]);
      group.quaternion.set(
        obj.rotation[0],
        obj.rotation[1],
        obj.rotation[2],
        obj.rotation[3]
      );
      group.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
    }
  }, [placedObjects]);

  // ─── Mode toggle: edit ↔ walkthrough ──────────────────────────────────────

  useEffect(() => {
    const orbit = orbitRef.current;
    const pl = pointerLockRef.current;
    const transform = transformRef.current;
    if (!orbit || !pl || !transform) return;

    if (mode === 'edit') {
      orbit.enabled = true;
      pl.enabled = false;
      if (pl.isLocked) pl.unlock();
    } else {
      orbit.enabled = false;
      pl.enabled = true;
      transform.detach();
      // Clear selection so the gizmo isn't lingering. The rule wants this
      // inside a handler, but the source of truth is the mode change.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedId(null);
    }
  }, [mode]);

  // ─── Add new object on library click ──────────────────────────────────────

  const onAddItem = useCallback(
    (item: LibraryItem) => {
      const camera = cameraRef.current;
      if (!camera) return;

      // Drop-point: ~3 m in front of camera, projected to the floor (y=0).
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      const dropPoint = camera.position
        .clone()
        .add(fwd.multiplyScalar(3.0));
      dropPoint.y = 0;

      const id = crypto.randomUUID();
      const newObj: PlacedObject = {
        id,
        libraryItemId: item.id,
        position: [dropPoint.x, 0, dropPoint.z],
        rotation: [0, 0, 0, 1],
        scale: [1, 1, 1],
      };
      setPlacedObjects((prev) => [...prev, newObj]);
      // Auto-select the freshly-added item.
      setSelectedId(id);
    },
    []
  );

  // After state syncs the new mesh in, attach the gizmo.
  useEffect(() => {
    const transform = transformRef.current;
    if (!transform) return;
    if (!selectedId) {
      transform.detach();
      return;
    }
    const target = placedMeshesRef.current.get(selectedId);
    if (target) transform.attach(target);
  }, [selectedId, placedObjects]);

  // ─── Save ─────────────────────────────────────────────────────────────────

  const onSave = useCallback(async () => {
    setSaveStatus('saving');
    try {
      const res = await fetch(`/api/designs/${designId}/versions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sceneJson: { placedObjects } satisfies SceneState,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 1800);
    } catch (err) {
      console.error('Save failed:', err);
      setSaveStatus('error');
    }
  }, [designId, placedObjects]);

  // ─── UI ───────────────────────────────────────────────────────────────────

  return (
    <div className="flex-1 w-full flex bg-black text-white">
      {/* Library sidebar (edit mode only) */}
      {mode === 'edit' && (
        <aside className="w-64 shrink-0 border-r border-white/10 overflow-y-auto p-4 space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-sm font-semibold tracking-tight truncate">
              {designName}
            </h1>
            <Link
              href="/"
              className="text-xs text-zinc-400 hover:text-white"
              title="Back to gallery"
            >
              ←
            </Link>
          </div>

          <div>
            <p className="text-[10px] uppercase tracking-widest text-zinc-500 mb-2">
              Library
            </p>
            <p className="text-[11px] text-zinc-500 mb-3 leading-relaxed">
              Click an item to drop it into the room. Click it in the scene
              to select; drag the gizmo to move. Press{' '}
              <kbd className="px-1 bg-white/10 rounded">G</kbd>{' '}
              <kbd className="px-1 bg-white/10 rounded">R</kbd>{' '}
              <kbd className="px-1 bg-white/10 rounded">S</kbd> to switch
              translate / rotate / scale,{' '}
              <kbd className="px-1 bg-white/10 rounded">Delete</kbd> to remove.
            </p>
          </div>

          {CATEGORIES.map((cat) => {
            const items = LIBRARY.filter((i) => i.category === cat);
            if (items.length === 0) return null;
            return (
              <div key={cat}>
                <p className="text-[10px] uppercase tracking-widest text-zinc-500 mb-2">
                  {cat}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onAddItem(item)}
                      className="flex flex-col items-start gap-1 p-2 rounded-md border border-white/10 hover:border-white/30 hover:bg-white/5 transition-colors text-left"
                    >
                      <div
                        className="w-full h-12 rounded-sm"
                        style={{ background: item.defaultColor }}
                      />
                      <span className="text-[11px] leading-tight">
                        {item.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </aside>
      )}

      {/* Main viewport */}
      <main className="relative flex-1">
        {/* Top toolbar */}
        <header className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-5 py-3 border-b border-white/10 bg-black/40 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex gap-1 p-0.5 rounded-md bg-white/5">
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`text-xs px-3 py-1 rounded ${
                  mode === 'edit' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setMode('walkthrough')}
                className={`text-xs px-3 py-1 rounded ${
                  mode === 'walkthrough'
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Walk
              </button>
            </div>
            <span className="text-xs text-zinc-500">
              {placedObjects.length} object{placedObjects.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {saveStatus === 'saved' && (
              <span className="text-xs text-green-400">Saved ✓</span>
            )}
            {saveStatus === 'error' && (
              <span className="text-xs text-red-400">Save failed</span>
            )}
            <button
              type="button"
              onClick={onSave}
              disabled={saveStatus === 'saving'}
              className="text-xs px-4 py-1.5 rounded-md bg-white text-black font-medium hover:bg-zinc-200 disabled:opacity-50"
            >
              {saveStatus === 'saving' ? 'Saving…' : 'Save'}
            </button>
          </div>
        </header>

        {/* Three.js canvas mount */}
        <div ref={containerRef} className="absolute inset-0 pt-[52px]" />

        {/* Loading / error overlays */}
        {loadStatus === 'loading' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-black/70 px-6 py-4 rounded-lg backdrop-blur text-center">
              <div className="text-sm uppercase tracking-widest text-zinc-400">
                Loading room
              </div>
              <div className="mt-2 text-zinc-300 text-xs">This may take a moment…</div>
            </div>
          </div>
        )}

        {loadStatus === 'error' && (
          <div className="absolute inset-0 flex items-center justify-center p-8">
            <div className="bg-red-950/80 px-6 py-4 rounded-lg max-w-md text-center">
              <div className="text-sm uppercase tracking-widest text-red-300 mb-1">
                Failed to load
              </div>
              <div className="font-mono text-xs break-all text-red-100">
                {loadError}
              </div>
            </div>
          </div>
        )}

        {/* Walkthrough overlays */}
        {mode === 'walkthrough' && !pointerLocked && loadStatus === 'ready' && (
          <button
            type="button"
            onClick={() => pointerLockRef.current?.lock()}
            className="absolute inset-0 mt-[52px] flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm hover:bg-black/50"
          >
            <div className="text-2xl font-semibold tracking-tight">Click to walk around</div>
            <div className="mt-3 text-sm text-zinc-300 font-mono">
              WASD · mouse to look · SHIFT sprint · SPACE up · C down · ESC release
            </div>
          </button>
        )}

        {mode === 'walkthrough' && pointerLocked && (
          <div className="pointer-events-none absolute top-1/2 left-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70 mix-blend-difference" />
        )}
      </main>
    </div>
  );
}

// Position the orbit camera so the loaded room fits in view.
function fitCamera(
  camera: THREE.PerspectiveCamera,
  orbit: OrbitControls,
  object: THREE.Object3D
) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const maxDim = Math.max(size.x, size.y, size.z);
  const fov = camera.fov * (Math.PI / 180);
  const dist = Math.abs(maxDim / (2 * Math.tan(fov / 2))) * 1.4;

  camera.position.set(center.x + dist, center.y + size.y * 0.5, center.z + dist);
  camera.near = dist / 100;
  camera.far = dist * 100;
  camera.updateProjectionMatrix();

  orbit.target.copy(center);
  orbit.update();
}
