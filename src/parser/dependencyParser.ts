import { runForceLayout } from '../engine/forceLayout'
import type {
  BlastRadiusResult,
  DependencyEdge,
  DependencyKind,
  FileNode,
  FolderNebula,
  LanguageStat,
  RawRepoFile,
  RepoGraph,
  RepoMetadata,
} from '../types/galaxy'
import { detectLanguage, hashColorForFolder } from '../utils/languages'
import { analyzeArchitecture } from './architectureInsights'

const CANDIDATE_EXTS = [
  '',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mts',
  '.mjs',
  '.py',
  '.rs',
  '.go',
  '.glsl',
  '.vert',
  '.frag',
  '.css',
  '.scss',
  '.json',
  '.vue',
  '.svelte',
]

const INDEX_CANDIDATES = [
  '/index.ts',
  '/index.tsx',
  '/index.js',
  '/index.jsx',
  '/__init__.py',
  '/mod.rs',
]

function normalizePath(p: string): string {
  const parts = p.replaceAll('\\', '/').split('/')
  const stack: string[] = []
  for (const part of parts) {
    if (!part || part === '.') continue
    if (part === '..') {
      stack.pop()
    } else {
      stack.push(part)
    }
  }
  return stack.join('/')
}

function getFolder(filePath: string): string {
  const idx = filePath.lastIndexOf('/')
  return idx === -1 ? '(root)' : filePath.slice(0, idx)
}

function getTopFolder(filePath: string): string {
  const parts = filePath.split('/')
  if (parts.length <= 1) return '(root)'
  if (parts.length >= 3 && (parts[0] === 'src' || parts[0] === 'packages' || parts[0] === 'app')) {
    return `${parts[0]}/${parts[1]}`
  }
  return parts[0]
}

interface ExtractedSpec {
  specifier: string
  kind: DependencyKind
}

interface PackageSelfMapping {
  packageName: string
  srcPrefix: string
  entryPoint: string | null
}

function extractPackageMappings(cleanedMap: Map<string, RawRepoFile>, allPaths: Set<string>): PackageSelfMapping[] {
  const mappings: PackageSelfMapping[] = []
  for (const [path, file] of cleanedMap) {
    if (path !== 'package.json' && !path.endsWith('/package.json')) continue
    try {
      const parsed = JSON.parse(file.content) as { name?: string }
      if (!parsed.name || typeof parsed.name !== 'string') continue
      const pkgDir = getFolder(path)
      const prefix = pkgDir === '(root)' ? 'src' : `${pkgDir}/src`
      const entryPoint =
        tryResolveExact(prefix, allPaths) ??
        tryResolveExact(`${prefix}/index`, allPaths) ??
        tryResolveExact(pkgDir === '(root)' ? 'index' : `${pkgDir}/index`, allPaths)
      mappings.push({
        packageName: parsed.name,
        srcPrefix: prefix,
        entryPoint,
      })
    } catch {
      // Ignore malformed package.json
    }
  }
  return mappings
}

