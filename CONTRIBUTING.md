# Contributing to CodeGalaxy 3D

Thank you for your interest in contributing to **CodeGalaxy 3D**. Every contribution—from new language dependency parsers and GLSL shader effects to UX refinements and documentation—is welcome.

---

## Development Setup

```bash
git clone https://github.com/opencleave-dev/codegalaxy-3d.git
cd codegalaxy-3d
npm install
npm run dev
```

Recommended environment: **Node.js 20 LTS or 22+** and a WebGL2-capable browser.

---

## Quality Gates

Before opening a pull request, verify that the entire automated check pipeline passes locally:

```bash
npm run check
```

This executes four gates in sequence:
1. `npm run typecheck` — Strict TypeScript checking (`tsc -b` across `tsconfig.app.json`, `tsconfig.node.json`, and `tsconfig.test.json`).
2. `npm run lint` — `oxlint --deny-warnings` enforcing zero errors and zero React Compiler / TypeScript warnings.
3. `npm test` — Vitest unit and integration suite under `tests/`.
4. `vite build` — Code-split production bundle verification.

---

## Project Conventions

### Commit Messages
We follow [Conventional Commits](https://www.conventionalcommits.org/):
- `feat(parser): add Go module import resolution`
- `fix(shaders): guard pow base against zero in Fresnel fragment`
- `perf(galaxy): reduce instanced draw calls for hub overlays`
- `docs(architecture): document blast radius BFS algorithm`

### Adding a New Language Parser
1. Register the file extension, Highlight.js language ID, and cosmic node color in `src/utils/languages.ts`.
2. Register the corresponding `highlight.js/lib/languages/<lang>` module in `src/utils/highlighter.ts`.
3. Add import specifier extraction and resolution rules in `src/parser/dependencyParser.ts`.
4. Add targeted test coverage in `tests/dependencyParser.test.ts` and `tests/languagesAndFormat.test.ts`.

### Shader & WebGL Guidelines
- Guard `pow(max(val, 0.0001), power)` in all GLSL shaders to avoid `NaN` propagation into HDR Bloom passes.
- Dispose all dynamically created `BufferGeometry`, `Material`, and `CanvasTexture` instances inside React `useEffect` cleanup hooks.
- Keep mutable Three.js buffers and shader uniform objects in `useRef` rather than mutating `useMemo` outputs directly.

---

## Pull Request Process

1. Fork the repository and create a feature branch from `main`.
2. Ensure `npm run check` passes with zero errors or warnings.
3. Visually verify 3D rendering, HDR bloom balance, and console cleanliness in the browser for UI or WebGL changes.
4. Fill out `.github/PULL_REQUEST_TEMPLATE.md` with screenshots when modifying shaders or HUD layouts.
