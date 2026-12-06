import { Html } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { spatialAudio } from '../../audio/spatialAudio'
import { createInstancedFresnelMaterial } from '../../shaders/fresnelRimShader'
import type {
  BlastRadiusResult,
  CommitEpoch,
  DependencyPathResult,
  FileNode,
  LayoutMode,
  RefactorSimulation,
  XRayMode,
} from '../../types/galaxy'
import { complexityToHex, formatNumber } from '../../utils/format'

interface FileNodesProps {
  nodes: FileNode[]
  xRayMode: XRayMode
  layoutMode: LayoutMode
  selectedNodeId: string | null
  hoveredNodeId: string | null
  blastRadius: BlastRadiusResult | null
  pathTrace: DependencyPathResult | null
  simulation: RefactorSimulation | null
  activeCommit: CommitEpoch | null
  nodeScaleMultiplier: number
  languageFilter: string | null
  folderFilter: string | null
  showLabels: boolean
  onHoverNode: (id: string | null) => void
  onSelectNode: (id: string) => void
}

const DUMMY = new THREE.Object3D()
const TMP_VEC = new THREE.Vector3()
const TMP_COLOR = new THREE.Color()

interface NodeAnimBuffers {
  targetPos: Float32Array
  currentPos: Float32Array
  targetColors: Float32Array
  currentColors: Float32Array
  targetScales: Float32Array
  currentScales: Float32Array
  rimScales: Float32Array
  initialized: boolean
  dirtyFrames: number
}

