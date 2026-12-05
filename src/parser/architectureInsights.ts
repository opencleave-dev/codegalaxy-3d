import type {
  ArchitecturalRole,
  ArchitectureDiagnostics,
  DependencyEdge,
  DependencyPathResult,
  FileNode,
  RepoGraph,
} from '../types/galaxy'

const ENTRY_OR_CONFIG_NAMES = new Set([
  'main.ts',
  'main.tsx',
  'index.ts',
  'index.tsx',
  'index.html',
  'app.tsx',
  'app.ts',
  'app.py',
  'lib.rs',
  'main.rs',
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'vitest.config.ts',
  'readme.md',
  'license',
  'dockerfile',
])

function isLikelyConfigOrEntry(node: FileNode): boolean {
  const lower = node.name.toLowerCase()
  if (ENTRY_OR_CONFIG_NAMES.has(lower)) return true
  if (
    lower.endsWith('.md') ||
    lower.endsWith('.json') ||
    lower.endsWith('.yml') ||
    lower.endsWith('.yaml') ||
    lower.endsWith('.css') ||
    lower.includes('.test.') ||
    lower.includes('.spec.')
  ) {
    return true
  }
  return false
}

/**
 * Finds Strongly Connected Components with Tarjan's algorithm (O(V + E)),
 * returning unique elementary cycle rings + all participating nodes and edges.
 */
export function detectDependencyCycles(
  nodes: FileNode[],
  edges: DependencyEdge[],
): {
  cycles: string[][]
  cycleNodeIds: Set<string>
  cycleEdgeIds: Set<string>
} {
  const adj = new Map<string, string[]>()
  for (const n of nodes) adj.set(n.id, [])
  for (const e of edges) {
    if (e.source !== e.target && adj.has(e.source) && adj.has(e.target)) {
      adj.get(e.source)!.push(e.target)
    }
  }

  let index = 0
  const indices = new Map<string, number>()
  const lowlink = new Map<string, number>()
  const onStack = new Set<string>()
  const stack: string[] = []
  const sccs: string[][] = []

  function strongConnect(v: string): void {
    indices.set(v, index)
    lowlink.set(v, index)
    index++
    stack.push(v)
    onStack.add(v)

    for (const w of adj.get(v) ?? []) {
      if (!indices.has(w)) {
        strongConnect(w)
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!))
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, indices.get(w)!))
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const scc: string[] = []
      while (true) {
        const w = stack.pop()!
        onStack.delete(w)
        scc.push(w)
        if (w === v) break
      }
      if (scc.length > 1) {
        sccs.push(scc)
      }
    }
  }

  for (const n of nodes) {
    if (!indices.has(n.id)) {
      strongConnect(n.id)
    }
  }

  const cycleNodeIds = new Set<string>()
  for (const scc of sccs) {
    for (const id of scc) cycleNodeIds.add(id)
  }

  const cycleEdgeIds = new Set<string>()
  for (const e of edges) {
    if (cycleNodeIds.has(e.source) && cycleNodeIds.has(e.target)) {
      // Confirm same SCC membership
      for (const scc of sccs) {
        if (scc.includes(e.source) && scc.includes(e.target)) {
          cycleEdgeIds.add(e.id)
          break
        }
      }
    }
  }

  return {
    cycles: sccs.slice(0, 12),
    cycleNodeIds,
    cycleEdgeIds,
  }
}

/**
 * Evaluates architectural health, instability, hub concentration, god modules, and orphans,
 * mutating each node's `instability`, `inCycle`, and `role` cleanly.
 */
export function analyzeArchitecture(
  nodes: FileNode[],
  edges: DependencyEdge[],
): ArchitectureDiagnostics {
  const { cycles, cycleNodeIds, cycleEdgeIds } = detectDependencyCycles(nodes, edges)

  const orphanIds: string[] = []
  const godModuleIds: string[] = []
  const coreHubIds: string[] = []
  let instabilitySum = 0

  for (const node of nodes) {
    const fanIn = node.importedBy.length
    const fanOut = node.imports.length
    const total = fanIn + fanOut
    const instability = total > 0 ? fanOut / total : 0.5
    node.instability = Math.round(instability * 100) / 100
    node.inCycle = cycleNodeIds.has(node.id)
    instabilitySum += instability

    let role: ArchitecturalRole = 'standard'
    if (node.inCycle) {
      role = 'cycle'
    } else if (node.complexity >= 0.72 && fanOut >= 4) {
      role = 'god'
      godModuleIds.push(node.id)
    } else if (fanIn >= 3 && instability <= 0.4) {
      role = 'hub'
      coreHubIds.push(node.id)
    } else if (fanIn === 0 && fanOut === 0 && !isLikelyConfigOrEntry(node)) {
      role = 'orphan'
      orphanIds.push(node.id)
    } else if (fanIn === 0 && fanOut > 0) {
      role = 'leaf'
    }
    node.role = role
  }

  const n = Math.max(1, nodes.length)
  const avgInstability = Math.round((instabilitySum / n) * 100) / 100
  const couplingRatio = Math.round((edges.length / n) * 100) / 100

  // Score calculation out of 100 with transparent, realistic penalties
  let score = 100
  score -= Math.min(28, cycles.length * 9)
  score -= Math.min(20, godModuleIds.length * 6)
  score -= Math.min(14, (orphanIds.length / n) * 28)
  score -= Math.max(0, (couplingRatio - 2.6) * 5)

  const clampedScore = Math.max(25, Math.min(100, Math.round(score)))
  const grade: ArchitectureDiagnostics['grade'] =
    clampedScore >= 93
      ? 'A+'
      : clampedScore >= 84
        ? 'A'
        : clampedScore >= 72
          ? 'B'
          : clampedScore >= 58
            ? 'C'
            : 'D'

  return {
    healthScore: clampedScore,
    grade,
    cycles,
    cycleNodeIds,
    cycleEdgeIds,
    orphanIds,
    godModuleIds,
    coreHubIds,
    avgInstability,
    couplingRatio,
  }
}

