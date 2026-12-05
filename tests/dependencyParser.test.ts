import { describe, expect, it } from 'vitest'
import { buildRepoGraph, computeBlastRadius } from '../src/parser/dependencyParser'
import type { RawRepoFile } from '../src/types/galaxy'

const DEMO_META = {
  name: 'test-repo',
  source: 'sample' as const,
}

describe('dependencyParser', () => {
  it('resolves ESM relative, index, alias, and .js->.ts imports', () => {
    const files: RawRepoFile[] = [
      {
        path: 'src/core/bus.ts',
        sizeBytes: 120,
        content: `export const bus = {}\nexport function emitEvent() {}`,
      },
      {
        path: 'src/utils/index.ts',
        sizeBytes: 80,
        content: `export const clamp = (x: number) => x`,
      },
      {
        path: 'src/app.ts',
        sizeBytes: 220,
        content: `
          import { bus } from './core/bus.js'
          import { clamp } from '@/utils'
          export class AppController {}
        `,
      },
    ]

    const graph = buildRepoGraph(files, DEMO_META)
    const appNode = graph.nodeMap['src/app.ts']
    const busNode = graph.nodeMap['src/core/bus.ts']
    const utilsNode = graph.nodeMap['src/utils/index.ts']

    expect(appNode.imports).toContain('src/core/bus.ts')
    expect(appNode.imports).toContain('src/utils/index.ts')
    expect(busNode.importedBy).toContain('src/app.ts')
    expect(utilsNode.importedBy).toContain('src/app.ts')
    expect(busNode.exports).toEqual(['bus', 'emitEvent'])
    expect(appNode.exports).toEqual(['AppController'])
  })

  it('resolves self-package and subpath imports from package.json', () => {
    const files: RawRepoFile[] = [
      {
        path: 'package.json',
        sizeBytes: 60,
        content: JSON.stringify({ name: 'nebula-sdk' }),
      },
      {
        path: 'src/index.ts',
        sizeBytes: 50,
        content: `export * from './store'`,
      },
      {
        path: 'src/store.ts',
        sizeBytes: 90,
        content: `export const createStore = () => ({})`,
      },
      {
        path: 'src/middleware/persist.ts',
        sizeBytes: 90,
        content: `import { createStore } from '../store'\nexport const persist = () => createStore()`,
      },
      {
        path: 'examples/demo.ts',
        sizeBytes: 120,
        content: `
          import { createStore } from 'nebula-sdk'
          import { persist } from 'nebula-sdk/middleware/persist'
          void createStore; void persist
        `,
      },
    ]

    const graph = buildRepoGraph(files, DEMO_META)
    const demo = graph.nodeMap['examples/demo.ts']
    expect(demo.imports).toContain('src/index.ts')
    expect(demo.imports).toContain('src/middleware/persist.ts')
  })

  it('resolves Python, Rust, GLSL #include, and CommonJS require imports', () => {
    const files: RawRepoFile[] = [
      { path: 'pkg/__init__.py', sizeBytes: 10, content: '' },
      { path: 'pkg/auth.py', sizeBytes: 40, content: 'def verify():\n  return True\n' },
      { path: 'pkg/server.py', sizeBytes: 60, content: 'from .auth import verify\n' },
      { path: 'crates/sim/src/math.rs', sizeBytes: 40, content: 'pub fn step() {}\n' },
      { path: 'crates/sim/src/lib.rs', sizeBytes: 50, content: 'mod math;\nuse crate::math;\n' },
      { path: 'shaders/noise.glsl', sizeBytes: 30, content: 'float n() { return 1.0; }\n' },
      { path: 'shaders/sky.frag', sizeBytes: 40, content: '#include "noise.glsl"\n' },
      { path: 'scripts/cli.cjs', sizeBytes: 50, content: `const x = require('../pkg/auth.py')\n` },
    ]

    const graph = buildRepoGraph(files, DEMO_META)
    expect(graph.nodeMap['pkg/server.py'].imports).toContain('pkg/auth.py')
    expect(graph.nodeMap['crates/sim/src/lib.rs'].imports).toContain('crates/sim/src/math.rs')
    expect(graph.nodeMap['shaders/sky.frag'].imports).toContain('shaders/noise.glsl')
    expect(graph.nodeMap['scripts/cli.cjs'].imports).toContain('pkg/auth.py')
  })

  it('computes transitive multi-hop Blast Radius and handles cyclic imports safely', () => {
    const files: RawRepoFile[] = [
      { path: 'a.ts', sizeBytes: 40, content: `import './b'\nexport const a = 1` },
      { path: 'b.ts', sizeBytes: 40, content: `import './a'\nexport const b = 2` },
      { path: 'c.ts', sizeBytes: 40, content: `import './b'\nexport const c = 3` },
      { path: 'd.ts', sizeBytes: 40, content: `import './c'\nexport const d = 4` },
      { path: 'isolated.ts', sizeBytes: 20, content: `export const z = 0` },
    ]

    const graph = buildRepoGraph(files, DEMO_META)
    const blast = computeBlastRadius(graph, 'a.ts')

    expect(blast.downstream.get('b.ts')).toBe(1)
    expect(blast.downstream.get('c.ts')).toBe(2)
    expect(blast.downstream.get('d.ts')).toBe(3)
    expect(blast.downstream.has('isolated.ts')).toBe(false)
    expect(blast.downstream.has('a.ts')).toBe(false)
    expect(blast.upstream.get('b.ts')).toBe(1)
    expect(blast.impactRatio).toBeCloseTo(3 / 4, 5)
  })
})
