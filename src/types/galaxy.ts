export type XRayMode = 'cosmos' | 'blast' | 'complexity'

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
  /** 3D position computed by force-directed layout */
  position: [number, number, number]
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

export interface LoadProgress {
  phase: 'tree' | 'fetching' | 'parsing' | 'layout'
  message: string
  current: number
  total: number
}
