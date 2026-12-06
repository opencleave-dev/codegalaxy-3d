import type { DependencyEdge, FileNode, FolderNebula, RepoGraph } from '../types/galaxy'

function hashFloat(str: string, salt: number): number {
  let h = 2166136261 ^ salt
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 10000) / 10000
}

export interface ForceLayoutOptions {
  /** Multiplier for galactic cluster spread (default 1.0) */
  clusterSpread?: number
}

/**
 * Deterministic 3D force-directed physics simulation + V2 Dependency Strata layout:
 * 1. Arranges directory clusters into galactic arms in 3D space.
 * 2. Computes `position` (organic 3D Force Cosmos) and `strataPosition` (layered architectural hierarchy).
 * 3. Updates FolderNebula centroids and tight bounding radii.
 */
export function runForceLayout(
  nodes: FileNode[],
  edges: DependencyEdge[],
  folders: FolderNebula[],
  options?: ForceLayoutOptions,
): void {
  const n = nodes.length
  if (n === 0) return

  const spreadMul = Math.max(0.55, Math.min(1.85, options?.clusterSpread ?? 1.0))
  const folderIndex = new Map<string, number>()
  const folderAnchors: Array<[number, number, number]> = []

  const sortedFolders = [...folders].sort((a, b) => a.id.localeCompare(b.id))
  const fCount = Math.max(1, sortedFolders.length)
  const galaxyScale = Math.max(18, Math.pow(n, 0.45) * 6.8) * spreadMul

  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  sortedFolders.forEach((folder, idx) => {
    folderIndex.set(folder.id, idx)
    if (fCount === 1) {
      folderAnchors.push([0, 0, 0])
      return
    }
    const t = (idx + 0.5) / fCount
    const theta = idx * goldenAngle * 2.1
    const rFactor = Math.sqrt(t) * galaxyScale
    const ySpread = (hashFloat(folder.id, 17) - 0.5) * galaxyScale * 0.62
    folderAnchors.push([Math.cos(theta) * rFactor, ySpread, Math.sin(theta) * rFactor])
  })

  const px = new Float32Array(n)
  const py = new Float32Array(n)
  const pz = new Float32Array(n)
  const vx = new Float32Array(n)
  const vy = new Float32Array(n)
  const vz = new Float32Array(n)
  const fx = new Float32Array(n)
  const fy = new Float32Array(n)
  const fz = new Float32Array(n)

  const nodeIdxById = new Map<string, number>()
  for (let i = 0; i < n; i++) {
    const node = nodes[i]
    nodeIdxById.set(node.id, i)
    const fIdx = folderIndex.get(node.folder) ?? 0
    const anchor = folderAnchors[fIdx] ?? [0, 0, 0]
    const h1 = hashFloat(node.id, 1) * Math.PI * 2
    const h2 = Math.acos(2 * hashFloat(node.id, 2) - 1)
    const spread = 2.5 + hashFloat(node.id, 3) * 4.5
    px[i] = anchor[0] + Math.sin(h2) * Math.cos(h1) * spread
    py[i] = anchor[1] + Math.cos(h2) * spread * 0.75
    pz[i] = anchor[2] + Math.sin(h2) * Math.sin(h1) * spread
  }

  const edgePairs: Array<[number, number]> = []
  for (const edge of edges) {
    const a = nodeIdxById.get(edge.source)
    const b = nodeIdxById.get(edge.target)
    if (a !== undefined && b !== undefined && a !== b) {
      edgePairs.push([a, b])
    }
  }

  const iterations = n > 280 ? 110 : 155
  const repulsionStrength = (n > 250 ? 22 : 30) * spreadMul
  const springStrength = 0.085
  const idealEdgeDist = 5.5 * spreadMul
  const folderGravity = 0.14
  const centerGravity = 0.012
  const damping = 0.82

  for (let iter = 0; iter < iterations; iter++) {
    const alpha = 1 - iter / iterations
    const step = 0.28 + alpha * 0.52

    fx.fill(0)
    fy.fill(0)
    fz.fill(0)

    const stride = n > 420 ? 2 : 1
    for (let i = 0; i < n; i++) {
      const xi = px[i]
      const yi = py[i]
      const zi = pz[i]
      const ri = nodes[i].radius

      for (let j = i + 1; j < n; j += stride) {
        let dx = xi - px[j]
        let dy = yi - py[j]
        let dz = zi - pz[j]
        const distSq = dx * dx + dy * dy + dz * dz + 0.08
        if (distSq > 900) continue

        const dist = Math.sqrt(distSq)
        const minGap = (ri + nodes[j].radius) * 2.2
        const boost = dist < minGap ? 2.4 : 1.0
        const force = ((repulsionStrength * stride * boost) / distSq) * step

        dx /= dist
        dy /= dist
        dz /= dist

        fx[i] += dx * force
        fy[i] += dy * force
        fz[i] += dz * force
        fx[j] -= dx * force
        fy[j] -= dy * force
        fz[j] -= dz * force
      }
    }

    for (let i = 0; i < n; i++) {
      const fIdx = folderIndex.get(nodes[i].folder) ?? 0
      const anchor = folderAnchors[fIdx] ?? [0, 0, 0]
      fx[i] += (anchor[0] - px[i]) * folderGravity * step
      fy[i] += (anchor[1] - py[i]) * folderGravity * step
      fz[i] += (anchor[2] - pz[i]) * folderGravity * step

      fx[i] -= px[i] * centerGravity * step
      fy[i] -= py[i] * centerGravity * step * 1.4
      fz[i] -= pz[i] * centerGravity * step
    }

    for (let e = 0; e < edgePairs.length; e++) {
      const [a, b] = edgePairs[e]
      const dx = px[b] - px[a]
      const dy = py[b] - py[a]
      const dz = pz[b] - pz[a]
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.001
      const delta = (dist - idealEdgeDist) * springStrength * step
      const nx = (dx / dist) * delta
      const ny = (dy / dist) * delta
      const nz = (dz / dist) * delta

      fx[a] += nx
      fy[a] += ny
      fz[a] += nz
      fx[b] -= nx
      fy[b] -= ny
      fz[b] -= nz
    }

    for (let i = 0; i < n; i++) {
      vx[i] = (vx[i] + fx[i]) * damping
      vy[i] = (vy[i] + fy[i]) * damping
      vz[i] = (vz[i] + fz[i]) * damping

      const vMag = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i])
      if (vMag > 3.5) {
        const s = 3.5 / vMag
        vx[i] *= s
        vy[i] *= s
        vz[i] *= s
      }

      px[i] += vx[i]
      py[i] += vy[i]
      pz[i] += vz[i]
    }
  }

  let cx = 0
  let cy = 0
  let cz = 0
  for (let i = 0; i < n; i++) {
    cx += px[i]
    cy += py[i]
    cz += pz[i]
  }
  cx /= n
  cy /= n
  cz /= n

  for (let i = 0; i < n; i++) {
    nodes[i].position = [px[i] - cx, py[i] - cy, pz[i] - cz]
  }

  // Compute V2 Dependency Strata layered 3D positions:
  // Foundational dependencies (high Fan-In, low Fan-Out) sit in lower strata,
  // intermediate orchestration in middle strata, and entry/UI leaves at the upper crown.
  const strataHeight = Math.max(22, Math.min(42, 16 + Math.sqrt(n) * 2.2))
  for (let i = 0; i < n; i++) {
    const node = nodes[i]
    const fanIn = node.importedBy.length
    const fanOut = node.imports.length
    const total = fanIn + fanOut
    // Instability score in [-0.5 .. +0.5]: foundational providers negative (bottom), consumers positive (top)
    const layerRatio = total > 0 ? fanOut / total - 0.5 : 0
    const yLayer = layerRatio * strataHeight + (hashFloat(node.id, 31) - 0.5) * 2.2
    const [ox, , oz] = node.position
    node.strataPosition = [ox * 1.08, yLayer, oz * 1.08]
  }

  // Center strata Y around 0
  let sySum = 0
  for (let i = 0; i < n; i++) sySum += nodes[i].strataPosition[1]
  const syAvg = sySum / n
  for (let i = 0; i < n; i++) {
    nodes[i].strataPosition = [
      nodes[i].strataPosition[0],
      nodes[i].strataPosition[1] - syAvg,
      nodes[i].strataPosition[2],
    ]
  }

  // Update FolderNebula centroids and bounding radii
  const nodesByFolder = new Map<string, FileNode[]>()
  for (const node of nodes) {
    const arr = nodesByFolder.get(node.folder) ?? []
    arr.push(node)
    nodesByFolder.set(node.folder, arr)
  }

  for (const folder of folders) {
    const members = nodesByFolder.get(folder.id)
    if (!members || members.length === 0) continue

    let fxSum = 0
    let fySum = 0
    let fzSum = 0
    for (const m of members) {
      fxSum += m.position[0]
      fySum += m.position[1]
      fzSum += m.position[2]
    }
    const mx = fxSum / members.length
    const my = fySum / members.length
    const mz = fzSum / members.length

    let maxDist = 2.4
    for (const m of members) {
      const dx = m.position[0] - mx
      const dy = m.position[1] - my
      const dz = m.position[2] - mz
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + m.radius + 1.6
      if (d > maxDist) maxDist = d
    }

    folder.center = [mx, my, mz]
    folder.radius = Math.min(18 * spreadMul, maxDist)
  }
}

export function recomputeGraphLayout(graph: RepoGraph, clusterSpread: number): RepoGraph {
  const nextNodes: FileNode[] = graph.nodes.map((n) => ({
    ...n,
    position: [...n.position],
    strataPosition: [...n.strataPosition],
  }))
  const nextFolders: FolderNebula[] = graph.folders.map((f) => ({
    ...f,
    center: [...f.center],
  }))

  runForceLayout(nextNodes, graph.edges, nextFolders, { clusterSpread })

  const nextMap: Record<string, FileNode> = {}
  for (const node of nextNodes) nextMap[node.id] = node

  return {
    ...graph,
    nodes: nextNodes,
    nodeMap: nextMap,
    folders: nextFolders,
  }
}
