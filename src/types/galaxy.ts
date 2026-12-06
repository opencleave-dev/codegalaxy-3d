export type XRayMode = 'cosmos' | 'blast' | 'complexity' | 'health'

export type LayoutMode = 'cosmos' | 'strata'

export type ArchitecturalRole = 'hub' | 'cycle' | 'god' | 'orphan' | 'leaf' | 'standard'

export interface RawRepoFile {
  path: string
  content: string
  sizeBytes: number
}

export interface FileNode {
  id: string
  name: string
  folder: string
  topFolder: string
  language: string
  hlLang: string
  color: string
  sizeBytes: number
  linesOfCode: number
  /** Normalized complexity score in [0, 1] */
  complexity: number
  /** Raw unnormalized complexity score for sorting & telemetry */
  complexityScore: number
  /** Visual 3D radius derived logarithmically from linesOfCode */
  radius: number
  content: string
  /** IDs of files this file directly imports */
  imports: string[]
  /** IDs of files that directly import this file */
  importedBy: string[]
  /** Top exported symbol names detected in this module */
  exports: string[]
  /** Robert C. Martin Instability metric in [0, 1]: FanOut / (FanIn + FanOut) */
  instability: number
  /** Architectural classification for V2 Health X-Ray */
  role: ArchitecturalRole
  /** Whether this file participates in at least one circular dependency */
  inCycle: boolean
  /** 3D position in organic Force Cosmos layout */
  position: [number, number, number]
  /** 3D position in V2 Dependency Strata layered layout */
  strataPosition: [number, number, number]
}

export type DependencyKind = 'import' | 'require' | 'include' | 'dynamic'

export interface DependencyEdge {
  id: string
  /** Importer file ID */
  source: string
  /** Imported provider file ID */
  target: string
  kind: DependencyKind
}

export interface FolderNebula {
  id: string
  name: string
  depth: number
  color: string
  center: [number, number, number]
  radius: number
  fileCount: number
  totalLoc: number
}

export interface LanguageStat {
  language: string
  color: string
  count: number
  loc: number
  percentage: number
}

export interface RepoMetadata {
  name: string
  owner?: string
  source: 'sample' | 'github' | 'local' | 'self'
  url?: string
  branch?: string
  description?: string
  stars?: number
  truncated?: boolean
  totalFilesDiscovered?: number
}

export interface ArchitectureDiagnostics {
  /** Overall health score 0..100 */
  healthScore: number
  grade: 'A+' | 'A' | 'B' | 'C' | 'D'
  /** Detected circular dependency cycles (each array is an ordered ring of file IDs) */
  cycles: string[][]
  /** Set of all file IDs participating in any cycle */
  cycleNodeIds: Set<string>
  /** Set of edge IDs participating in cycles */
  cycleEdgeIds: Set<string>
  /** Files with zero inbound and zero outbound links (excluding root configs/docs) */
  orphanIds: string[]
  /** High fan-out + high complexity modules */
  godModuleIds: string[]
  /** High fan-in foundational hubs */
  coreHubIds: string[]
  /** Average module instability [0..1] */
  avgInstability: number
  /** Edge density relative to nodes */
  couplingRatio: number
}

export interface RepoGraph {
  meta: RepoMetadata
  nodes: FileNode[]
  nodeMap: Record<string, FileNode>
  edges: DependencyEdge[]
  folders: FolderNebula[]
  languageBreakdown: LanguageStat[]
  totalLoc: number
  totalBytes: number
  hotspots: FileNode[]
  diagnostics: ArchitectureDiagnostics
}

export interface BlastRadiusResult {
  rootId: string
  /** Map of dependent fileId -> hop distance (files that break if root changes) */
  downstream: Map<string, number>
  /** Map of dependency fileId -> hop distance (files that root depends on) */
  upstream: Map<string, number>
  /** Edges carrying downstream breaking impact */
  downstreamEdges: Set<string>
  /** Edges carrying upstream dependency */
  upstreamEdges: Set<string>
  impactRatio: number
}

export interface DependencyPathResult {
  fromId: string
  toId: string
  /** Ordered file IDs along shortest path */
  nodePath: string[]
  /** Edge IDs along shortest path (in either direction) */
  edgeIds: Set<string>
  found: boolean
}

export interface RefactorSuggestion {
  edgeId: string
  sourceName: string
  targetName: string
  reason: string
  healthGain: number
}

export interface RefactorSimulation {
  active: boolean
  brokenEdgeIds: Set<string>
  removedNodeIds: Set<string>
  projectedDiagnostics: ArchitectureDiagnostics
  healthDelta: number
  cyclesResolved: number
  suggestedFix: RefactorSuggestion | null
}

export interface CommitEpoch {
  id: string
  shortSha: string
  message: string
  author: string
  date: string
  visibleNodeIds: Set<string>
  touchedNodeIds: Set<string>
  isRealGitHub: boolean
}

export interface VisualTuning {
  clusterSpread: number
  nodeScale: number
  bloomIntensity: number
  orbitSpeed: number
}

export interface LoadProgress {
  phase: 'tree' | 'fetching' | 'parsing' | 'layout'
  message: string
  current: number
  total: number
}