function createNodeLabelTexture(name: string, colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 72
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  const display = name.length > 22 ? `${name.slice(0, 19)}…` : name
  ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
  const textWidth = Math.min(330, ctx.measureText(display).width)
  const pillW = textWidth + 40
  const pillH = 44
  const x = (canvas.width - pillW) / 2
  const y = (canvas.height - pillH) / 2

  ctx.fillStyle = 'rgba(5, 10, 24, 0.82)'
  ctx.beginPath()
  ctx.roundRect(x, y, pillW, pillH, 20)
  ctx.fill()

  ctx.strokeStyle = `${colorHex}88`
  ctx.lineWidth = 1.75
  ctx.stroke()

  ctx.fillStyle = colorHex
  ctx.beginPath()
  ctx.arc(x + 17, canvas.height / 2, 4.5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#f8fafc'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(display, x + 28, canvas.height / 2 + 0.5)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function NodeBadge({ node, layoutMode }: { node: FileNode; layoutMode: LayoutMode }) {
  const texture = useMemo(() => createNodeLabelTexture(node.name, node.color), [node.name, node.color])
  const pos = layoutMode === 'strata' ? node.strataPosition : node.position

  useEffect(() => {
    return () => texture.dispose()
  }, [texture])

  return (
    <sprite
      position={[pos[0], pos[1] + node.radius * 1.45 + 1.05, pos[2]]}
      scale={[6.0, 1.12, 1]}
      renderOrder={5}
    >
      <spriteMaterial map={texture} transparent depthWrite={false} opacity={0.92} />
    </sprite>
  )
}

function roleColorHex(node: FileNode): string {
  switch (node.role) {
    case 'cycle':
      return '#e879f9'
    case 'god':
      return '#fb7185'
    case 'hub':
      return '#2dd4bf'
    case 'orphan':
      return '#475569'
    case 'leaf':
      return '#818cf8'
    default:
      return '#38bdf8'
  }
}

export function FileNodes({
  nodes,
  xRayMode,
  layoutMode,
  selectedNodeId,
  hoveredNodeId,
  blastRadius,
  pathTrace,
  simulation,
  activeCommit,
  nodeScaleMultiplier,
  languageFilter,
  folderFilter,
  showLabels,
  onHoverNode,
  onSelectNode,
}: FileNodesProps) {
  const instancedRef = useRef<THREE.InstancedMesh>(null)
  const fresnelInstancedRef = useRef<THREE.InstancedMesh>(null)
  const ringOuterRef = useRef<THREE.Mesh>(null)
  const ringInnerRef = useRef<THREE.Mesh>(null)
  const shockwaveRef = useRef<THREE.Mesh>(null)
  const { camera } = useThree()

  const sphereGeo = useMemo(() => new THREE.SphereGeometry(1, 18, 14), [])

  const { fresnelGeo } = useMemo(() => {
    const count = Math.max(1, nodes.length)
    const geo = new THREE.SphereGeometry(1, 18, 14)
    const rColors = new Float32Array(count * 3)
    const rIntensities = new Float32Array(count)
    geo.setAttribute('aRimColor', new THREE.InstancedBufferAttribute(rColors, 3))
    geo.setAttribute('aRimIntensity', new THREE.InstancedBufferAttribute(rIntensities, 1))
    return { fresnelGeo: geo }
  }, [nodes.length])

  const fresnelMaterial = useMemo(() => createInstancedFresnelMaterial(2.15), [])
  const fresnelMatRef = useRef(fresnelMaterial)

  const buffersRef = useRef<NodeAnimBuffers>({
    targetPos: new Float32Array(0),
    currentPos: new Float32Array(0),
    targetColors: new Float32Array(0),
    currentColors: new Float32Array(0),
    targetScales: new Float32Array(0),
    currentScales: new Float32Array(0),
    rimScales: new Float32Array(0),
    initialized: false,
    dirtyFrames: 60,
  })

  useEffect(() => {
    return () => {
      sphereGeo.dispose()
      fresnelMaterial.dispose()
    }
  }, [sphereGeo, fresnelMaterial])

  useEffect(() => {
    return () => {
      fresnelGeo.dispose()
    }
  }, [fresnelGeo])

  useEffect(() => {
    const n = nodes.length
    const count = Math.max(1, n)
    const tPos = new Float32Array(count * 3)
    const cPos = new Float32Array(count * 3)
    for (let i = 0; i < n; i++) {
      const p = nodes[i].position
      tPos[i * 3] = p[0]
      tPos[i * 3 + 1] = p[1]
      tPos[i * 3 + 2] = p[2]
      cPos[i * 3] = p[0]
      cPos[i * 3 + 1] = p[1]
      cPos[i * 3 + 2] = p[2]
    }

    buffersRef.current = {
      targetPos: tPos,
      currentPos: cPos,
      targetColors: new Float32Array(count * 3),
      currentColors: new Float32Array(count * 3),
      targetScales: new Float32Array(count),
      currentScales: new Float32Array(count),
      rimScales: new Float32Array(count),
      initialized: false,
      dirtyFrames: 60,
    }

    const mesh = instancedRef.current
    const fMesh = fresnelInstancedRef.current
    if (!mesh || !fMesh) return

    for (let i = 0; i < n; i++) {
      const node = nodes[i]
      DUMMY.position.set(node.position[0], node.position[1], node.position[2])
      DUMMY.scale.setScalar(node.radius)
      DUMMY.updateMatrix()
      mesh.setMatrixAt(i, DUMMY.matrix)
      mesh.setColorAt(i, TMP_COLOR.set(node.color))

      DUMMY.scale.setScalar(0)
      DUMMY.updateMatrix()
      fMesh.setMatrixAt(i, DUMMY.matrix)
    }

    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()

    fMesh.instanceMatrix.needsUpdate = true
  }, [nodes])

  useEffect(() => {
    const buf = buffersRef.current
    const fMesh = fresnelInstancedRef.current
    const n = nodes.length
    if (buf.targetScales.length < n || !fMesh) return

    const rimColorAttr = fMesh.geometry.getAttribute('aRimColor') as THREE.InstancedBufferAttribute | undefined
    const rimIntensityAttr = fMesh.geometry.getAttribute('aRimIntensity') as THREE.InstancedBufferAttribute | undefined
    if (!rimColorAttr || !rimIntensityAttr) return

    const rColorArr = rimColorAttr.array as Float32Array
    const rIntArr = rimIntensityAttr.array as Float32Array
    const pathSet = pathTrace?.found ? new Set(pathTrace.nodePath) : null

    for (let i = 0; i < n; i++) {
      const node = nodes[i]
      const isSelected = node.id === selectedNodeId
      const isHovered = node.id === hoveredNodeId

      const destPos = layoutMode === 'strata' ? node.strataPosition : node.position
      buf.targetPos[i * 3] = destPos[0]
      buf.targetPos[i * 3 + 1] = destPos[1]
      buf.targetPos[i * 3 + 2] = destPos[2]

      let hex = node.color
      let scale = node.radius * nodeScaleMultiplier
      let rimScale = 0
      let rimHex = node.color
      let rimInt = 0

      if (activeCommit && !activeCommit.visibleNodeIds.has(node.id)) {
        scale = 0.0001
        rimScale = 0
      } else if (simulation?.active && simulation.removedNodeIds.has(node.id)) {
        hex = '#1e293b'
        scale = node.radius * nodeScaleMultiplier * 0.45
        rimScale = scale * 1.35
        rimHex = '#2dd4bf'
        rimInt = 0.9
      } else if (activeCommit && activeCommit.touchedNodeIds.has(node.id)) {
        hex = '#34d399'
        scale = node.radius * nodeScaleMultiplier * 1.24
        rimScale = scale * 1.4
        rimHex = '#34d399'
        rimInt = 2.4
      } else if (pathSet) {
        if (pathSet.has(node.id)) {
          hex = '#fbbf24'
          scale = node.radius * nodeScaleMultiplier * 1.28
          rimScale = scale * 1.4
          rimHex = '#fbbf24'
          rimInt = 2.45
        } else {
          hex = '#1e293b'
          scale = node.radius * nodeScaleMultiplier * 0.5
        }
      } else if (xRayMode === 'health') {
        const simDiag = simulation?.active ? simulation.projectedDiagnostics : null
        const resolvedFromCycle =
          node.inCycle && simDiag !== null && !simDiag.cycleNodeIds.has(node.id)
        const effectiveRole = resolvedFromCycle ? 'hub' : node.role
        hex = resolvedFromCycle ? '#2dd4bf' : roleColorHex(node)
        if (effectiveRole === 'cycle' || effectiveRole === 'god') {
          scale = node.radius * nodeScaleMultiplier * 1.2
          rimScale = scale * 1.38
          rimHex = hex
          rimInt = 2.35
        } else if (effectiveRole === 'hub') {
          scale = node.radius * nodeScaleMultiplier * 1.15
          rimScale = scale * 1.34
          rimHex = '#2dd4bf'
          rimInt = 1.75
        } else if (effectiveRole === 'orphan') {
          scale = node.radius * nodeScaleMultiplier * 0.72
        }
      } else if (xRayMode === 'complexity') {
        hex = complexityToHex(node.complexity)
        scale = node.radius * nodeScaleMultiplier * (0.85 + node.complexity * 0.55)
        if (node.complexity >= 0.68) {
          rimScale = scale * 1.38
          rimHex = '#ff2a5f'
          rimInt = 2.35
        } else if (node.complexity >= 0.48) {
          rimScale = scale * 1.28
          rimHex = '#f59e0b'
          rimInt = 1.45
        }
      } else if (xRayMode === 'blast' && blastRadius) {
        if (isSelected) {
          hex = '#ffffff'
          scale = node.radius * nodeScaleMultiplier * 1.35
        } else if (blastRadius.downstream.has(node.id)) {
          const hop = blastRadius.downstream.get(node.id) ?? 1
          hex = hop === 1 ? '#ff3b5c' : '#fb923c'
          scale = node.radius * nodeScaleMultiplier * (hop === 1 ? 1.18 : 1.04)
          rimScale = scale * 1.36
          rimHex = hop === 1 ? '#ff3b5c' : '#fb923c'
          rimInt = hop === 1 ? 2.4 : 1.8
        } else if (blastRadius.upstream.has(node.id)) {
          hex = '#22d3ee'
          scale = node.radius * nodeScaleMultiplier * 1.05
          rimScale = scale * 1.34
          rimHex = '#22d3ee'
          rimInt = 1.8
        } else {
          hex = '#1e293b'
          scale = node.radius * nodeScaleMultiplier * 0.52
        }
      } else {
        if (selectedNodeId && node.id !== selectedNodeId) {
          const selNode = nodes.find((x) => x.id === selectedNodeId)
          const isConnected =
            selNode && (selNode.imports.includes(node.id) || selNode.importedBy.includes(node.id))
          if (isConnected) {
            scale = node.radius * nodeScaleMultiplier * 1.15
            rimScale = scale * 1.34
            rimHex = node.color
            rimInt = 1.75
          } else {
            hex = '#334155'
            scale = node.radius * nodeScaleMultiplier * 0.72
          }
        } else if (folderFilter && node.folder !== folderFilter) {
          hex = '#1e293b'
          scale = node.radius * nodeScaleMultiplier * 0.55
        } else if (languageFilter && node.language !== languageFilter) {
          hex = '#1e293b'
          scale = node.radius * nodeScaleMultiplier * 0.55
        } else if (node.importedBy.length >= 4 || node.complexity >= 0.78) {
          rimScale = scale * 1.32
          rimHex = node.color
          rimInt = 1.65
        }
      }

      if (scale > 0.01 && isHovered && !isSelected) {
        scale *= 1.16
        rimScale = scale * 1.42
        rimHex = '#e0f2fe'
        rimInt = 2.2
      }
      if (scale > 0.01 && isSelected) {
        scale *= 1.18
        rimScale = scale * 1.44
        rimHex = pathSet ? '#fbbf24' : '#38bdf8'
        rimInt = 2.55
      }

      TMP_COLOR.set(hex)
      buf.targetColors[i * 3] = TMP_COLOR.r
      buf.targetColors[i * 3 + 1] = TMP_COLOR.g
      buf.targetColors[i * 3 + 2] = TMP_COLOR.b
      buf.targetScales[i] = scale
      buf.rimScales[i] = rimScale

      TMP_COLOR.set(rimHex)
      rColorArr[i * 3] = TMP_COLOR.r
      rColorArr[i * 3 + 1] = TMP_COLOR.g
      rColorArr[i * 3 + 2] = TMP_COLOR.b
      rIntArr[i] = rimInt

      if (!buf.initialized) {
        buf.currentColors[i * 3] = buf.targetColors[i * 3]
        buf.currentColors[i * 3 + 1] = buf.targetColors[i * 3 + 1]
        buf.currentColors[i * 3 + 2] = buf.targetColors[i * 3 + 2]
        buf.currentScales[i] = scale
      }
    }

    rimColorAttr.needsUpdate = true
    rimIntensityAttr.needsUpdate = true
    buf.initialized = true
    buf.dirtyFrames = 65
  }, [
    nodes,
    xRayMode,
    layoutMode,
    selectedNodeId,
    hoveredNodeId,
    blastRadius,
    pathTrace,
    simulation,
    activeCommit,
    nodeScaleMultiplier,
    languageFilter,
    folderFilter,
  ])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    fresnelMatRef.current.uniforms.uTime.value = t

    if (ringOuterRef.current) {
      ringOuterRef.current.rotation.z = t * 0.9
      ringOuterRef.current.rotation.x = Math.PI * 0.42 + Math.sin(t * 0.7) * 0.12
    }
    if (ringInnerRef.current) {
      ringInnerRef.current.rotation.z = -t * 1.25
      ringInnerRef.current.rotation.y = Math.cos(t * 0.8) * 0.4
    }
    if (shockwaveRef.current) {
      const pulse = (t * 0.85) % 1
      shockwaveRef.current.scale.setScalar(1 + pulse * 4.5)
      const swMat = shockwaveRef.current.material as THREE.MeshBasicMaterial
      swMat.opacity = (1 - pulse) * 0.35
    }

    const buf = buffersRef.current
    const mesh = instancedRef.current
    const fMesh = fresnelInstancedRef.current
    if (!mesh || !fMesh || buf.dirtyFrames <= 0) return

    buf.dirtyFrames -= 1
    const lerpRate = Math.min(1, delta * 9.5)
    let needsMatrixUpdate = false
    let needsColorUpdate = false
    const forceSync = buf.dirtyFrames >= 63

    for (let i = 0; i < nodes.length; i++) {
      const cs = buf.currentScales[i]
      const ts = buf.targetScales[i]
      if (Math.abs(cs - ts) > 0.002 || forceSync) {
        buf.currentScales[i] = cs + (ts - cs) * lerpRate
        needsMatrixUpdate = true
      }

      const dx = buf.targetPos[i * 3] - buf.currentPos[i * 3]
      const dy = buf.targetPos[i * 3 + 1] - buf.currentPos[i * 3 + 1]
      const dz = buf.targetPos[i * 3 + 2] - buf.currentPos[i * 3 + 2]
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0.01 || forceSync) {
        buf.currentPos[i * 3] += dx * lerpRate
        buf.currentPos[i * 3 + 1] += dy * lerpRate
        buf.currentPos[i * 3 + 2] += dz * lerpRate
        needsMatrixUpdate = true
      }

      const dr = buf.targetColors[i * 3] - buf.currentColors[i * 3]
      const dg = buf.targetColors[i * 3 + 1] - buf.currentColors[i * 3 + 1]
      const db = buf.targetColors[i * 3 + 2] - buf.currentColors[i * 3 + 2]
      if (Math.abs(dr) + Math.abs(dg) + Math.abs(db) > 0.004 || forceSync) {
        buf.currentColors[i * 3] += dr * lerpRate
        buf.currentColors[i * 3 + 1] += dg * lerpRate
        buf.currentColors[i * 3 + 2] += db * lerpRate
        TMP_COLOR.setRGB(
          buf.currentColors[i * 3],
          buf.currentColors[i * 3 + 1],
          buf.currentColors[i * 3 + 2],
        )
        mesh.setColorAt(i, TMP_COLOR)
        needsColorUpdate = true
      }

      if (needsMatrixUpdate || forceSync) {
        DUMMY.position.set(buf.currentPos[i * 3], buf.currentPos[i * 3 + 1], buf.currentPos[i * 3 + 2])
        DUMMY.scale.setScalar(buf.currentScales[i])
        DUMMY.updateMatrix()
        mesh.setMatrixAt(i, DUMMY.matrix)

        DUMMY.scale.setScalar(buf.rimScales[i])
        DUMMY.updateMatrix()
        fMesh.setMatrixAt(i, DUMMY.matrix)
      }
    }

    if (needsMatrixUpdate || forceSync) {
      mesh.instanceMatrix.needsUpdate = true
      fMesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    if (needsColorUpdate && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  })

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  )
  const hoveredNode = useMemo(
    () => nodes.find((n) => n.id === hoveredNodeId) ?? null,
    [nodes, hoveredNodeId],
  )

  const labeledNodes = useMemo(() => {
    if (!showLabels) return []
    const visibleFilter = (n: FileNode) =>
      n.id !== hoveredNodeId && (!activeCommit || activeCommit.visibleNodeIds.has(n.id))

    if (pathTrace?.found) {
      const pSet = new Set(pathTrace.nodePath)
      return nodes.filter((n) => pSet.has(n.id) && visibleFilter(n))
    }
    if (selectedNode) {
      const neighbors = new Set<string>([selectedNode.id])
      for (const id of selectedNode.importedBy.slice(0, 4)) neighbors.add(id)
      for (const id of selectedNode.imports.slice(0, 3)) neighbors.add(id)
      return nodes.filter((n) => neighbors.has(n.id) && visibleFilter(n))
    }
    if (xRayMode === 'health') {
      return nodes
        .filter((n) => (n.role === 'cycle' || n.role === 'god' || n.role === 'hub') && visibleFilter(n))
        .slice(0, 6)
    }
    if (xRayMode === 'complexity') {
      return [...nodes]
        .filter(visibleFilter)
        .sort((a, b) => b.complexityScore - a.complexityScore)
        .slice(0, 6)
    }
    return [...nodes]
      .filter((n) => (n.importedBy.length >= 2 || nodes.length <= 16) && visibleFilter(n))
      .sort((a, b) => b.importedBy.length - a.importedBy.length || b.linesOfCode - a.linesOfCode)
      .slice(0, 6)
  }, [showLabels, activeCommit, pathTrace, selectedNode, nodes, hoveredNodeId, xRayMode])

  const getPanX = (node: FileNode): number => {
    const p = layoutMode === 'strata' ? node.strataPosition : node.position
    TMP_VEC.set(p[0], p[1], p[2]).project(camera)
    return Math.max(-1, Math.min(1, TMP_VEC.x))
  }

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (e.instanceId === undefined) return
    const node = nodes[e.instanceId]
    if (!node || (activeCommit && !activeCommit.visibleNodeIds.has(node.id))) return
    if (hoveredNodeId !== node.id) {
      document.body.style.cursor = 'pointer'
      onHoverNode(node.id)
      spatialAudio.playHover(getPanX(node), 1 - node.complexity * 0.7)
    }
  }

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto'
    onHoverNode(null)
  }

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.instanceId === undefined) return
    const node = nodes[e.instanceId]
    if (!node || (activeCommit && !activeCommit.visibleNodeIds.has(node.id))) return
    spatialAudio.playSelect(getPanX(node))
    onSelectNode(node.id)
  }

  const isSelectedVisible = Boolean(
    selectedNode && (!activeCommit || activeCommit.visibleNodeIds.has(selectedNode.id)),
  )
  const isHoveredVisible = Boolean(
    hoveredNode && (!activeCommit || activeCommit.visibleNodeIds.has(hoveredNode.id)),
  )

  const selPos =
    isSelectedVisible && selectedNode
      ? layoutMode === 'strata'
        ? selectedNode.strataPosition
        : selectedNode.position
      : null
  const hovPos =
    isHoveredVisible && hoveredNode
      ? layoutMode === 'strata'
        ? hoveredNode.strataPosition
        : hoveredNode.position
      : null

  return (
    <group>
      <instancedMesh
        ref={instancedRef}
        args={[sphereGeo, undefined, Math.max(1, nodes.length)]}
        frustumCulled={false}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <meshPhysicalMaterial
          color="#ffffff"
          roughness={0.22}
          metalness={0.34}
          clearcoat={0.68}
          clearcoatRoughness={0.18}
        />
      </instancedMesh>

      <instancedMesh
        ref={fresnelInstancedRef}
        args={[fresnelGeo, fresnelMaterial, Math.max(1, nodes.length)]}
        frustumCulled={false}
        raycast={() => null}
      />

      {selectedNode && selPos && (
        <group position={selPos}>
          <mesh ref={ringOuterRef} raycast={() => null}>
            <torusGeometry args={[selectedNode.radius * 2.15, 0.045, 10, 40]} />
            <meshBasicMaterial color="#7dd3fc" toneMapped={false} transparent opacity={0.92} />
          </mesh>
          <mesh ref={ringInnerRef} raycast={() => null}>
            <torusGeometry args={[selectedNode.radius * 1.72, 0.03, 8, 32]} />
            <meshBasicMaterial color="#c084fc" toneMapped={false} transparent opacity={0.75} />
          </mesh>
          {xRayMode === 'blast' && (
            <mesh ref={shockwaveRef} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <ringGeometry args={[selectedNode.radius * 1.1, selectedNode.radius * 1.25, 40]} />
              <meshBasicMaterial
                color="#ff3b5c"
                side={THREE.DoubleSide}
                transparent
                opacity={0.35}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          )}
        </group>
      )}

      {labeledNodes.map((node) => (
        <NodeBadge key={`badge-${node.id}`} node={node} layoutMode={layoutMode} />
      ))}

      {hoveredNode && hovPos && (
        <Html
          position={[hovPos[0], hovPos[1] + hoveredNode.radius + 1.15, hovPos[2]]}
          center
          style={{ pointerEvents: 'none' }}
        >
          <div className="pointer-events-none select-none whitespace-nowrap rounded-xl border border-slate-700/70 bg-slate-950/90 px-3 py-2 text-left shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: hoveredNode.color, boxShadow: `0 0 8px ${hoveredNode.color}` }}
              />
              <span className="font-mono text-xs font-semibold text-slate-100">{hoveredNode.name}</span>
              <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                {hoveredNode.language}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2.5 text-[11px] text-slate-400">
              <span className="max-w-[200px] truncate">{hoveredNode.folder}</span>
              <span>·</span>
              <span className="text-cyan-300">{formatNumber(hoveredNode.linesOfCode)} LOC</span>
              {hoveredNode.importedBy.length > 0 && (
                <>
                  <span>·</span>
                  <span className="text-amber-300">{hoveredNode.importedBy.length} dependents</span>
                </>
              )}
            </div>
          </div>
        </Html>
      )}
    </group>
  )
}
