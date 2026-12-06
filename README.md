<div align="center">

# CodeGalaxy 3D

**Explore any GitHub repository or local codebase as a living, interactive 3D cosmos.**

[![CI](https://github.com/opencleave-dev/codegalaxy-3d/actions/workflows/ci.yml/badge.svg)](https://github.com/opencleave-dev/codegalaxy-3d/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg?style=flat-square)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F-818cf8?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

Paste any public GitHub repository URL or drag-and-drop a local project folder straight into your browser to transform files, folders, and import graphs into an interactive WebGL2 3D universe with Developer X-Ray diagnostics.

[Architecture Spec](./docs/ARCHITECTURE.md) · [Contributing](./CONTRIBUTING.md) · [Security Policy](./SECURITY.md) · [Changelog](./CHANGELOG.md)

</div>

---

## Quickstart

```bash
git clone https://github.com/opencleave-dev/codegalaxy-3d.git
cd codegalaxy-3d
npm install && npm run dev
```

Open `http://localhost:5173` in any WebGL2-enabled desktop browser. Zero backend required — ingestion, AST/import resolution, force layout, and Web Audio synthesis run 100% client-side.

---

## Core Capabilities

### 1. Instant Zero-Backend Repo Visualization
- **Public GitHub Repositories**: Paste any URL (`https://github.com/owner/repo`, `/tree/branch`, or `owner/repo` shorthand) to index the file tree via the GitHub REST API and stream source contents concurrently via `raw.githubusercontent.com`. Optional in-memory Personal Access Token support lifts the rate limit from 60 to 5,000 req/hr.
- **Local Folder Drag & Drop**: Drop any local project directory directly onto the viewport (or click **Open Folder**) powered by the **File System Access API** (`getAsFileSystemHandle` / `showDirectoryPicker` with `webkitGetAsEntry` fallback). Source files never leave your machine.
- **Instant Built-In Galaxies**: Boot directly into **Nexus Spatial Engine** (multi-language TS, TSX, GLSL, Rust, and Python architecture) or inspect **CodeGalaxy 3D (Live Self)** alongside one-click public GitHub presets.

### 2. Living 3D Force-Directed Cosmos
- **Gravitational Folder Nebulae**: Directories coalesce into translucent nebula clouds with custom radial gas shaders, equatorial orbital rings, and crisp WebGL billboard badges.
- **PBR-Shaded File Stars**: Files render as GPU-instanced `MeshPhysicalMaterial` spheres scaled logarithmically by lines of code and color-coded by language.
- **Animated Plasma Energy Beams**: Cross-file `import`, `require`, `#include`, Python, Rust, and `package.json` self-package dependencies render as batched curved Bezier ribbons driven by a custom GLSL shader showing directional data flow.

### 3. Developer X-Ray, Simulation & Time-Travel (V3)
- **Dependency Blast Radius (`2`)**: Click any file star to illuminate every downstream module that transitively breaks if its contract changes (crimson/amber shockwave beams + expanding shockwave ring) alongside upstream dependencies (cyan) and multi-hop `L1 / L2+` cascade impact chips.
- **Complexity Heatmap (`3`)**: Recolors the cosmos along a thermal spectrum based on LOC, control-flow branching, and coupling — pulsing HDR crimson-magenta on architectural hotspots.
- **Architecture Health & What-If Refactor Simulator (`4`)**: Runs Tarjan cycle detection, orphan/dead-code scanning, God Module classification, and `0–100` (`A+..D`) health grading. Virtually sever import edges or extract modules to preview projected health score improvements and auto-suggested fixes in real time.
- **Commit Evolution Time-Travel (`T`)**: Scrub or play through commit milestones—fetching GitHub commit logs or topological build stages—watching files and dependency beams ignite in emerald as the architecture evolves.
- **3D Cosmos ↔ Dependency Strata (`V`)**: Smoothly morph the entire graph (and Bezier beams) between organic directory nebulae and hierarchical architectural layers.
- **Galaxy Lab & Shareable Deep-Links**: Tune cluster spread, HDR bloom intensity, star scale, and orbit speed live; copy shareable URLs encoding repo, X-Ray mode, layout, and selected module; or export 3D PNG snapshots and Markdown audit reports.
- **Trace Path & Live Code Drawer**: Pick any second module from **Trace Path** to highlight the shortest 3D dependency chain in gold plasma beams, inspect **Exported API** symbols, Instability ($I$), and syntax-highlighted source code.
- **Search & Teleport (`⌘K` / `/`)**: Fuzzy-search across files, folders, and languages and fly the camera smoothly straight to the target node.

### 4. Custom GLSL Shaders, HDR Selective Bloom & Spatial Audio
- **Three Custom GLSL Shaders**: Harmonic deep-space nebula backdrop & twinkling spectral starfield, directional flowing energy beams, and single-draw-call instanced Fresnel rim-lighting with smooth outer feathering.
- **HDR Selective Bloom & ACES Filmic Tone Mapping**: Post-processing `EffectComposer` with `luminanceThreshold={0.92}` `mipmapBlur` Bloom, ACES Filmic tone mapping, and subtle vignette framing.
- **Synthesized Web Audio Engine**: Zero-asset Web Audio API synthesizer producing stereo-panned hover chimes, selection pulses, mode-shift chords, and camera teleport sweeps (with HUD mute toggle).

---

## Controls & Shortcuts

| Shortcut / Action | Behavior |
| :--- | :--- |
| `Left Drag` | Orbit around the 3D galaxy |
| `Right Drag` | Pan camera across clusters |
| `Scroll` | Smoothly zoom in and out |
| `Click Node` | Select star, trigger Fresnel halo & open Live Code Preview |
| `⌘K` / `Ctrl+K` or `/` | Open **Search & Teleport** palette |
| `1` · `2` · `3` · `4` | Switch between **Cosmos**, **Blast Radius**, **Complexity**, and **Architecture Health** |
| `V` | Morph between **3D Cosmos** and **Dependency Strata** layouts |
| `T` | Open / exit **Commit Evolution Time-Travel** scrubber |
| `L` | Toggle selective file star hub labels |
| `Space` | Pause or resume cinematic Auto-Orbit |
| `Esc` | Close modal or clear active selection |

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server with HMR |
| `npm run check` | Run full CI gate: `typecheck` + `lint` + `test` + `build` |
| `npm run typecheck` | Run strict TypeScript project-reference check (`tsc -b`) |
| `npm run lint` | Run `oxlint --deny-warnings` across source and test files |
| `npm test` | Run Vitest unit & integration test suite (`tests/*.test.ts`) |
| `npm run build` | Compile code-split production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

---

## Browser Compatibility

| Feature | Chrome / Edge 102+ | Firefox | Safari |
| :--- | :--- | :--- | :--- |
| WebGL2 3D Cosmos & GLSL Shaders | Full | Full | Full |
| Public GitHub Repo Fetching | Full | Full | Full |
| Folder Drag & Drop | File System Access API | `webkitGetAsEntry` fallback | `webkitGetAsEntry` fallback |
| Folder Picker Button | `showDirectoryPicker` | `<input webkitdirectory>` fallback | `<input webkitdirectory>` fallback |

---

## Architecture & Governance

- [Architecture Specification](./docs/ARCHITECTURE.md) — Data pipeline, force simulation math, GLSL shader passes, and BFS Blast Radius design
- [Contributing Guide](./CONTRIBUTING.md) — Setup, commit conventions, parser extensions, and shader rules
- [Security Policy](./SECURITY.md) — Client-side privacy model and vulnerability disclosure process
- [Code of Conduct](./CODE_OF_CONDUCT.md) — Contributor Covenant v2.1
- [Changelog](./CHANGELOG.md) — Release notes and SemVer history
- [MIT License](./LICENSE)
