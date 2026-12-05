import { Html } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { spatialAudio } from '../../audio/spatialAudio'
import { createInstancedFresnelMaterial } from '../../shaders/fresnelRimShader'
import type { BlastRadiusResult, FileNode, XRayMode } from '../../types/galaxy'
import { complexityToHex, formatNumber } from '../../utils/format'

interface FileNodesProps {
  nodes: FileNode[]
  xRayMode: XRayMode
  selectedNodeId: string | null
  hoveredNodeId: string | null
  blastRadius: BlastRadiusResult | null
  languageFilter: string | null
  showLabels: boolean
  onHoverNode: (id: string | null) => void
  onSelectNode: (id: string) => void
}

const DUMMY = new THREE.Object3D()
const TMP_VEC = new THREE.Vector3()
const TMP_COLOR = new THREE.Color()

interface NodeAnimBuffers {
  targetColors: Float32Array
  currentColors: Float32Array
  targetScales: Float32Array
  currentScales: Float32Array
  rimScales: Float32Array
  rimColors: Float32Array
  rimIntensities: Float32Array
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

function NodeBadge({ node }: { node: FileNode }) {
  const texture = useMemo(() => createNodeLabelTexture(node.name, node.color), [node.name, node.color])

  useEffect(() => {
    return () => texture.dispose()
  }, [texture])

  return (
    <sprite
      position={[node.position[0], node.position[1] + node.radius * 1.45 + 1.05, node.position[2]]}
      scale={[6.0, 1.12, 1]}
      renderOrder={5}
    >
      <spriteMaterial map={texture} transparent depthWrite={false} opacity={0.92} />
    </sprite>
  )
}

export function FileNodes({
  nodes,
  xRayMode,
  selectedNodeId,
  hoveredNodeId,
  blastRadius,
  languageFilter,
  showLabels,
  onHoverNode,
  onSelectNode,
}: FileNodesProps) {
  const instancedRef = useRef<THREE.InstancedMesh>(null)
  const fresnelInstancedRef = useRef<THREE.InstancedMesh>(null)
  const ringRef = useRef<THREE.Mesh>(null)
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
    targetColors: new Float32Array(0),
    currentColors: new Float32Array(0),
    targetScales: new Float32Array(0),
    currentScales: new Float32Array(0),
    rimScales: new Float32Array(0),
    rimColors: new Float32Array(0),
    rimIntensities: new Float32Array(0),
    initialized: false,
    dirtyFrames: 45,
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

  // Reallocate buffers and initialize instanced meshes when node list changes
  useEffect(() => {
    const n = nodes.length
    const count = Math.max(1, n)
    buffersRef.current = {
      targetColors: new Float32Array(count * 3),
      currentColors: new Float32Array(count * 3),
      targetScales: new Float32Array(count),
      currentScales: new Float32Array(count),
      rimScales: new Float32Array(count),
      rimColors: new Float32Array(count * 3),
      rimIntensities: new Float32Array(count),
      initialized: false,
      dirtyFrames: 45,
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

  // Recompute visual target colors, scales, and unified Fresnel rim attributes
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

    for (let i = 0; i < n; i++) {
      const node = nodes[i]
      const isSelected = node.id === selectedNodeId
      const isHovered = node.id === hoveredNodeId

      let hex = node.color
      let scale = node.radius
      let rimScale = 0
      let rimHex = node.color
      let rimInt = 0

      if (xRayMode === 'complexity') {
        hex = complexityToHex(node.complexity)
        scale = node.radius * (0.85 + node.complexity * 0.55)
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
          scale = node.radius * 1.35
        } else if (blastRadius.downstream.has(node.id)) {
          const hop = blastRadius.downstream.get(node.id) ?? 1
          hex = hop === 1 ? '#ff3b5c' : '#fb923c'
          scale = node.radius * (hop === 1 ? 1.18 : 1.04)
          rimScale = scale * 1.36
          rimHex = hop === 1 ? '#ff3b5c' : '#fb923c'
          rimInt = hop === 1 ? 2.4 : 1.8
        } else if (blastRadius.upstream.has(node.id)) {
          hex = '#22d3ee'
          scale = node.radius * 1.05
          rimScale = scale * 1.34
          rimHex = '#22d3ee'
          rimInt = 1.8
        } else {
          hex = '#1e293b'
          scale = node.radius * 0.52
        }
      } else {
        // Cosmos default mode
        if (selectedNodeId && node.id !== selectedNodeId) {
          const selNode = nodes.find((x) => x.id === selectedNodeId)
          const isConnected =
            selNode && (selNode.imports.includes(node.id) || selNode.importedBy.includes(node.id))
          if (isConnected) {
            scale = node.radius * 1.15
            rimScale = scale * 1.34
            rimHex = node.color
            rimInt = 1.75
          } else {
            hex = '#334155'
            scale = node.radius * 0.72
          }
        } else if (languageFilter && node.language !== languageFilter) {
          hex = '#1e293b'
          scale = node.radius * 0.55
        } else if (node.importedBy.length >= 4 || node.complexity >= 0.78) {
          rimScale = scale * 1.32
          rimHex = node.color
          rimInt = 1.65
        }
      }

      if (isHovered && !isSelected) {
        scale *= 1.16
        rimScale = scale * 1.42
        rimHex = '#e0f2fe'
        rimInt = 2.2
      }
      if (isSelected) {
        scale *= 1.18
        rimScale = scale * 1.44
        rimHex = '#38bdf8'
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
    buf.dirtyFrames = 45
  }, [
    nodes,
    xRayMode,
    selectedNodeId,
    hoveredNodeId,
    blastRadius,
    languageFilter,
  ])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    fresnelMatRef.current.uniforms.uTime.value = t

    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.9
      ringRef.current.rotation.x = Math.PI * 0.42 + Math.sin(t * 0.7) * 0.12
    }

    const buf = buffersRef.current
    const mesh = instancedRef.current
    const fMesh = fresnelInstancedRef.current
    if (!mesh || !fMesh || buf.dirtyFrames <= 0) return

    buf.dirtyFrames -= 1
    const lerpRate = Math.min(1, delta * 10)
    let needsMatrixUpdate = false
    let needsColorUpdate = false
    const forceSync = buf.dirtyFrames >= 43

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      const cs = buf.currentScales[i]
      const ts = buf.targetScales[i]
      if (Math.abs(cs - ts) > 0.002 || forceSync) {
        buf.currentScales[i] = cs + (ts - cs) * lerpRate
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
        DUMMY.position.set(node.position[0], node.position[1], node.position[2])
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
    }
    if (needsColorUpdate) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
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
    if (selectedNode) {
      const neighbors = new Set<string>([selectedNode.id])
      for (const id of selectedNode.importedBy.slice(0, 4)) neighbors.add(id)
      for (const id of selectedNode.imports.slice(0, 3)) neighbors.add(id)
      return nodes.filter((n) => neighbors.has(n.id) && n.id !== hoveredNodeId)
    }
    if (xRayMode === 'complexity') {
      return [...nodes]
        .sort((a, b) => b.complexityScore - a.complexityScore)
        .slice(0, 6)
        .filter((n) => n.id !== hoveredNodeId)
    }
    return [...nodes]
      .filter((n) => n.importedBy.length >= 2 || nodes.length <= 16)
      .sort((a, b) => b.importedBy.length - a.importedBy.length || b.linesOfCode - a.linesOfCode)
      .slice(0, 6)
      .filter((n) => n.id !== hoveredNodeId)
  }, [showLabels, selectedNode, nodes, hoveredNodeId, xRayMode])

