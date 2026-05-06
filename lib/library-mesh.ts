// lib/library-mesh.ts
//
// Builds a Three.js Group from a LibraryItem definition. Client-only —
// imports `three` and should not be reached from server components.

import * as THREE from 'three';
import type { LibraryItem, Part } from './library';

/**
 * Construct the 3D mesh for a library item. Caller is responsible for adding
 * it to the scene and disposing it on removal (the helper below).
 */
export function buildLibraryMesh(item: LibraryItem): THREE.Group {
  const group = new THREE.Group();
  group.name = `library:${item.id}`;
  group.userData.libraryItemId = item.id;

  for (const part of item.parts) {
    group.add(buildPart(part, item.defaultColor));
  }

  // Cast a soft shadow off everything we render.
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return group;
}

function buildPart(part: Part, defaultColor: string): THREE.Mesh {
  let geometry: THREE.BufferGeometry;
  let position: [number, number, number];

  switch (part.type) {
    case 'box':
      geometry = new THREE.BoxGeometry(part.size[0], part.size[1], part.size[2]);
      position = part.position ?? [0, part.size[1] / 2, 0];
      break;
    case 'cylinder':
      geometry = new THREE.CylinderGeometry(
        part.radius,
        part.radius,
        part.height,
        24
      );
      position = part.position ?? [0, part.height / 2, 0];
      break;
    case 'sphere':
      geometry = new THREE.SphereGeometry(part.radius, 24, 16);
      position = part.position ?? [0, part.radius, 0];
      break;
  }

  const material = new THREE.MeshStandardMaterial({
    color: part.color ?? defaultColor,
    roughness: 0.85,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  return mesh;
}

/**
 * Recursively dispose geometries + materials inside a group/mesh tree.
 * Call before removing from the scene to avoid GPU memory leaks.
 */
export function disposeMesh(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const material = obj.material;
      if (Array.isArray(material)) {
        material.forEach((m) => m.dispose());
      } else {
        material?.dispose();
      }
    }
  });
}
