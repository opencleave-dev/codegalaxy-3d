# Changelog

All notable changes to **CodeGalaxy 3D** are documented in this file following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [3.1.0] - 2026-12-06

### Added
- **Simulation-Aware Blast Radius**: Virtually severing edges (`Scissors`) or extracting files (`Extract`) now dynamically shrinks `computeBlastRadius` in real time across the 3D cosmos and telemetry bar.
- **Global Simulation Pill**: Displays an active floating teal simulation bar (`Simulating: N severed edge(s) · +pts · Reset`) across every X-Ray mode when refactoring is active.
- **Find-in-File Code Drawer Search**: Added inline code search inside `CodePreviewDrawer` with match counting, `Enter`/`Shift+Enter` jumping, line highlighting, and smooth `scrollIntoView`.
- **Self-Galaxy Deep-Linking (`#repo=self`)**: Share links generated while inspecting `CodeGalaxy 3D (Live Self)` automatically restore the self-inspected codebase on boot.

### Fixed
- **Time-Travel Folder Nebulae**: Folder nebulae and badges in `FolderNebulae.tsx` now stay hidden until at least one member file exists in the active commit epoch and display epoch-accurate visible file counts; pointer events and orbital selection rings also ignore unborn future nodes.

## [3.0.0] - 2026-12-06

### Added
- **Commit Evolution Time-Travel (`T`)**: Interactive timeline scrubber (`TimeTravelScrubber.tsx`) with Play/Pause/Step playback. Fetches real GitHub commit logs & per-commit touched file diffs via `fetchGitHubCommitEpochs`, falling back to topological architectural epochs for local/demo workspaces—highlighting newly born/touched stars and beams in radiant emerald.
- **What-If Refactor & Decoupling Simulator**: Virtual edge-breaking (`Scissors`) and module extraction (`Extract`) inside `CodePreviewDrawer` and the Health Audit explorer (`refactorSimulator.ts`), showing live health score deltas, cycle resolution counts, auto-suggested highest-ROI refactors, and severed ghost beams in 3D.
- **Galaxy Physics & Visuals Lab**: Live HUD sliders for **Cluster Spread** (recomputing 3D force layout dynamically), **HDR Bloom Intensity**, **Star Node Scale**, and **Orbit Speed**.
- **Shareable Deep-Link URL State**: Automatically encodes active GitHub repository, X-Ray mode, layout mode (`cosmos`/`strata`), and selected file into the URL hash (`#repo=...&mode=...&layout=...&focus=...`) with 1-click **Copy Share Link**.

## [2.1.0] - 2026-12-05

### Added
- **Interactive Architecture Audit Explorer**: Collapsible Health X-Ray audit panel listing every circular dependency ring, God Module, and orphan file with one-click teleport and `.md` export.
- **Folder Clusters Filter Tab**: Switch the bottom-left legend between **Languages** and **Folders** to isolate any directory cluster and its cross-folder energy beams in 3D.
- **Strata Layer Guide Labels**: Dynamic height-calibrated **Core Foundations**, **Services & Middleware**, and **Entry & UI Consumers** WebGL stratum badges in Strata View.
- **Disconnected Path Feedback & Accessibility**: Clear feedback banner when two modules have no dependency path, `Esc`/`Enter`/autoFocus in the Trace Path picker, and `aria-modal` / `aria-pressed` / `aria-expanded` attributes.

### Changed
- **Synchronized Strata Beam Morphing**: Bezier energy beam curves now interpolate in lockstep with node positions when toggling between **3D Cosmos** and **Strata View**.
- **Built-In Demo Enrichment**: Added `NavigationMesh.ts` cycle and `DeprecatedBridge.ts` orphan in `Nexus Spatial Engine` so Health X-Ray demonstrates all architectural roles on initial load.

## [2.0.0] - 2026-12-05

