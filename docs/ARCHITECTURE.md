# CodeGalaxy 3D Architecture

This document outlines the internal data flow, 3D rendering pipeline, shader architecture, and dependency analysis engine powering **CodeGalaxy 3D**.

---

## System Pipeline Overview

```mermaid
flowchart LR
  subgraph Ingestion["1. Client-Side Ingestion"]
    GH["GitHub REST API & raw.githubusercontent.com"]
    FS["File System Access API / Drag & Drop"]
    SAMPLE["Built-in & Live Self Galaxies"]
  end

  subgraph Engine["2. Static Analysis & 3D Physics"]
    PARSER["Multi-Language Import & API Parser"]
    COMPLEX["Complexity & LOC Scorer"]
    LAYOUT["Deterministic 3D Force Simulation"]
  end

  subgraph Render["3. WebGL2 & HDR Pipeline"]
    DOME["CosmicBackdrop GLSL"]
    NEBULA["FolderNebulae Volumetric Shells"]
    BEAMS["EnergyBeams Curved Ribbon GLSL"]
    NODES["FileNodes PBR + Instanced Fresnel GLSL"]
    POST["EffectComposer: Selective Bloom -> ACES -> Vignette"]
  end

  GH --> PARSER
  FS --> PARSER
  SAMPLE --> PARSER
  PARSER --> COMPLEX --> LAYOUT
  LAYOUT --> NEBULA
  LAYOUT --> BEAMS
  LAYOUT --> NODES
  DOME --> POST
  NEBULA --> POST
  BEAMS --> POST
  NODES --> POST
```

---

## 1. Ingestion Layer

- **`src/parser/githubLoader.ts`**:
  1. Validates and parses full URLs, `.git` URLs, `/tree/<branch>` paths, and `owner/repo` shorthand via `parseGitHubUrl`.
  2. Queries `api.github.com/repos/{owner}/{repo}` and `/git/trees/{branch}?recursive=1` (2 API calls total per repository).
  3. Filters out ignored directories (`node_modules`, `.git`, `dist`, `build`, etc.) and lockfiles, scoring source directories (`src/`, `packages/`, `lib/`) highest when capping repositories at `220` files.
  4. Downloads raw file contents concurrently (`CONCURRENCY = 12`) from `raw.githubusercontent.com` so file bodies do not consume REST API rate limits.

- **`src/parser/localFolderLoader.ts`**:
  - Prioritizes the modern **File System Access API** (`DataTransferItem.getAsFileSystemHandle` on drop and `window.showDirectoryPicker` on button click) with automatic fallbacks to `webkitGetAsEntry` and `<input type="file" webkitdirectory>`.

---

## 2. Static Dependency Parser & Blast Radius

- **`src/parser/dependencyParser.ts`**:
  - Extracts dependencies across JS/TS (`import`, `export ... from`, dynamic `import()`, `require()`), Python (`from ... import`, `import ...`), Rust (`mod`, `use crate::`), C/C++/GLSL (`#include`), and CSS/SCSS (`@import`, `@use`).
  - Resolves relative paths, `.js` -> `.ts`/`.tsx` ESM specifiers, `index.*` directory entry points, `@/` / `~/` aliases, and `package.json` self-package/subpath imports.
  - Computes **Complexity Score** from lines of code, control-flow branch density, function/class count, and inbound/outbound degree.
  - **`computeBlastRadius(graph, rootId)`** runs cycle-safe Breadth-First Search over `importedBy` (downstream breaking dependents at hops `L1`, `L2`, `L3+`) and `imports` (upstream dependencies).

- **`src/parser/architectureInsights.ts`**:
  - **`detectDependencyCycles`**: Executes Tarjan's Strongly Connected Components (`O(V + E)`) to surface circular dependency groups and cyclic edges.
  - **`analyzeArchitecture`**: Classifies nodes into `hub`, `cycle`, `god`, `orphan`, `leaf`, or `standard`, computes Robert C. Martin Instability (`FanOut / (FanIn + FanOut)`), and computes a `0–100` repository health grade.
  - **`findShortestDependencyPath`**: Performs shortest-path BFS between any two selected modules for 3D Path Tracing.
  - **`generateArchitectureMarkdownReport`**: Exports a structured Markdown architectural audit.

- **`src/parser/refactorSimulator.ts`**:
  - **`runRefactorSimulation`**: Evaluates non-destructive virtual removals of dependency edges or modules, returning projected Health Score deltas, resolved cycle counts, and the highest-ROI `suggestedFix`.
- **`src/parser/commitHistoryLoader.ts`**:
  - **`fetchGitHubCommitEpochs` & `buildLocalCommitEpochs`**: Maps chronological GitHub commit diffs (or deterministic topological growth epochs) onto `CommitEpoch` snapshots for interactive timeline replay.
- **`src/utils/urlState.ts`**:
  - Encodes and restores `#repo=&mode=&layout=&focus=` URL hash deep-links.

---

## 3. Deterministic 3D Force-Directed Layout & Strata Morphing

- **`src/engine/forceLayout.ts`**:
  - Distributes directory clusters along a flattened golden-angle spiral galaxy so folders form distinct non-overlapping nebulae.
  - Seeds individual file stars deterministically via FNV-1a path hashing inside each folder's initial neighborhood.
  - Runs `110–155` zero-GC typed-array physics iterations combining:
    - Inverse-square 3D node-node repulsion
    - Folder nebula gravitational attraction
    - Hooke dependency edge spring coupling
    - Origin centering and tight `FolderNebula` centroid/bounding-radius recomputation

---

## 4. Custom GLSL Shaders & HDR Post-Processing

| Shader Module | Technique | Purpose |
| :--- | :--- | :--- |
| `src/shaders/cosmicBackdropShader.ts` | Harmonic 3D cloud dome & additive bokeh star points | Deep-space atmosphere and twinkling parallax starfield at low fragment cost |
| `src/shaders/energyBeamShader.ts` | Dual-crossed quadratic Bezier ribbon `BufferGeometry` | Volumetric directional plasma pulses flowing from provider (`0.0`) to importer (`1.0`) |
| `src/shaders/fresnelRimShader.ts` | Instanced Fresnel (`aRimColor`, `aRimIntensity`) + smooth outer feathering | Single-draw-call HDR rim halos around hovered, selected, hotspot, and blast-impacted nodes |

- **Post-Processing (`src/components/galaxy/GalaxyCanvas.tsx`)**:
  - WebGL canvas disables default tone mapping (`THREE.NoToneMapping`) so HDR emissive colors (`> 1.0`) remain unclamped until `@react-three/postprocessing` runs:
    1. `Bloom` (`luminanceThreshold={0.92}`, `mipmapBlur`, `resolutionScale={0.5}`) — extracts selective HDR highlights from active plasma beams and Fresnel rims.
    2. `ToneMapping` (`ToneMappingMode.ACES_FILMIC`) — maps HDR radiance cleanly to sRGB.
    3. `Vignette` — subtle edge framing without muddying HUD contrast.

---

## 5. Spatial Audio Synthesizer

- **`src/audio/spatialAudio.ts`**:
  - Synthesizes all hover chimes, selection pulses, X-Ray mode-shift chords, and camera teleport sweeps via the Web Audio API (`OscillatorNode`, `BiquadFilterNode`, `StereoPannerNode`), stereo-panned to each hovered node's normalized screen X coordinate.
