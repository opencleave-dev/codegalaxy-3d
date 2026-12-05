import { describe, expect, it } from 'vitest'
import { buildSampleCosmosGraph } from '../src/data/sampleCodebases'
import {
  findShortestDependencyPath,
  generateArchitectureMarkdownReport,
} from '../src/parser/architectureInsights'
import { buildRepoGraph } from '../src/parser/dependencyParser'
import type { RawRepoFile } from '../src/types/galaxy'

describe('V2 architectureInsights & strata layout', () => {
  it('detects circular dependencies, core hubs, orphans, and grades repository health', () => {
    const files: RawRepoFile[] = [
      { path: 'src/core/foundation.ts', sizeBytes: 100, content: 'export const base = 1' },
      {
        path: 'src/a.ts',
        sizeBytes: 90,
        content: `import './core/foundation'\nimport './b'\nexport const a = 1`,
      },
      {
        path: 'src/b.ts',
        sizeBytes: 90,
        content: `import './core/foundation'\nimport './a'\nexport const b = 2`,
      },
      {
        path: 'src/app.ts',
        sizeBytes: 90,
        content: `import './core/foundation'\nimport './a'\nexport const app = 3`,
      },
      {
        path: 'src/unused.ts',
        sizeBytes: 60,
        content: `export const deadCode = 42`,
      },
    ]

    const graph = buildRepoGraph(files, { name: 'cycle-demo', source: 'sample' })

    expect(graph.diagnostics.cycles.length).toBe(1)
    expect(graph.diagnostics.cycleNodeIds.has('src/a.ts')).toBe(true)
    expect(graph.diagnostics.cycleNodeIds.has('src/b.ts')).toBe(true)
    expect(graph.diagnostics.cycleEdgeIds.has('src/a.ts->src/b.ts')).toBe(true)
    expect(graph.diagnostics.cycleEdgeIds.has('src/b.ts->src/a.ts')).toBe(true)

    expect(graph.nodeMap['src/core/foundation.ts'].role).toBe('hub')
    expect(graph.nodeMap['src/a.ts'].role).toBe('cycle')
    expect(graph.nodeMap['src/unused.ts'].role).toBe('orphan')
    expect(graph.diagnostics.orphanIds).toContain('src/unused.ts')
    expect(graph.diagnostics.healthScore).toBeLessThan(100)

    // Verify Strata layering puts foundational hubs lower than top-level consumers
    expect(graph.nodeMap['src/core/foundation.ts'].strataPosition[1]).toBeLessThan(
      graph.nodeMap['src/app.ts'].strataPosition[1],
    )
  })

  it('traces shortest dependency path between connected modules and handles disconnected pairs', () => {
    const files: RawRepoFile[] = [
      { path: 'db.ts', sizeBytes: 40, content: 'export const db = {}' },
      { path: 'repo.ts', sizeBytes: 40, content: `import './db'\nexport const repo = 1` },
      { path: 'service.ts', sizeBytes: 40, content: `import './repo'\nexport const svc = 2` },
      { path: 'ui.tsx', sizeBytes: 40, content: `import './service'\nexport const UI = () => null` },
      { path: 'island.ts', sizeBytes: 40, content: 'export const solo = true' },
    ]

    const graph = buildRepoGraph(files, { name: 'path-demo', source: 'sample' })
    const traced = findShortestDependencyPath(graph, 'ui.tsx', 'db.ts')

    expect(traced.found).toBe(true)
    expect(traced.nodePath).toEqual(['ui.tsx', 'service.ts', 'repo.ts', 'db.ts'])
    expect(traced.edgeIds.has('ui.tsx->service.ts')).toBe(true)
    expect(traced.edgeIds.has('repo.ts->db.ts')).toBe(true)

    const missing = findShortestDependencyPath(graph, 'ui.tsx', 'island.ts')
    expect(missing.found).toBe(false)
    expect(missing.nodePath).toEqual([])
  })

  it('generates a Markdown architecture audit report with health grade and tables', () => {
    const files: RawRepoFile[] = [
      { path: 'core.ts', sizeBytes: 80, content: 'export const core = 1' },
      { path: 'ui.tsx', sizeBytes: 80, content: `import './core'\nexport const UI = 2` },
    ]
    const graph = buildRepoGraph(files, { name: 'report-demo', owner: 'acme', source: 'sample' })
    const md = generateArchitectureMarkdownReport(graph)

    expect(md).toContain('# CodeGalaxy 3D — Architecture Audit Report: `acme/report-demo`')
    expect(md).toContain('Architecture Health')
    expect(md).toContain('| Language | Files |')
    expect(md).toContain('`core.ts`')
  })

  it('surfaces cycle, god module, core hubs, and orphan diagnostics in built-in sample cosmos', () => {
    const sample = buildSampleCosmosGraph()
    expect(sample.diagnostics.cycles.length).toBeGreaterThanOrEqual(1)
    expect(sample.diagnostics.cycleNodeIds.has('src/ai/PathfinderAgent.ts')).toBe(true)
    expect(sample.diagnostics.cycleNodeIds.has('src/ai/NavigationMesh.ts')).toBe(true)
    expect(sample.diagnostics.orphanIds).toContain('src/core/DeprecatedBridge.ts')
    expect(sample.diagnostics.coreHubIds).toContain('src/core/EventBus.ts')
    expect(sample.diagnostics.godModuleIds).toContain('src/renderer/PipelineOrchestrator.ts')
  })
})
