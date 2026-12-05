import { describe, expect, it } from 'vitest'
import { runForceLayout } from '../src/engine/forceLayout'
import { buildRepoGraph } from '../src/parser/dependencyParser'
import type { RawRepoFile } from '../src/types/galaxy'

describe('forceLayout', () => {
  it('produces deterministic, finite, origin-centered 3D positions and nebula bounds', () => {
    const files: RawRepoFile[] = [
      { path: 'src/core/a.ts', sizeBytes: 100, content: `export const a = 1` },
      { path: 'src/core/b.ts', sizeBytes: 120, content: `import './a'\nexport const b = 2` },
      { path: 'src/ui/c.tsx', sizeBytes: 150, content: `import '../core/b'\nexport const c = 3` },
      { path: 'server/api.py', sizeBytes: 90, content: `def run(): pass` },
    ]

    const g1 = buildRepoGraph(files, { name: 'g1', source: 'sample' })
    const g2 = buildRepoGraph(files, { name: 'g2', source: 'sample' })

    expect(g1.nodes.length).toBe(4)
    for (let i = 0; i < g1.nodes.length; i++) {
      expect(g1.nodes[i].position).toEqual(g2.nodes[i].position)
      for (const coord of g1.nodes[i].position) {
        expect(Number.isFinite(coord)).toBe(true)
      }
    }

    const meanX = g1.nodes.reduce((s, n) => s + n.position[0], 0) / g1.nodes.length
    const meanY = g1.nodes.reduce((s, n) => s + n.position[1], 0) / g1.nodes.length
    const meanZ = g1.nodes.reduce((s, n) => s + n.position[2], 0) / g1.nodes.length
    expect(Math.abs(meanX)).toBeLessThan(1e-4)
    expect(Math.abs(meanY)).toBeLessThan(1e-4)
    expect(Math.abs(meanZ)).toBeLessThan(1e-4)

    for (const folder of g1.folders) {
      expect(folder.radius).toBeGreaterThanOrEqual(2.4)
      for (const c of folder.center) {
        expect(Number.isFinite(c)).toBe(true)
      }
    }
  })

  it('handles empty node lists gracefully', () => {
    expect(() => runForceLayout([], [], [])).not.toThrow()
  })
})
