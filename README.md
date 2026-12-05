<div align="center">

# CodeGalaxy 3D

**Explore any GitHub repository or local codebase as a living, interactive 3D cosmos.**

[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg?style=flat-square)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F-818cf8?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

Paste any public GitHub repository URL or drag-and-drop a local project folder straight into your browser to transform files, folders, and import graphs into a 60 FPS GPU-accelerated 3D universe with Developer X-Ray diagnostics.

</div>

---

## Quickstart

```bash
git clone https://github.com/opencleave-dev/codegalaxy-3d.git
cd codegalaxy-3d
npm install && npm run dev
```

Open `http://localhost:5173` in your browser. Zero backend required — everything runs client-side in WebGL2.

---

## Core Features

### 1. Instant Zero-Backend Repo Visualization
- **Public GitHub Repositories**: Paste any URL (`https://github.com/owner/repo`, `/tree/branch`, or `owner/repo` shorthand) to fetch the file tree via the GitHub REST API and stream raw source code concurrently for AST/import parsing. Optional in-memory Personal Access Token support expands API limits from 60 to 5,000 req/hr.
- **Local Folder Drag & Drop**: Drop any local project directory directly onto the canvas (or click **Open Folder**) powered by the **File System Access API** (`getAsFileSystemHandle` / `showDirectoryPicker` with `webkitGetAsEntry` fallback). Source files never leave your machine.
- **Instant Built-in Galaxies**: Boot straight into **Nexus Spatial Engine** (multi-language TS, TSX, GLSL, Rust, and Python cosmos) or switch to **CodeGalaxy 3D (Live Self)** to inspect this application's own live source architecture.

### 2. Living 3D Force-Directed Cosmos
- **Gravitational Folder Nebulae**: Directories form luminous translucent nebula clusters with custom radial gas shaders, orbital equatorial rings, and crisp WebGL billboard badges.
- **PBR-Shaded File Stars**: Files render via GPU-instanced `MeshPhysicalMaterial` spheres scaled logarithmically by lines of code and color-coded by programming language.
- **Animated Plasma Energy Beams**: Cross-file `import`, `require`, `#include`, and Python/Rust module dependencies render as batched curved Bezier ribbons driven by a custom GLSL shader showing directional data flow.

### 3. Developer X-Ray Modes
- **Dependency Blast Radius**: Click any file star to highlight every downstream module that transitively breaks if its contract changes (crimson/amber shockwave beams) alongside its upstream dependencies (cyan), with multi-hop `L1 / L2+` cascade impact chips.
- **Complexity Heatmap**: Recolors the entire cosmos along a thermal spectrum based on LOC, control-flow branching, and coupling — pulsing HDR crimson-magenta on critical architectural hotspots.
- **Live Code Preview Drawer**: Inspect syntax-highlighted source code with line numbers, LOC/byte metrics, complexity classification, exported API symbols, and clickable `Imports` / `Direct Dependents` / `Transitive Cascade` navigation chips.
- **Search & Teleport (`⌘K` / `/`)**: Fuzzy-search across files, folders, and languages and trigger a smooth critically-damped camera fly-to straight to the target node.

### 4. Beast-Level Graphics & Spatial Audio
- **Three Custom GLSL Shaders**: Procedural 3D FBM deep-space nebula sky dome + twinkling spectral starfield, directional animated energy beams, and view-dependent Fresnel rim-lighting shells on hovered, selected, and impacted nodes.
- **HDR Selective Bloom & ACES Filmic Pipeline**: Post-processing `EffectComposer` with `luminanceThreshold={1.0}` `mipmapBlur` Bloom, ACES Filmic tone mapping, and subtle cinematic vignette.
- **Synthesized Web Audio Engine**: Zero-asset Web Audio API synthesizer producing stereo-panned hover chimes, selection pulses, mode-shift chords, and camera teleport sweeps (with instant HUD mute toggle).

---

## Architecture Overview

```text
src/
├── parser/
│   ├── dependencyParser.ts   # Multi-language import/require/#include resolver, complexity scoring & BFS Blast Radius
│   ├── githubLoader.ts       # GitHub REST API tree indexer + concurrent raw source fetcher
│   └── localFolderLoader.ts  # File System Access API drag-and-drop & directory picker
├── engine/
│   └── forceLayout.ts        # Deterministic 3D force-directed simulation with folder nebula anchors
├── shaders/
│   ├── cosmicBackdropShader.ts  # Procedural 3D FBM nebula dome & twinkling bokeh starfield GLSL
│   ├── energyBeamShader.ts      # Batched Bezier ribbon plasma flow GLSL
│   └── fresnelRimShader.ts      # Fresnel rim-lighting aura & volumetric folder nebula shell GLSL
├── audio/
│   └── spatialAudio.ts       # Pure Web Audio API stereo-panned synthesizer
└── components/
    ├── galaxy/               # R3F Canvas, PostProcessing, InstancedMesh nodes, Nebulae & Beams
    └── hud/                  # Framer Motion glassmorphism HUD, X-Ray Dock, Search & Code Drawer
```

---

## Controls & Shortcuts

| Shortcut / Action | Behavior |
| :--- | :--- |
| `Left Drag` | Orbit around the 3D galaxy |
| `Right Drag` | Pan camera across clusters |
| `Scroll` | Smoothly zoom in and out |
| `Click Node` | Select star, trigger Fresnel halo & open Live Code Preview |
| `⌘K` / `Ctrl+K` or `/` | Open **Search & Teleport** palette |
| `1` · `2` · `3` | Switch between **Cosmos**, **Blast Radius**, and **Complexity Heatmap** |
| `L` | Toggle selective file star labels |
| `Space` | Pause or resume cinematic Auto-Orbit |
| `Esc` | Close modal or clear active selection |

---

## Tech Stack

- **Core**: React 19, TypeScript, Vite
- **3D & Shaders**: Three.js, React Three Fiber (`@react-three/fiber`), `@react-three/drei`, `@react-three/postprocessing`, custom GLSL shaders
- **UI & Motion**: Tailwind CSS v4, Framer Motion, Lucide Icons, Highlight.js

---

## License

Released under the [MIT License](./LICENSE).
