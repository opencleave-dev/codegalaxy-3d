import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createEnergyBeamMaterial } from '../../shaders/energyBeamShader'
import type {
  ArchitectureDiagnostics,
  BlastRadiusResult,
  CommitEpoch,
  DependencyEdge,
  DependencyPathResult,
  FileNode,
  LayoutMode,
  RefactorSimulation,
  XRayMode,
} from '../../types/galaxy'

interface EnergyBeamsProps {
  edges: DependencyEdge[]
  nodeMap: Record<string, FileNode>
  xRayMode: XRayMode
  layoutMode: LayoutMode
  selectedNodeId: string | null
  hoveredNodeId: string | null
  blastRadius: BlastRadiusResult | null
  pathTrace: DependencyPathResult | null
  diagnostics: ArchitectureDiagnostics
  simulation: RefactorSimulation | null
  activeCommit: CommitEpoch | null
  languageFilter: string | null
  folderFilter: string | null
}

const SEGMENTS_PER_EDGE = 16
const VERTS_PER_SEG = 4
const TRIS_PER_SEG = 4
const BEAM_HALF_WIDTH = 0.115

function buildCurvePositions(
  validEdges: DependencyEdge[],
  nodeMap: Record<string, FileNode>,
  mode: LayoutMode,
): Float32Array {
  const edgeCount = validEdges.length
  const vertsPerEdge = (SEGMENTS_PER_EDGE + 1) * VERTS_PER_SEG
  const out = new Float32Array(edgeCount * vertsPerEdge * 3)

  const p0 = new THREE.Vector3()
  const p1 = new THREE.Vector3()
  const mid = new THREE.Vector3()
  const ctrl = new THREE.Vector3()
  const chord = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  const perpA = new THREE.Vector3()
  const perpB = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const pt = new THREE.Vector3()
  const prevPt = new THREE.Vector3()

  for (let eIdx = 0; eIdx < edgeCount; eIdx++) {
    const edge = validEdges[eIdx]
    const importer = nodeMap[edge.source]
    const provider = nodeMap[edge.target]

    const posA = mode === 'strata' ? provider.strataPosition : provider.position
    const posB = mode === 'strata' ? importer.strataPosition : importer.position

    p0.set(posA[0], posA[1], posA[2])
    p1.set(posB[0], posB[1], posB[2])

    chord.subVectors(p1, p0)
    const dist = Math.max(0.5, chord.length())
    mid.addVectors(p0, p1).multiplyScalar(0.5)

    perpA.crossVectors(chord, up)
    if (perpA.lengthSq() < 0.001) perpA.set(1, 0, 0)
    perpA.normalize()

    const swirlSign = eIdx % 2 === 0 ? 1 : -1
    const arcHeight = Math.min(7.5, dist * 0.22)
    ctrl.copy(mid).addScaledVector(perpA, swirlSign * arcHeight * 0.65)
    if (mode === 'cosmos') ctrl.y += arcHeight * 0.55

    const vBase = eIdx * vertsPerEdge
    for (let s = 0; s <= SEGMENTS_PER_EDGE; s++) {
      const t = s / SEGMENTS_PER_EDGE
      const inv = 1 - t

      pt.set(
        inv * inv * p0.x + 2 * inv * t * ctrl.x + t * t * p1.x,
        inv * inv * p0.y + 2 * inv * t * ctrl.y + t * t * p1.y,
        inv * inv * p0.z + 2 * inv * t * ctrl.z + t * t * p1.z,
      )

      tangent.set(
        2 * inv * (ctrl.x - p0.x) + 2 * t * (p1.x - ctrl.x),
        2 * inv * (ctrl.y - p0.y) + 2 * t * (p1.y - ctrl.y),
        2 * inv * (ctrl.z - p0.z) + 2 * t * (p1.z - ctrl.z),
      )
      if (tangent.lengthSq() < 0.0001) tangent.subVectors(pt, prevPt)
      tangent.normalize()
      prevPt.copy(pt)

      perpA.crossVectors(tangent, up)
      if (perpA.lengthSq() < 0.001) {
        perpA.crossVectors(tangent, new THREE.Vector3(1, 0, 0))
      }
      perpA.normalize()
      perpB.crossVectors(tangent, perpA).normalize()

      const sv = vBase + s * VERTS_PER_SEG
      const offsets4 = [
        [-1, perpA],
        [1, perpA],
        [-1, perpB],
        [1, perpB],
      ] as const

      for (let k = 0; k < 4; k++) {
        const [sign, axis] = offsets4[k]
        const vi = sv + k
        out[vi * 3] = pt.x + axis.x * sign * BEAM_HALF_WIDTH
        out[vi * 3 + 1] = pt.y + axis.y * sign * BEAM_HALF_WIDTH
        out[vi * 3 + 2] = pt.z + axis.z * sign * BEAM_HALF_WIDTH
      }
    }
  }

  return out
}

