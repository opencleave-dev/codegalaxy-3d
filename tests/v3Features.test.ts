import { describe, expect, it } from 'vitest'
import { buildSampleCosmosGraph } from '../src/data/sampleCodebases'
import { recomputeGraphLayout } from '../src/engine/forceLayout'
import { buildLocalCommitEpochs, fetchGitHubCommitEpochs } from '../src/parser/commitHistoryLoader'
import { computeBlastRadius } from '../src/parser/dependencyParser'
import { runRefactorSimulation } from '../src/parser/refactorSimulator'
import { parseUrlHashState, serializeUrlHashState } from '../src/utils/urlState'

describe('V3 refactorSimulator, commitHistory, layout tuning & urlState', () => {
  it('simulates breaking a circular edge and recommends highest-ROI refactor', () => {
    const graph = buildSampleCosmosGraph()
    const baseSim = runRefactorSimulation(graph, new Set(), new Set())

    expect(baseSim.active).toBe(false)
    expect(baseSim.projectedDiagnostics.cycles.length).toBeGreaterThanOrEqual(1)
    expect(baseSim.suggestedFix).not.toBeNull()

    const edgeToBreak = baseSim.suggestedFix!.edgeId
    const afterSim = runRefactorSimulation(graph, new Set([edgeToBreak]), new Set())

    expect(afterSim.active).toBe(true)
    expect(afterSim.cyclesResolved).toBeGreaterThanOrEqual(1)
    expect(afterSim.projectedDiagnostics.cycles.length).toBeLessThan(
      baseSim.projectedDiagnostics.cycles.length,
    )
    expect(afterSim.healthDelta).toBeGreaterThan(0)
  })

  it('simulates removing/extracting a node without mutating the source graph', () => {
    const graph = buildSampleCosmosGraph()
    const origNodeCount = graph.nodes.length
    const sim = runRefactorSimulation(
      graph,
      new Set(),
      new Set(['src/renderer/PipelineOrchestrator.ts']),
    )

    expect(sim.active).toBe(true)
    expect(sim.projectedDiagnostics.godModuleIds).not.toContain('src/renderer/PipelineOrchestrator.ts')
    expect(graph.nodes.length).toBe(origNodeCount)
  })

  it('builds chronological commit evolution epochs culminating in full codebase', () => {
    const graph = buildSampleCosmosGraph()
    const epochs = buildLocalCommitEpochs(graph)

    expect(epochs.length).toBe(5)
    expect(epochs[0].visibleNodeIds.size).toBeGreaterThan(0)
    expect(epochs[0].visibleNodeIds.size).toBeLessThan(graph.nodes.length)
    expect(epochs[epochs.length - 1].visibleNodeIds.size).toBe(graph.nodes.length)
    expect(epochs[epochs.length - 1].shortSha).toBe('HEAD')
  })

  it('recomputes layout spread cleanly when tuning clusterSpread', () => {
    const graph = buildSampleCosmosGraph()
    const compact = recomputeGraphLayout(graph, 0.65)
    const expanded = recomputeGraphLayout(graph, 1.55)

    const avgRadius = (g: typeof graph) =>
      g.nodes.reduce((sum, n) => sum + Math.hypot(...n.position), 0) / g.nodes.length

    expect(avgRadius(expanded)).toBeGreaterThan(avgRadius(compact))
  })

  it('serializes and parses shareable deep-link URL hash states safely', () => {
    const hash = serializeUrlHashState({
      repo: 'pmndrs/zustand',
      mode: 'health',
      layout: 'strata',
      focus: 'src/vanilla.ts',
    })
    const parsed = parseUrlHashState(hash)

    expect(parsed).toEqual({
      repo: 'pmndrs/zustand',
      mode: 'health',
      layout: 'strata',
      focus: 'src/vanilla.ts',
    })

    expect(parseUrlHashState('#mode=invalid&layout=bogus')).toEqual({})
    expect(parseUrlHashState('#repo=self&mode=blast')).toEqual({ repo: 'self', mode: 'blast' })
  })

  it('recomputes Blast Radius accurately when edges or modules are virtually severed', async () => {
    const graph = buildSampleCosmosGraph()
    const baseBlast = computeBlastRadius(graph, 'src/core/EventBus.ts')
    expect(baseBlast.downstream.size).toBeGreaterThan(5)

    // Sever ConfigStore -> EventBus and extract PipelineOrchestrator
    const simBlast = computeBlastRadius(graph, 'src/core/EventBus.ts', {
      brokenEdgeIds: new Set(['src/core/ConfigStore.ts->src/core/EventBus.ts']),
      removedNodeIds: new Set(['src/renderer/PipelineOrchestrator.ts']),
    })

    expect(simBlast.downstream.size).toBeLessThan(baseBlast.downstream.size)
    expect(simBlast.downstream.has('src/renderer/PipelineOrchestrator.ts')).toBe(false)

    // Non-GitHub graph gracefully resolves fallback epochs via fetchGitHubCommitEpochs
    const fallbackEpochs = await fetchGitHubCommitEpochs(graph)
    expect(fallbackEpochs.length).toBe(5)
    expect(fallbackEpochs[0].isRealGitHub).toBe(false)
  })
})