/**
 * Finds the shortest dependency path between any two files in the repository
 * (searches directed dependency graph first, falling back to undirected connection chain).
 */
export function findShortestDependencyPath(
  graph: RepoGraph,
  fromId: string,
  toId: string,
): DependencyPathResult {
  if (!graph.nodeMap[fromId] || !graph.nodeMap[toId] || fromId === toId) {
    return { fromId, toId, nodePath: [], edgeIds: new Set(), found: false }
  }

  // Try directed traversal along imports OR importedBy first, then undirected BFS
  const bfsPath = (neighborsOf: (n: FileNode) => string[]): string[] | null => {
    const queue: string[] = [fromId]
    const parent = new Map<string, string | null>([[fromId, null]])
    while (queue.length > 0) {
      const curr = queue.shift()!
      if (curr === toId) {
        const path: string[] = []
        let step: string | null = toId
        while (step) {
          path.push(step)
          step = parent.get(step) ?? null
        }
        return path.reverse()
      }
      const node = graph.nodeMap[curr]
      if (!node) continue
      for (const next of neighborsOf(node)) {
        if (!parent.has(next)) {
          parent.set(next, curr)
          queue.push(next)
        }
      }
    }
    return null
  }

  const nodePath =
    bfsPath((n) => n.imports) ??
    bfsPath((n) => n.importedBy) ??
    bfsPath((n) => [...n.imports, ...n.importedBy])

  if (!nodePath) {
    return { fromId, toId, nodePath: [], edgeIds: new Set(), found: false }
  }

  const edgeIds = new Set<string>()
  for (let i = 0; i < nodePath.length - 1; i++) {
    const a = nodePath[i]
    const b = nodePath[i + 1]
    const forward = `${a}->${b}`
    const reverse = `${b}->${a}`
    if (graph.edges.some((e) => e.id === forward)) edgeIds.add(forward)
    if (graph.edges.some((e) => e.id === reverse)) edgeIds.add(reverse)
  }

  return {
    fromId,
    toId,
    nodePath,
    edgeIds,
    found: true,
  }
}

/**
 * Generates a downloadable Markdown architecture audit report for the active repository.
 */
export function generateArchitectureMarkdownReport(graph: RepoGraph): string {
  const { meta, diagnostics, hotspots, languageBreakdown, nodes, edges } = graph
  const repoTitle = meta.owner ? `${meta.owner}/${meta.name}` : meta.name

  const lines: string[] = [
    `# CodeGalaxy 3D — Architecture Audit Report: \`${repoTitle}\``,
    '',
    `- **Generated**: ${new Date().toISOString()}`,
    `- **Architecture Health**: **${diagnostics.healthScore}/100 (Grade ${diagnostics.grade})**`,
    `- **Scale**: ${nodes.length} files · ${edges.length} dependency edges · ${graph.totalLoc.toLocaleString('en-US')} LOC`,
    `- **Coupling Density**: ${diagnostics.couplingRatio} edges/file · Avg Instability ${diagnostics.avgInstability}`,
    '',
    '## Language Breakdown',
    '',
    '| Language | Files | Lines of Code | Share |',
    '| :--- | ---: | ---: | ---: |',
    ...languageBreakdown.map(
      (l) => `| ${l.language} | ${l.count} | ${l.loc.toLocaleString('en-US')} | ${l.percentage}% |`,
    ),
    '',
    '## Architectural Findings',
    '',
    `- **Circular Dependencies**: ${diagnostics.cycles.length} cycle group(s) (${diagnostics.cycleNodeIds.size} files)`,
    `- **God Modules (High Complexity + High Fan-Out)**: ${diagnostics.godModuleIds.length}`,
    `- **Core Foundational Hubs**: ${diagnostics.coreHubIds.length}`,
    `- **Orphan / Unreferenced Source Modules**: ${diagnostics.orphanIds.length}`,
    '',
  ]

  if (diagnostics.cycles.length > 0) {
    lines.push('### Circular Dependency Groups', '')
    diagnostics.cycles.forEach((cyc, i) => {
      lines.push(`${i + 1}. ${cyc.map((id) => `\`${id}\``).join(' ↔ ')}`)
    })
    lines.push('')
  }

  lines.push('## Top Complexity Hotspots', '', '| File | Language | LOC | Complexity | Dependents |', '| :--- | :--- | ---: | ---: | ---: |')
  for (const h of hotspots.slice(0, 10)) {
    lines.push(
      `| \`${h.id}\` | ${h.language} | ${h.linesOfCode} | ${h.complexityScore} | ${h.importedBy.length} |`,
    )
  }

  return lines.join('\n')
}