function extractRawSpecifiers(content: string, filePath: string): ExtractedSpec[] {
  const specs: ExtractedSpec[] = []
  const ext = filePath.split('.').pop()?.toLowerCase() ?? ''

  const esmRegex =
    /(?:import|export)\s+(?:type\s+)?(?:[^'"`;]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g
  let m: RegExpExecArray | null
  while ((m = esmRegex.exec(content)) !== null) {
    const spec = m[1] || m[2]
    if (spec) {
      specs.push({ specifier: spec, kind: m[2] ? 'dynamic' : 'import' })
    }
  }

  const reqRegex = /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g
  while ((m = reqRegex.exec(content)) !== null) {
    if (m[1]) {
      specs.push({ specifier: m[1], kind: 'require' })
    }
  }

  if (ext === 'py' || ext === 'pyi') {
    const pyFromRegex = /^\s*from\s+([.\w]+)\s+import\s+/gm
    while ((m = pyFromRegex.exec(content)) !== null) {
      if (m[1]) specs.push({ specifier: `py:${m[1]}`, kind: 'import' })
    }
    const pyImpRegex = /^\s*import\s+([\w.]+)/gm
    while ((m = pyImpRegex.exec(content)) !== null) {
      if (m[1]) specs.push({ specifier: `py:${m[1]}`, kind: 'import' })
    }
  }

  if (ext === 'rs') {
    const rustModRegex = /^\s*(?:pub\s+)?mod\s+(\w+)\s*;/gm
    while ((m = rustModRegex.exec(content)) !== null) {
      if (m[1]) specs.push({ specifier: `./${m[1]}.rs`, kind: 'import' })
    }
    const rustUseRegex = /^\s*(?:pub\s+)?use\s+crate::([\w:]+)/gm
    while ((m = rustUseRegex.exec(content)) !== null) {
      if (m[1]) specs.push({ specifier: `rs:${m[1]}`, kind: 'import' })
    }
  }

  if (['c', 'h', 'cpp', 'hpp', 'glsl', 'vert', 'frag'].includes(ext)) {
    const incRegex = /^\s*#include\s+["<]([^">]+)[">]/gm
    while ((m = incRegex.exec(content)) !== null) {
      if (m[1]) specs.push({ specifier: m[1], kind: 'include' })
    }
  }

  if (ext === 'css' || ext === 'scss' || ext === 'sass') {
    const cssRegex = /@(?:import|use|forward)\s+['"]([^'"]+)['"]/g
    while ((m = cssRegex.exec(content)) !== null) {
      if (m[1]) specs.push({ specifier: m[1], kind: 'import' })
    }
  }

  return specs
}

function extractExportSymbols(content: string, filePath: string): string[] {
  const ext = filePath.split('.').pop()?.toLowerCase() ?? ''
  const found = new Set<string>()
  let m: RegExpExecArray | null

  if (['ts', 'tsx', 'js', 'jsx', 'mts', 'mjs'].includes(ext)) {
    const tsExport =
      /^\s*export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|interface|type)\s+([A-Za-z_]\w*)/gm
    while ((m = tsExport.exec(content)) !== null && found.size < 8) {
      if (m[1]) found.add(m[1])
    }
  } else if (ext === 'py') {
    const pyDef = /^(?:async\s+def|def|class)\s+([A-Za-z_]\w*)/gm
    while ((m = pyDef.exec(content)) !== null && found.size < 8) {
      if (m[1] && !m[1].startsWith('_')) found.add(m[1])
    }
  } else if (ext === 'rs') {
    const rsPub = /^\s*pub\s+(?:async\s+)?(?:fn|struct|enum|trait|mod)\s+([A-Za-z_]\w*)/gm
    while ((m = rsPub.exec(content)) !== null && found.size < 8) {
      if (m[1]) found.add(m[1])
    }
  }

  return Array.from(found)
}

function resolveImportTarget(
  fromPath: string,
  rawSpec: string,
  kind: DependencyKind,
  allPaths: Set<string>,
  suffixLookup: Map<string, string>,
  packageMappings: PackageSelfMapping[],
): string | null {
  if (rawSpec.startsWith('py:')) {
    const mod = rawSpec.slice(3)
    const dir = getFolder(fromPath)
    if (mod.startsWith('.')) {
      let dots = 0
      while (dots < mod.length && mod[dots] === '.') dots++
      const rest = mod.slice(dots).replaceAll('.', '/')
      let baseDir = dir === '(root)' ? '' : dir
      for (let d = 1; d < dots; d++) {
        baseDir = baseDir.includes('/') ? baseDir.slice(0, baseDir.lastIndexOf('/')) : ''
      }
      const joined = normalizePath(baseDir ? `${baseDir}/${rest}` : rest)
      for (const candidate of [`${joined}.py`, `${joined}/__init__.py`]) {
        if (allPaths.has(candidate)) return candidate
      }
      return null
    }
    const slashPath = mod.replaceAll('.', '/')
    return suffixLookup.get(`${slashPath}.py`) ?? suffixLookup.get(`${slashPath}/__init__.py`) ?? null
  }

  if (rawSpec.startsWith('rs:')) {
    const parts = rawSpec.slice(3).split('::')
    for (let len = parts.length; len >= 1; len--) {
      const sub = parts.slice(0, len).join('/')
      const hit =
        suffixLookup.get(`src/${sub}.rs`) ??
        suffixLookup.get(`src/${sub}/mod.rs`) ??
        suffixLookup.get(`${sub}.rs`)
      if (hit) return hit
    }
    return null
  }

  let cleanSpec = rawSpec.split('?')[0].split('#')[0]
  if (cleanSpec.startsWith('@/') || cleanSpec.startsWith('~/')) {
    return tryResolveExact(normalizePath(`src/${cleanSpec.slice(2)}`), allPaths)
  }

  if (!cleanSpec.startsWith('.') && !cleanSpec.startsWith('/')) {
    // Check same-directory relative #include "header.h" / "noise.glsl"
    if (kind === 'include') {
      const fromDir = getFolder(fromPath)
      const localInc = tryResolveExact(
        normalizePath(fromDir === '(root)' ? cleanSpec : `${fromDir}/${cleanSpec}`),
        allPaths,
      )
      if (localInc) return localInc
    }

    // Check self-package / workspace imports (e.g. `zustand`, `zustand/middleware`)
    for (const pkg of packageMappings) {
      if (cleanSpec === pkg.packageName && pkg.entryPoint) {
        return pkg.entryPoint
      }
      if (cleanSpec.startsWith(`${pkg.packageName}/`)) {
        const sub = cleanSpec.slice(pkg.packageName.length + 1)
        const hit =
          tryResolveExact(`${pkg.srcPrefix}/${sub}`, allPaths) ??
          tryResolveExact(sub, allPaths)
        if (hit) return hit
      }
    }

    const directRoot = tryResolveExact(normalizePath(cleanSpec), allPaths)
    if (directRoot) return directRoot
    return kind === 'include' ? suffixLookup.get(normalizePath(cleanSpec)) ?? null : null
  }

  const fromDir = getFolder(fromPath)
  const base = cleanSpec.startsWith('/')
    ? normalizePath(cleanSpec)
    : normalizePath(fromDir === '(root)' ? cleanSpec : `${fromDir}/${cleanSpec}`)

  return tryResolveExact(base, allPaths)
}

function tryResolveExact(base: string, allPaths: Set<string>): string | null {
  for (const ext of CANDIDATE_EXTS) {
    const cand = `${base}${ext}`
    if (allPaths.has(cand)) return cand
  }
  if (base.endsWith('.js') || base.endsWith('.jsx')) {
    const stem = base.replace(/\.jsx?$/, '')
    for (const ext of ['.ts', '.tsx', '.js', '.jsx']) {
      if (allPaths.has(`${stem}${ext}`)) return `${stem}${ext}`
    }
  }
  for (const idx of INDEX_CANDIDATES) {
    if (allPaths.has(`${base}${idx}`)) return `${base}${idx}`
  }
  return null
}

function computeComplexityRaw(content: string, linesOfCode: number, inDegree: number, outDegree: number): number {
  if (!content) return Math.max(1, linesOfCode * 0.4)
  const branchMatches = content.match(/\b(if|else\s+if|for|while|switch|case|catch|\?\?|&&|\|\|)\b/g)
  const fnMatches = content.match(/\b(function|=>|def\s+\w+|fn\s+\w+|class\s+\w+)\b/g)
  const branches = branchMatches ? branchMatches.length : 0
  const functions = fnMatches ? fnMatches.length : 0
  return linesOfCode * 0.55 + branches * 2.2 + functions * 1.6 + (inDegree + outDegree) * 3.5
}

export function buildRepoGraph(rawFiles: RawRepoFile[], meta: RepoMetadata): RepoGraph {
  const cleanedMap = new Map<string, RawRepoFile>()
  for (const file of rawFiles) {
    const norm = normalizePath(file.path)
    if (!norm) continue
    cleanedMap.set(norm, { ...file, path: norm })
  }

  const allPaths = new Set(cleanedMap.keys())
  const suffixLookup = new Map<string, string>()
  for (const p of allPaths) {
    suffixLookup.set(p, p)
    const parts = p.split('/')
    for (let i = 1; i < parts.length; i++) {
      const suffix = parts.slice(i).join('/')
      if (!suffixLookup.has(suffix)) {
        suffixLookup.set(suffix, p)
      }
    }
  }

  const packageMappings = extractPackageMappings(cleanedMap, allPaths)

  const importsByFile = new Map<string, Set<string>>()
  const importedByFile = new Map<string, Set<string>>()
  const edges: DependencyEdge[] = []
  const edgeKeys = new Set<string>()

  for (const p of allPaths) {
    importsByFile.set(p, new Set())
    importedByFile.set(p, new Set())
  }

  for (const [filePath, file] of cleanedMap) {
    const specs = extractRawSpecifiers(file.content, filePath)
    for (const { specifier, kind } of specs) {
      const target = resolveImportTarget(filePath, specifier, kind, allPaths, suffixLookup, packageMappings)
      if (!target || target === filePath) continue

      importsByFile.get(filePath)?.add(target)
      importedByFile.get(target)?.add(filePath)

      const edgeId = `${filePath}->${target}`
      if (!edgeKeys.has(edgeId)) {
        edgeKeys.add(edgeId)
        edges.push({
          id: edgeId,
          source: filePath,
          target,
          kind,
        })
      }
    }
  }

  let maxRawComplexity = 1
  const tempNodes: Array<Omit<FileNode, 'complexity'> & { rawComplexity: number }> = []

  let totalLoc = 0
  let totalBytes = 0
  const langStatsMap = new Map<string, { language: string; color: string; count: number; loc: number }>()

  for (const [filePath, file] of cleanedMap) {
    const langSpec = detectLanguage(filePath)
    const linesOfCode = file.content
      ? file.content.split(/\r?\n/).length
      : Math.max(1, Math.round(file.sizeBytes / 32))
    const imports = Array.from(importsByFile.get(filePath) ?? [])
    const importedBy = Array.from(importedByFile.get(filePath) ?? [])
    const exports = extractExportSymbols(file.content, filePath)
    const rawComplexity = computeComplexityRaw(file.content, linesOfCode, importedBy.length, imports.length)
    if (rawComplexity > maxRawComplexity) maxRawComplexity = rawComplexity

    const radius = Math.min(1.85, Math.max(0.42, 0.36 + Math.log10(Math.max(10, linesOfCode)) * 0.42))

    totalLoc += linesOfCode
    totalBytes += file.sizeBytes

    const existingLang = langStatsMap.get(langSpec.language)
    if (existingLang) {
      existingLang.count += 1
      existingLang.loc += linesOfCode
    } else {
      langStatsMap.set(langSpec.language, {
        language: langSpec.language,
        color: langSpec.color,
        count: 1,
        loc: linesOfCode,
      })
    }

    tempNodes.push({
      id: filePath,
      name: filePath.split('/').pop() ?? filePath,
      folder: getFolder(filePath),
      topFolder: getTopFolder(filePath),
      language: langSpec.language,
      hlLang: langSpec.hlLang,
      color: langSpec.color,
      sizeBytes: file.sizeBytes,
      linesOfCode,
      complexityScore: Math.round(rawComplexity),
      rawComplexity,
      radius,
      content: file.content,
      imports,
      importedBy,
      exports,
      instability: 0.5,
      role: 'standard',
      inCycle: false,
      position: [0, 0, 0],
      strataPosition: [0, 0, 0],
    })
  }

  const nodes: FileNode[] = tempNodes.map(({ rawComplexity, ...rest }) => ({
    ...rest,
    complexity: Math.min(1, Math.pow(rawComplexity / maxRawComplexity, 0.78)),
  }))

  const nodeMap: Record<string, FileNode> = {}
  for (const node of nodes) {
    nodeMap[node.id] = node
  }

  const folderBuckets = new Map<string, FileNode[]>()
  for (const node of nodes) {
    const bucket = folderBuckets.get(node.folder) ?? []
    bucket.push(node)
    folderBuckets.set(node.folder, bucket)
  }

  const folders: FolderNebula[] = []
  for (const [folderPath, members] of folderBuckets) {
    const depth = folderPath === '(root)' ? 0 : folderPath.split('/').length
    const totalFolderLoc = members.reduce((sum, n) => sum + n.linesOfCode, 0)
    folders.push({
      id: folderPath,
      name: folderPath === '(root)' ? 'root' : folderPath,
      depth,
      color: hashColorForFolder(members[0]?.topFolder ?? folderPath),
      center: [0, 0, 0],
      radius: 4,
      fileCount: members.length,
      totalLoc: totalFolderLoc,
    })
  }

  runForceLayout(nodes, edges, folders)

  const diagnostics = analyzeArchitecture(nodes, edges)

  const languageBreakdown: LanguageStat[] = Array.from(langStatsMap.values())
    .sort((a, b) => b.loc - a.loc)
    .map((item) => ({
      ...item,
      percentage: totalLoc > 0 ? Math.round((item.loc / totalLoc) * 1000) / 10 : 0,
    }))

  const hotspots = [...nodes]
    .sort((a, b) => b.complexityScore - a.complexityScore)
    .slice(0, 12)

  return {
    meta,
    nodes,
    nodeMap,
    edges,
    folders,
    languageBreakdown,
    totalLoc,
    totalBytes,
    hotspots,
    diagnostics,
  }
}

export interface BlastRadiusOptions {
  brokenEdgeIds?: Set<string>
  removedNodeIds?: Set<string>
}

export function computeBlastRadius(
  graph: RepoGraph,
  rootId: string,
  options?: BlastRadiusOptions,
): BlastRadiusResult {
  const downstream = new Map<string, number>()
  const upstream = new Map<string, number>()
  const downstreamEdges = new Set<string>()
  const upstreamEdges = new Set<string>()

  const broken = options?.brokenEdgeIds
  const removed = options?.removedNodeIds

  const root = graph.nodeMap[rootId]
  if (!root || removed?.has(rootId)) {
    return {
      rootId,
      downstream,
      upstream,
      downstreamEdges,
      upstreamEdges,
      impactRatio: 0,
    }
  }

  const downQueue: Array<{ id: string; depth: number }> = [{ id: rootId, depth: 0 }]
  const downVisited = new Set<string>([rootId])
  while (downQueue.length > 0) {
    const curr = downQueue.shift()!
    const node = graph.nodeMap[curr.id]
    if (!node) continue
    for (const dependentId of node.importedBy) {
      if (removed?.has(dependentId)) continue
      const edgeId = `${dependentId}->${curr.id}`
      if (broken?.has(edgeId)) continue
      downstreamEdges.add(edgeId)
      if (!downVisited.has(dependentId)) {
        downVisited.add(dependentId)
        downstream.set(dependentId, curr.depth + 1)
        downQueue.push({ id: dependentId, depth: curr.depth + 1 })
      }
    }
  }

  const upQueue: Array<{ id: string; depth: number }> = [{ id: rootId, depth: 0 }]
  const upVisited = new Set<string>([rootId])
  while (upQueue.length > 0) {
    const curr = upQueue.shift()!
    const node = graph.nodeMap[curr.id]
    if (!node) continue
    for (const depId of node.imports) {
      if (removed?.has(depId)) continue
      const edgeId = `${curr.id}->${depId}`
      if (broken?.has(edgeId)) continue
      upstreamEdges.add(edgeId)
      if (!upVisited.has(depId)) {
        upVisited.add(depId)
        upstream.set(depId, curr.depth + 1)
        upQueue.push({ id: depId, depth: curr.depth + 1 })
      }
    }
  }

  const activeTotal = Math.max(1, graph.nodes.length - (removed?.size ?? 0) - 1)
  return {
    rootId,
    downstream,
    upstream,
    downstreamEdges,
    upstreamEdges,
    impactRatio: graph.nodes.length > 1 ? downstream.size / activeTotal : 0,
  }
}