  const getPanX = (node: FileNode): number => {
    TMP_VEC.set(node.position[0], node.position[1], node.position[2]).project(camera)
    return Math.max(-1, Math.min(1, TMP_VEC.x))
  }

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (e.instanceId === undefined) return
    const node = nodes[e.instanceId]
    if (!node) return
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
    if (!node) return
    spatialAudio.playSelect(getPanX(node))
    onSelectNode(node.id)
  }

  return (
    <group>
      {/* Primary PBR Instanced File Nodes */}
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

      {/* Single Batched Custom GLSL Instanced Fresnel Rim-Lighting Layer */}
      <instancedMesh
        ref={fresnelInstancedRef}
        args={[fresnelGeo, fresnelMaterial, Math.max(1, nodes.length)]}
        frustumCulled={false}
        raycast={() => null}
      />

      {/* Selected Star Orbital Telemetry Ring */}
      {selectedNode && (
        <group position={selectedNode.position}>
          <mesh ref={ringRef} raycast={() => null}>
            <torusGeometry args={[selectedNode.radius * 2.15, 0.045, 10, 40]} />
            <meshBasicMaterial color="#7dd3fc" toneMapped={false} transparent opacity={0.92} />
          </mesh>
        </group>
      )}

      {/* Selective Crisp WebGL Sprite Labels for Hubs & Neighbors */}
      {labeledNodes.map((node) => (
        <NodeBadge key={`badge-${node.id}`} node={node} />
      ))}

      {/* Single Crisp Hover Tooltip */}
      {hoveredNode && (
        <Html
          position={[
            hoveredNode.position[0],
            hoveredNode.position[1] + hoveredNode.radius + 1.15,
            hoveredNode.position[2],
          ]}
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
