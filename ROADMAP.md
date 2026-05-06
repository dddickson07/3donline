# 3DOnline — Project Roadmap

## Vision

Build an accessible, end-to-end tool that lets anyone scan a real physical space with their phone and get back a fully interactive 3D replica — where they can walk around, remove existing objects, and place new ones (furniture, fixtures, structural elements) to see how they'd look and fit. Think **Matterport meets The Sims**.

**Target users:**
- Homeowners wanting to visualize furniture before buying ("will this couch fit?")
- Interior designers previewing layouts
- Contractors and builders checking whether structural changes will work
- Real estate agents staging or showcasing properties

---

## The Four Layers

### Layer 1 — Guided Capture (Mobile App)
The user's entry point. A mobile app (iOS first, Android later) that guides you through scanning a room, similar to how Face ID walks you through angles.

- Real-time feedback on coverage: "You need more shots of that corner"
- Visual heatmap showing which parts of the room have been captured
- Uses ARKit (iOS) / ARCore (Android) for spatial awareness
- Uploads footage/frames to the cloud when scan is complete

### Layer 2 — Cloud Processing Pipeline (Backend)
Turns raw footage into a structured, editable 3D space.

- Receives uploaded footage from the mobile app
- Runs reconstruction (photogrammetry / mesh generation)
- **Important:** The output format is a 3D mesh (not just a Gaussian Splat) so objects can be selected and manipulated
- Apple's RoomPlan API is a strong starting point for iOS — it outputs clean room geometry automatically
- Returns a processed scene file to the web viewer

### Layer 3 — Interactive 3D Editor (Web App)
The core experience. Built on the existing Three.js viewer foundation.

- Walk around the reconstructed space in first person
- Click to select real-world objects (couch, table, lamp)
- Delete selected objects to clear space
- Browse an asset library and drag new objects into the scene
- Accurate scale so objects placed virtually match real dimensions
- Collision/fit detection ("this couch is 3 inches too wide for this wall")

### Layer 4 — Asset Library
A catalog of 3D objects users can insert into their space.

- Generic furniture and fixture models to start
- Eventually: branded real-world products (IKEA, West Elm, etc.) with real dimensions
- Search and filter by category, size, style

---

## Recommended Build Order

### Phase 1 ✅ — Basic Viewer (Done)
The web viewer for Gaussian Splat files exists and works. Users can load `.splat`, `.ply`, or `.ksplat` files and navigate in first person.

### Phase 2 — Capture Guidance UI (Start Here)
Before writing any code, validate the capture experience. Build a simple iOS prototype using Apple's RoomPlan API — it handles the heavy lifting of understanding room geometry and gives real-time guidance out of the box. This phase answers: "Can we reliably scan a room and get clean geometry?"

Deliverables:
- iOS app (Swift / Xcode) using RoomPlan API
- Real-time capture guidance overlay
- Export scanned room as USDZ or mesh file

### Phase 3 — Cloud Processing Pipeline
Set up a backend that receives scan data and returns a processed scene.

- Start simple: if using RoomPlan, the mesh is already clean and can be passed through with minimal processing
- For photogrammetry from plain video: look at services like Luma AI API or Reality Capture
- API endpoint: accepts footage/mesh upload, returns processed scene URL

### Phase 4 — Interactive Editor
Extend the existing web viewer with editing capabilities.

- Object selection (click to highlight)
- Delete objects
- Place new objects from an asset library
- Scale and positioning tools

### Phase 5 — Asset Library + Real Products
- Build or source a library of 3D furniture models
- Integrate product dimensions from real retailers
- Allow users to save and share their designed spaces

---

## Technology Stack

| Layer | Technology |
|---|---|
| Mobile capture | Swift + RoomPlan API (iOS), ARCore (Android later) |
| Cloud backend | Node.js or Python, hosted on AWS / Google Cloud |
| 3D processing | RoomPlan (iOS mesh), Luma AI API, or open-source photogrammetry |
| Web viewer/editor | Next.js + Three.js (already built) |
| 3D format | USDZ → glTF/GLB for web compatibility |
| Asset library | Custom database + CDN-hosted 3D models |

---

## Key Technical Decisions

**Why not Gaussian Splats for the editor?**
Gaussian Splats are photorealistic but are essentially a cloud of color points — you can't easily select or delete individual objects. A mesh-based reconstruction gives you actual geometry to work with. The ideal end state may be a hybrid: mesh geometry for interaction, high-quality textures for photorealism.

**Why iOS first?**
Apple's RoomPlan API (available since iOS 16 on LiDAR-equipped iPhones/iPads) does most of the hard work of room understanding automatically. Starting here dramatically reduces the engineering complexity of the capture step. Android's ARCore depth APIs are less mature for this use case.

**Why keep the web viewer?**
The interactive editor is best experienced on a larger screen (desktop/laptop). The mobile app handles capture; the web handles editing and visualization. This split is natural and keeps each platform doing what it's best at.

---

## Open Questions

- Will the product require a user account / login to save and retrieve scans?
- Is this B2C (direct to homeowners) or B2B (sold to contractors, designers, real estate firms)?
- What is the monetization model? (Subscription, pay-per-scan, freemium?)
- Should the asset library be open (user-uploaded models) or curated?
- What privacy/data considerations apply to storing scans of people's homes?

---

*Last updated: April 2026*