export function EnergyBeams({
  edges,
  nodeMap,
  xRayMode,
  layoutMode,
  selectedNodeId,
  hoveredNodeId,
  blastRadius,
  pathTrace,
  diagnostics,
  simulation,
  activeCommit,
  languageFilter,
  folderFilter,
}: EnergyBeamsProps) {
  const meshRef = useRef<THREE.Mesh>(null)
  const material = useMemo(() => createEnergyBeamMaterial(), [])
  const materialRef = useRef(material)
  const morphRef = useRef(layoutMode === 'strata' ? 1 : 0)

  const validEdges = useMemo(
    () => edges.filter((e) => Boolean(nodeMap[e.source]) && Boolean(nodeMap[e.target])),
    [edges, nodeMap],
  )

  const { geometry, edgeOffsets, cosmosPositions, strataPositions } = useMemo(() => {
    const edgeCount = validEdges.length
    const vertsPerEdge = (SEGMENTS_PER_EDGE + 1) * VERTS_PER_SEG
    const indicesPerEdge = SEGMENTS_PER_EDGE * TRIS_PER_SEG * 3

    const cosmosPos = buildCurvePositions(validEdges, nodeMap, 'cosmos')
    const strataPos = buildCurvePositions(validEdges, nodeMap, 'strata')
    const positions = new Float32Array(cosmosPos)

    const progresses = new Float32Array(edgeCount * vertsPerEdge)
    const crosses = new Float32Array(edgeCount * vertsPerEdge)
    const colors = new Float32Array(edgeCount * vertsPerEdge * 3)
    const seeds = new Float32Array(edgeCount * vertsPerEdge)
    const intensities = new Float32Array(edgeCount * vertsPerEdge)
    const indices = new Uint32Array(edgeCount * indicesPerEdge)

    const baseColor = new THREE.Color()
    const offsets: Array<{ startVert: number; vertCount: number }> = []

    for (let eIdx = 0; eIdx < edgeCount; eIdx++) {
      const edge = validEdges[eIdx]
      const provider = nodeMap[edge.target]
      baseColor.set(provider.color)
      const seed = (eIdx * 0.6180339887) % 1

      const vBase = eIdx * vertsPerEdge
      const iBase = eIdx * indicesPerEdge
      offsets.push({ startVert: vBase, vertCount: vertsPerEdge })

      for (let s = 0; s <= SEGMENTS_PER_EDGE; s++) {
        const t = s / SEGMENTS_PER_EDGE
        const sv = vBase + s * VERTS_PER_SEG
        const signs = [-1, 1, -1, 1] as const

        for (let k = 0; k < 4; k++) {
          const vi = sv + k
          progresses[vi] = t
          crosses[vi] = signs[k]
          colors[vi * 3] = baseColor.r
          colors[vi * 3 + 1] = baseColor.g
          colors[vi * 3 + 2] = baseColor.b
          seeds[vi] = seed
          intensities[vi] = 0.85
        }

        if (s < SEGMENTS_PER_EDGE) {
          const si = iBase + s * TRIS_PER_SEG * 3
          const a0 = sv
          const a1 = sv + 1
          const b0 = sv + 2
          const b1 = sv + 3
          const na0 = sv + VERTS_PER_SEG
          const na1 = sv + VERTS_PER_SEG + 1
          const nb0 = sv + VERTS_PER_SEG + 2
          const nb1 = sv + VERTS_PER_SEG + 3

          indices[si] = a0
          indices[si + 1] = na0
          indices[si + 2] = a1
          indices[si + 3] = a1
          indices[si + 4] = na0
          indices[si + 5] = na1

          indices[si + 6] = b0
          indices[si + 7] = nb0
          indices[si + 8] = b1
          indices[si + 9] = b1
          indices[si + 10] = nb0
          indices[si + 11] = nb1
        }
      }
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aProgress', new THREE.BufferAttribute(progresses, 1))
    geo.setAttribute('aCross', new THREE.BufferAttribute(crosses, 1))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    geo.setAttribute('aIntensity', new THREE.BufferAttribute(intensities, 1))
    geo.setIndex(new THREE.BufferAttribute(indices, 1))

    return {
      geometry: geo,
      edgeOffsets: offsets,
      cosmosPositions: cosmosPos,
      strataPositions: strataPos,
    }
  }, [validEdges, nodeMap])

  useEffect(() => {
    const activeGeo = meshRef.current?.geometry
    if (!activeGeo || validEdges.length === 0) return

    const colorAttr = activeGeo.getAttribute('aColor') as THREE.BufferAttribute | undefined
    const intAttr = activeGeo.getAttribute('aIntensity') as THREE.BufferAttribute | undefined
    if (!colorAttr || !intAttr) return

    const colors = colorAttr.array as Float32Array
    const intensities = intAttr.array as Float32Array

    const cBlastDown = new THREE.Color('#ff4d4d')
    const cBlastUp = new THREE.Color('#22d3ee')
    const cHeat = new THREE.Color('#f97316')
    const cCycle = new THREE.Color('#e879f9')
    const cPath = new THREE.Color('#fbbf24')
    const cBirth = new THREE.Color('#34d399')
    const cGhost = new THREE.Color('#2dd4bf')
    const cTmp = new THREE.Color()

    const focusId = selectedNodeId || hoveredNodeId
    const activeDiag = simulation?.active ? simulation.projectedDiagnostics : diagnostics

    for (let eIdx = 0; eIdx < validEdges.length; eIdx++) {
      const edge = validEdges[eIdx]
      const { startVert, vertCount } = edgeOffsets[eIdx]
      const provider = nodeMap[edge.target]
      const importer = nodeMap[edge.source]

      let intensity = 0.92
      cTmp.set(provider.color)

      if (
        activeCommit &&
        (!activeCommit.visibleNodeIds.has(edge.source) || !activeCommit.visibleNodeIds.has(edge.target))
      ) {
        intensity = 0
      } else if (
        simulation?.active &&
        (simulation.brokenEdgeIds.has(edge.id) ||
          simulation.removedNodeIds.has(edge.source) ||
          simulation.removedNodeIds.has(edge.target))
      ) {
        cTmp.copy(cGhost)
        intensity = 0.14
      } else if (
        activeCommit &&
        (activeCommit.touchedNodeIds.has(edge.source) || activeCommit.touchedNodeIds.has(edge.target))
      ) {
        cTmp.copy(cBirth)
        intensity = 2.05
      } else if (pathTrace?.found) {
        if (pathTrace.edgeIds.has(edge.id)) {
          cTmp.copy(cPath)
          intensity = 2.65
        } else {
          intensity = 0.04
        }
      } else if (xRayMode === 'health') {
        if (activeDiag.cycleEdgeIds.has(edge.id)) {
          cTmp.copy(cCycle)
          intensity = 2.4
        } else {
          cTmp.set(provider.role === 'hub' ? '#2dd4bf' : '#38bdf8')
          intensity = 0.42
        }
      } else if (xRayMode === 'blast' && blastRadius) {
        if (blastRadius.downstreamEdges.has(edge.id)) {
          cTmp.copy(cBlastDown)
          intensity = 2.45
        } else if (blastRadius.upstreamEdges.has(edge.id)) {
          cTmp.copy(cBlastUp)
          intensity = 1.65
        } else {
          intensity = 0.05
        }
      } else if (xRayMode === 'complexity') {
        const avgComp = (provider.complexity + importer.complexity) * 0.5
        cTmp.copy(avgComp > 0.65 ? cHeat : new THREE.Color('#38bdf8'))
        intensity = avgComp > 0.6 ? 1.55 : 0.28
      } else if (focusId) {
        if (edge.source === focusId || edge.target === focusId) {
          cTmp.set(edge.target === focusId ? '#fb7185' : '#38bdf8')
          intensity = 2.15
        } else {
          intensity = 0.16
        }
      } else if (folderFilter) {
        if (provider.folder === folderFilter || importer.folder === folderFilter) {
          intensity = 1.3
        } else {
          intensity = 0.07
        }
      } else if (languageFilter) {
        if (provider.language === languageFilter || importer.language === languageFilter) {
          intensity = 1.15
        } else {
          intensity = 0.08
        }
      }

      for (let v = startVert; v < startVert + vertCount; v++) {
        colors[v * 3] = cTmp.r
        colors[v * 3 + 1] = cTmp.g
        colors[v * 3 + 2] = cTmp.b
        intensities[v] = intensity
      }
    }

    colorAttr.needsUpdate = true
    intAttr.needsUpdate = true
  }, [
    validEdges,
    edgeOffsets,
    nodeMap,
    xRayMode,
    selectedNodeId,
    hoveredNodeId,
    blastRadius,
    pathTrace,
    diagnostics,
    simulation,
    activeCommit,
    languageFilter,
    folderFilter,
  ])

  useEffect(() => {
    const posAttr = meshRef.current?.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
    if (!posAttr) return
    const src = layoutMode === 'strata' ? strataPositions : cosmosPositions
    const arr = posAttr.array as Float32Array
    if (Math.abs(morphRef.current - (layoutMode === 'strata' ? 1 : 0)) <= 0.001 && arr.length === src.length) {
      arr.set(src)
      posAttr.needsUpdate = true
    }
  }, [cosmosPositions, strataPositions, layoutMode])

  useEffect(() => {
    return () => {
      geometry.dispose()
    }
  }, [geometry])

  useEffect(() => {
    return () => {
      material.dispose()
    }
  }, [material])

  useFrame((state, delta) => {
    materialRef.current.uniforms.uTime.value = state.clock.elapsedTime

    // Synchronize Bezier curves smoothly when morphing between 3D Cosmos and Strata View
    const targetMorph = layoutMode === 'strata' ? 1 : 0
    if (Math.abs(morphRef.current - targetMorph) > 0.001) {
      const rate = Math.min(1, delta * 9.5)
      morphRef.current += (targetMorph - morphRef.current) * rate
      if (Math.abs(morphRef.current - targetMorph) <= 0.001) {
        morphRef.current = targetMorph
      }
      const m = morphRef.current
      const posAttr = meshRef.current?.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
      if (posAttr) {
        const arr = posAttr.array as Float32Array
        for (let k = 0; k < arr.length; k++) {
          arr[k] = cosmosPositions[k] + (strataPositions[k] - cosmosPositions[k]) * m
        }
        posAttr.needsUpdate = true
      }
    }
  })

  if (validEdges.length === 0) return null

  return <mesh ref={meshRef} geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />
}