### Added
- **Architecture Health X-Ray (`4`)**: Tarjan SCC circular dependency detection, orphan/dead-module scanning, God Module identification, Instability ($I = \text{FanOut} / (\text{FanIn} + \text{FanOut})$) scoring, and `0–100` (`A+..D`) Architecture Health grading.
- **2.5D Dependency Strata Layout (`V`)**: Smooth animated 3D morphing between organic **3D Cosmos** clusters and hierarchical **Dependency Strata** layers (foundational providers at the base, consumers at the summit).
- **Interactive Shortest-Path Tracer**: Pick any two files via **Trace Path** in the Code Preview Drawer to highlight the shortest directed/undirected dependency chain in 3D gold plasma beams.
- **One-Click Exports**: Export high-res **3D PNG Snapshots** directly from the post-processed WebGL buffer or download a complete **Markdown Architecture Audit Report (`.md`)**.
- **Atmospheric Depth & Dual Telemetry Rings**: Added subtle exponential cosmic depth fog (`fogExp2`), dual counter-rotating orbital target rings, and animated Blast Radius shockwave pulses.

## [1.1.0] - 2026-12-05

### Added
- **Enterprise Engineering & Governance**: Added GitHub Actions CI (`typecheck`, `oxlint --deny-warnings`, `vitest`, `vite build`), GitHub Pages workflow, Dependabot config, Issue/PR templates, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, and `docs/ARCHITECTURE.md`.
- **Automated Test Suite**: Added Vitest suites covering `dependencyParser`, `computeBlastRadius`, `runForceLayout`, `parseGitHubUrl`, language detection, and formatting utilities (`tests/*.test.ts`).
- **Self-Package & Subpath Resolution**: Resolved `package.json` self-imports (e.g. `zustand`, `zustand/middleware`) and same-directory `#include` headers in `dependencyParser.ts`.
- **X-Ray Drawer Insights**: Added `Exported API` symbol extraction and multi-hop `L2+` **Transitive Cascade** chips to `CodePreviewDrawer.tsx`.
- **Hub Labels & Shortcuts**: Added toggleable 3D file hub labels (`L`), X-Ray hotkeys (`1` / `2` / `3`), `Space` orbit toggle, and a `?` shortcuts popover.

### Changed
- **Instanced Fresnel Pipeline**: Consolidated per-node Fresnel highlights into a single `InstancedMesh` shader pass with `InstancedBufferAttribute`s (`aRimColor`, `aRimIntensity`) and eliminated idle per-frame matrix uploads.
- **Fast Harmonic Nebula Backdrop**: Replaced per-pixel 3D hash FBM sky dome math with a smooth harmonic cloud shader and capped starfield count to `1,800` crisp stars.
- **Bundle Code Splitting**: Replaced full `highlight.js` with `highlight.js/lib/core` (26 languages, shrinking highlight bundle from `920 kB` to `130 kB`) and configured Rolldown vendor chunks (`three-core`, `r3f-post`, `highlight-vendor`, `ui-vendor`).

### Fixed
- Fixed `@/` and `~/` alias resolution inside `resolveImportTarget` when importing from nested directories.
- Fixed same-directory GLSL/C `#include "file.glsl"` resolution.
- Resolved all React Compiler immutability and `setState`-in-effect warnings so `oxlint --deny-warnings` exits cleanly with zero warnings.

## [1.0.0] - 2026-12-05

### Added
- Initial public release of **CodeGalaxy 3D**:
  - Instant GitHub REST API repository loader + File System Access API drag-and-drop local folder loader.
  - Deterministic 3D force-directed graph layout with glowing folder nebulae, PBR-shaded file nodes, and animated curved Bezier plasma energy beams.
  - Custom GLSL shaders for cosmic backdrop/starfield, energy beams, and Fresnel rim-lighting, paired with HDR selective bloom and ACES Filmic tone mapping.
  - Developer X-Ray modes (**Cosmos**, **Blast Radius**, **Complexity Heatmap**), `Cmd+K` **Search & Teleport**, **Live Code Preview** drawer, and Web Audio API spatial sound synthesizer.
