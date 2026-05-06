'use client';

// USDZViewer.tsx
// Renders a scanned room (USDZ or GLB file) from a URL using Three.js.
// Supports first-person navigation: WASD to move, mouse to look.

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { USDZLoader } from 'three/examples/jsm/loaders/USDZLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

type Status = 'loading' | 'ready' | 'error';

type Props = {
  sceneUrl: string;
};

export default function USDZViewer({ sceneUrl }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<PointerLockControls | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let raf = 0;

    // --- Scene setup ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111111);

    const w = container.clientWidth;
    const h = container.clientHeight;

    const camera = new THREE.PerspectiveCamera(65, w / h, 0.05, 500);
    camera.position.set(0, 1.6, 4);
    camera.lookAt(0, 1.6, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = true;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Lighting — makes the scanned room look natural
    const ambient = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(5, 10, 5);
    sun.castShadow = true;
    scene.add(sun);

    // Controls
    const controls = new PointerLockControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.addEventListener('lock', () => setLocked(true));
    controls.addEventListener('unlock', () => setLocked(false));

    // Keyboard input
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Resize handler
    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    // Movement vectors
    const fwd = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    let last = performance.now();

    // Render loop
    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;

      if (controls.isLocked) {
        camera.getWorldDirection(fwd);
        fwd.y = 0;
        if (fwd.lengthSq() > 0) fwd.normalize();
        right.crossVectors(fwd, up).normalize();
        const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
        const speed = 3.0 * (sprint ? 3 : 1) * dt;
        if (keys.has('KeyW') || keys.has('ArrowUp'))    camera.position.addScaledVector(fwd, speed);
        if (keys.has('KeyS') || keys.has('ArrowDown'))  camera.position.addScaledVector(fwd, -speed);
        if (keys.has('KeyD') || keys.has('ArrowRight')) camera.position.addScaledVector(right, speed);
        if (keys.has('KeyA') || keys.has('ArrowLeft'))  camera.position.addScaledVector(right, -speed);
        if (keys.has('Space'))  camera.position.y += speed;
        if (keys.has('KeyC'))   camera.position.y -= speed;
      }

      renderer.render(scene, camera);
    };
    animate();

    // --- Load the scene ---
    const isGLB = sceneUrl.toLowerCase().includes('.glb') ||
                  sceneUrl.toLowerCase().includes('.gltf');

    if (isGLB) {
      const loader = new GLTFLoader();
      loader.load(
        sceneUrl,
        (gltf) => {
          if (disposed) return;
          scene.add(gltf.scene);
          fitCameraToScene(camera, gltf.scene);
          setStatus('ready');
        },
        undefined,
        (err) => {
          if (disposed) return;
          console.error('GLB load error:', err);
          setError('Failed to load the scene file.');
          setStatus('error');
        }
      );
    } else {
      // Default: treat as USDZ
      const loader = new USDZLoader();
      loader.load(
        sceneUrl,
        (group) => {
          if (disposed) return;
          scene.add(group);
          fitCameraToScene(camera, group);
          setStatus('ready');
        },
        undefined,
        (err) => {
          if (disposed) return;
          console.error('USDZ load error:', err);
          setError('Failed to load the scene file.');
          setStatus('error');
        }
      );
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      controlsRef.current = null;
    };
  }, [sceneUrl]);

  const handleEnter = useCallback(() => {
    controlsRef.current?.lock();
  }, []);

  return (
    <div className="relative w-full h-full bg-black" ref={containerRef}>
      {status === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-black/70 text-white px-6 py-4 rounded-lg backdrop-blur text-center">
            <div className="text-sm uppercase tracking-widest text-zinc-400">Loading room scan</div>
            <div className="mt-2 text-zinc-300 text-xs">This may take a moment…</div>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center p-8">
          <div className="bg-red-950/80 text-red-100 px-6 py-4 rounded-lg max-w-md text-center">
            <div className="text-sm uppercase tracking-widest text-red-300 mb-1">Failed to load</div>
            <div className="font-mono text-xs break-all">{error}</div>
          </div>
        </div>
      )}

      {status === 'ready' && !locked && (
        <button
          type="button"
          onClick={handleEnter}
          className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm text-white hover:bg-black/50 transition-colors cursor-pointer"
        >
          <div className="text-2xl font-semibold tracking-tight">Click to enter room</div>
          <div className="mt-3 text-sm text-zinc-300 font-mono">
            WASD to move · mouse to look · SHIFT sprint · SPACE up · C down · ESC release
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

// Position the camera to fit the whole loaded scene in view
function fitCameraToScene(camera: THREE.PerspectiveCamera, object: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const maxDim = Math.max(size.x, size.y, size.z);
  const fov = camera.fov * (Math.PI / 180);
  const dist = Math.abs(maxDim / (2 * Math.tan(fov / 2)));

  camera.position.set(center.x, center.y + size.y * 0.3, center.z + dist * 1.2);
  camera.lookAt(center);
  camera.near = dist / 100;
  camera.far = dist * 100;
  camera.updateProjectionMatrix();
}
