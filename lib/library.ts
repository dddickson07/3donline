// lib/library.ts
//
// The starter object library. Each item is defined as a small composition of
// Three.js primitives (boxes/cylinders/spheres) so we don't need GLBs to ship
// the editor. Real GLB-backed items can replace these later — the rest of the
// editor only depends on the LibraryItem type, not on the parts being primitives.
//
// Coordinate convention:
//   - Each item's local origin is at floor-level center.
//     (x=0, y=0, z=0  ⇒  resting on the floor, centered front-to-back)
//   - +y is up.
//   - +z is "behind" the item (the back of a chair faces -z when added).
//   - Positions on parts are relative to the item's local origin.
//
// Dimensions are in meters and roughly match real furniture so collision /
// snap-to-floor work makes sense in Phase 5.

export type Part =
  | {
      type: 'box';
      size: [number, number, number]; // width, height, depth (meters)
      position?: [number, number, number]; // local offset; default [0,size[1]/2,0]
      color?: string;
    }
  | {
      type: 'cylinder';
      radius: number;
      height: number;
      position?: [number, number, number]; // default [0,height/2,0]
      color?: string;
    }
  | {
      type: 'sphere';
      radius: number;
      position?: [number, number, number]; // default [0,radius,0]
      color?: string;
    };

export type LibraryCategory =
  | 'Seating'
  | 'Tables'
  | 'Beds'
  | 'Lighting'
  | 'Decor';

export type LibraryItem = {
  id: string;
  name: string;
  category: LibraryCategory;
  /** Default color used for any part that doesn't specify one. */
  defaultColor: string;
  /** Composition of primitives that make up the item. */
  parts: Part[];
  /**
   * Total footprint bounding box [width, height, depth].
   * Used by Phase 5 collision/snap and by the thumbnail renderer.
   */
  bounds: [number, number, number];
};

// ─── Items ───────────────────────────────────────────────────────────────────

