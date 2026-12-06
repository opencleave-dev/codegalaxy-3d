import type {
  DependencyEdge,
  FileNode,
  RefactorSimulation,
  RefactorSuggestion,
  RepoGraph,
} from '../types/galaxy'
import { analyzeArchitecture } from './architectureInsights'

function cloneForSimulation(
  nodes: FileNode[],
  edges: DependencyEdge[],
  brokenEdgeIds: Set<string>,
  removedNodeIds: Set<string>,
): { simNodes: FileNode[]; simEdges: DependencyEdge[] } {
  const simEdges = edges.filter(
    (e) =>
      !brokenEdgeIds.has(e.id) &&
      !removedNodeIds.has(e.source) &&
      !removedNodeIds.has(e.target),
  )

  const outByNode = new Map<string, string[]>()
  const inByNode = new Map<string, string[]>()
  for (const n of nodes) {
    if (removedNodeIds.has(n.id)) continue
    outByNode.set(n.id, [])
    inByNode.set(n.id, [])
  }
  for (const e of simEdges) {
    outByNode.get(e.source)?.push(e.target)
    inByNode.get(e.target)?.push(e.source)
  }

  const simNodes: FileNode[] = nodes
    .filter((n) => !removedNodeIds.has(n.id))
    .map((n) => ({
      ...n,
      imports: outByNode.get(n.id) ?? [],
      importedBy: inByNode.get(n.id) ?? [],
    }))

  return { simNodes, simEdges }
}

/**
 * Evaluates a "What-If" architectural refactoring scenario by virtually severing
 * dependency edges or extracting/removing modules without mutating the source graph.
 */
export function runRefactorSimulation(
  graph: RepoGraph,
  brokenEdgeIds: Set<string>,
  removedNodeIds: Set<string>,
): RefactorSimulation {
  const base = graph.diagnostics
  const active = brokenEdgeIds.size > 0 || removedNodeIds.size > 0

  const { simNodes, simEdges } = cloneForSimulation(
    graph.nodes,
    graph.edges,
    brokenEdgeIds,
    removedNodeIds,
  )
  const projectedDiagnostics = active ? analyzeArchitecture(simNodes, simEdges) : base

  // Find highest-ROI candidate edge to break next (prioritize remaining cycle edges, then god modules)
  let suggestedFix: RefactorSuggestion | null = null
  const candidateEdgeIds: string[] = []
  for (const eid of projectedDiagnostics.cycleEdgeIds) {
    if (!brokenEdgeIds.has(eid)) candidateEdgeIds.push(eid)
  }
  if (candidateEdgeIds.length === 0) {
    for (const e of simEdges) {
      if (projectedDiagnostics.godModuleIds.includes(e.source)) {
        candidateEdgeIds.push(e.id)
      }
    }
  }

  let bestScore = projectedDiagnostics.healthScore
  for (const candId of candidateEdgeIds.slice(0, 14)) {
    const nextBroken = new Set(brokenEdgeIds)
    nextBroken.add(candId)
    const trial = cloneForSimulation(graph.nodes, graph.edges, nextBroken, removedNodeIds)
    const trialDiag = analyzeArchitecture(trial.simNodes, trial.simEdges)
    const gain = trialDiag.healthScore - projectedDiagnostics.healthScore
    if (
      trialDiag.healthScore > bestScore ||
      (trialDiag.cycles.length < projectedDiagnostics.cycles.length && !suggestedFix)
    ) {
      bestScore = trialDiag.healthScore
      const edgeObj = graph.edges.find((e) => e.id === candId)
      if (edgeObj) {
        const isCycle = projectedDiagnostics.cycleEdgeIds.has(candId)
        suggestedFix = {
          edgeId: candId,
          sourceName: edgeObj.source.split('/').pop() ?? edgeObj.source,
          targetName: edgeObj.target.split('/').pop() ?? edgeObj.target,
          reason: isCycle ? 'Breaks circular dependency cycle' : 'Decouples God Module fan-out',
          healthGain: Math.max(0, gain),
        }
      }
    }
  }

  return {
    active,
    brokenEdgeIds,
    removedNodeIds,
    projectedDiagnostics,
    healthDelta: projectedDiagnostics.healthScore - base.healthScore,
    cyclesResolved: Math.max(0, base.cycles.length - projectedDiagnostics.cycles.length),
    suggestedFix,
  }
}