export const LIBRARY: LibraryItem[] = [
  // ── Seating ──
  {
    id: 'sofa-3seater',
    name: 'Sofa (3-seater)',
    category: 'Seating',
    defaultColor: '#6b7280',
    bounds: [2.0, 0.9, 0.95],
    parts: [
      // Base
      { type: 'box', size: [2.0, 0.4, 0.85], position: [0, 0.2, 0] },
      // Back
      { type: 'box', size: [2.0, 0.5, 0.15], position: [0, 0.65, -0.35] },
      // Left arm
      { type: 'box', size: [0.15, 0.55, 0.85], position: [-0.925, 0.275, 0] },
      // Right arm
      { type: 'box', size: [0.15, 0.55, 0.85], position: [0.925, 0.275, 0] },
    ],
  },
  {
    id: 'armchair',
    name: 'Armchair',
    category: 'Seating',
    defaultColor: '#9ca3af',
    bounds: [0.95, 0.9, 0.95],
    parts: [
      { type: 'box', size: [0.85, 0.45, 0.85], position: [0, 0.225, 0] },
      { type: 'box', size: [0.85, 0.5, 0.15], position: [0, 0.7, -0.35] },
      { type: 'box', size: [0.15, 0.55, 0.85], position: [-0.4, 0.275, 0] },
      { type: 'box', size: [0.15, 0.55, 0.85], position: [0.4, 0.275, 0] },
    ],
  },
  {
    id: 'dining-chair',
    name: 'Dining chair',
    category: 'Seating',
    defaultColor: '#8b6f47',
    bounds: [0.5, 0.9, 0.5],
    parts: [
      // Seat
      { type: 'box', size: [0.45, 0.05, 0.45], position: [0, 0.45, 0] },
      // Back
      { type: 'box', size: [0.45, 0.45, 0.05], position: [0, 0.7, -0.2] },
      // Four legs
      { type: 'box', size: [0.05, 0.45, 0.05], position: [-0.18, 0.225, -0.18] },
      { type: 'box', size: [0.05, 0.45, 0.05], position: [0.18, 0.225, -0.18] },
      { type: 'box', size: [0.05, 0.45, 0.05], position: [-0.18, 0.225, 0.18] },
      { type: 'box', size: [0.05, 0.45, 0.05], position: [0.18, 0.225, 0.18] },
    ],
  },

  // ── Tables ──
  {
    id: 'coffee-table',
    name: 'Coffee table',
    category: 'Tables',
    defaultColor: '#4a3a2a',
    bounds: [1.2, 0.45, 0.6],
    parts: [
      // Top
      { type: 'box', size: [1.2, 0.05, 0.6], position: [0, 0.425, 0] },
      // Four legs
      { type: 'box', size: [0.05, 0.4, 0.05], position: [-0.55, 0.2, -0.25] },
      { type: 'box', size: [0.05, 0.4, 0.05], position: [0.55, 0.2, -0.25] },
      { type: 'box', size: [0.05, 0.4, 0.05], position: [-0.55, 0.2, 0.25] },
      { type: 'box', size: [0.05, 0.4, 0.05], position: [0.55, 0.2, 0.25] },
    ],
  },
  {
    id: 'dining-table',
    name: 'Dining table',
    category: 'Tables',
    defaultColor: '#8b6f47',
    bounds: [1.5, 0.75, 0.9],
    parts: [
      { type: 'box', size: [1.5, 0.05, 0.9], position: [0, 0.725, 0] },
      { type: 'box', size: [0.06, 0.7, 0.06], position: [-0.7, 0.35, -0.4] },
      { type: 'box', size: [0.06, 0.7, 0.06], position: [0.7, 0.35, -0.4] },
      { type: 'box', size: [0.06, 0.7, 0.06], position: [-0.7, 0.35, 0.4] },
      { type: 'box', size: [0.06, 0.7, 0.06], position: [0.7, 0.35, 0.4] },
    ],
  },
  {
    id: 'side-table',
    name: 'Side table',
    category: 'Tables',
    defaultColor: '#4a3a2a',
    bounds: [0.5, 0.55, 0.5],
    parts: [
      { type: 'box', size: [0.5, 0.05, 0.5], position: [0, 0.525, 0] },
      { type: 'cylinder', radius: 0.03, height: 0.5, position: [0, 0.25, 0] },
    ],
  },

  // ── Beds ──
  {
    id: 'bed-queen',
    name: 'Queen bed',
    category: 'Beds',
    defaultColor: '#e5e0d5',
    bounds: [1.5, 1.0, 2.0],
    parts: [
      // Mattress + frame
      { type: 'box', size: [1.5, 0.4, 2.0], position: [0, 0.2, 0] },
      // Headboard
      {
        type: 'box',
        size: [1.5, 0.6, 0.08],
        position: [0, 0.7, -0.96],
        color: '#8b6f47',
      },
    ],
  },

  // ── Lighting ──
  {
    id: 'floor-lamp',
    name: 'Floor lamp',
    category: 'Lighting',
    defaultColor: '#374151',
    bounds: [0.45, 1.65, 0.45],
    parts: [
      // Base
      { type: 'cylinder', radius: 0.18, height: 0.04, position: [0, 0.02, 0] },
      // Pole
      { type: 'cylinder', radius: 0.025, height: 1.4, position: [0, 0.74, 0] },
      // Shade
      {
        type: 'cylinder',
        radius: 0.2,
        height: 0.25,
        position: [0, 1.55, 0],
        color: '#f3e9d2',
      },
    ],
  },

  // ── Decor ──
  {
    id: 'potted-plant',
    name: 'Potted plant',
    category: 'Decor',
    defaultColor: '#4a7c59',
    bounds: [0.5, 1.1, 0.5],
    parts: [
      // Pot
      {
        type: 'cylinder',
        radius: 0.22,
        height: 0.3,
        position: [0, 0.15, 0],
        color: '#a8602a',
      },
      // Foliage (sphere clusters)
      { type: 'sphere', radius: 0.32, position: [0, 0.55, 0] },
      { type: 'sphere', radius: 0.22, position: [0.15, 0.75, 0.1] },
      { type: 'sphere', radius: 0.2, position: [-0.13, 0.78, -0.08] },
    ],
  },
  {
    id: 'rug-large',
    name: 'Area rug',
    category: 'Decor',
    defaultColor: '#a16548',
    bounds: [2.5, 0.02, 1.7],
    parts: [{ type: 'box', size: [2.5, 0.02, 1.7], position: [0, 0.01, 0] }],
  },
];

export const CATEGORIES: LibraryCategory[] = [
  'Seating',
  'Tables',
  'Beds',
  'Lighting',
  'Decor',
];

export function findLibraryItem(id: string): LibraryItem | undefined {
  return LIBRARY.find((item) => item.id === id);
}

// ─── Saved-design data shape ─────────────────────────────────────────────────

/**
 * One instance of a library item placed inside a scanned room.
 * Saved into design_versions.scene_json.
 */
export type PlacedObject = {
  /** Stable id, unique within the design. */
  id: string;
  libraryItemId: string;
  position: [number, number, number];
  /** Quaternion [x, y, z, w]. */
  rotation: [number, number, number, number];
  scale: [number, number, number];
};

/** Top-level shape of design_versions.scene_json. */
export type SceneState = {
  placedObjects: PlacedObject[];
};

export const EMPTY_SCENE: SceneState = { placedObjects: [] };

