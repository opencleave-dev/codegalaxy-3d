import { Html } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { spatialAudio } from '../../audio/spatialAudio'
import { createFresnelRimMaterial } from '../../shaders/fresnelRimShader'
import type { BlastRadiusResult, FileNode, XRayMode } from '../../types/galaxy'
import { complexityToHex, formatNumber } from '../../utils/format'

interface FileNodesProps {
  nodes: FileNode[]
  xRayMode: XRayMode
  selectedNodeId: string | null
  hoveredNodeId: string | null
  blastRadius: BlastRadiusResult | null
  languageFilter: string | null
  onHoverNode: (id: string | null) => void
  onSelectNode: (id: string) => void
}

const DUMMY = new THREE.Object3D()
const TMP_VEC = new THREE.Vector3()
const TMP_COLOR = new THREE.Color()

export function FileNodes({
  nodes,
  xRayMode,
  selectedNodeId,
  hoveredNodeId,
  blastRadius,
  languageFilter,
  onHoverNode,
  onSelectNode,
}: FileNodesProps) {
  const instancedRef = useRef<THREE.InstancedMesh>(null)
  const glowInstancedRef = useRef<THREE.InstancedMesh>(null)
  const ringRef = useRef<THREE.Mesh>(null)
  const { camera } = useThree()

  const sphereGeo = useMemo(() => new THREE.SphereGeometry(1, 24, 24), [])
  const glowGeo = useMemo(() => new THREE.SphereGeometry(1, 24, 24), [])

  // Fresnel rim materials for selected, hovered, blast-radius downstream, and complexity hotspots
  const selectedFresnelMat = useMemo(() => createFresnelRimMaterial('#38bdf8', 2.2, 2.5), [])
  const hoveredFresnelMat = useMemo(() => createFresnelRimMaterial('#e0f2fe', 2.4, 2.1), [])
  const blastDownFresnelMat = useMemo(() => createFresnelRimMaterial('#ff3b5c', 2.0, 2.4), [])
  const blastUpFresnelMat = useMemo(() => createFresnelRimMaterial('#22d3ee', 2.3, 1.8), [])
  const hotspotFresnelMat = useMemo(() => createFresnelRimMaterial('#ff2a5f', 1.9, 2.3), [])

  const targetColors = useMemo(() => new Float32Array(nodes.length * 3), [nodes.length])
  const currentColors = useMemo(() => new Float32Array(nodes.length * 3), [nodes.length])
  const targetScales = useMemo(() => new Float32Array(nodes.length), [nodes.length])
  const currentScales = useMemo(() => new Float32Array(nodes.length), [nodes.length])
  const glowScales = useMemo(() => new Float32Array(nodes.length), [nodes.length])
  const colorsInitialized = useRef(false)
  const dirtyFramesRef = useRef(45)

  useEffect(() => {
    colorsInitialized.current = false
    dirtyFramesRef.current = 45
  }, [nodes])

  useEffect(() => {
    return () => {
      sphereGeo.dispose()
      glowGeo.dispose()
      selectedFresnelMat.dispose()
      hoveredFresnelMat.dispose()
      blastDownFresnelMat.dispose()
      blastUpFresnelMat.dispose()
      hotspotFresnelMat.dispose()
    }
  }, [
    sphereGeo,
    glowGeo,
    selectedFresnelMat,
    hoveredFresnelMat,
    blastDownFresnelMat,
    blastUpFresnelMat,
    hotspotFresnelMat,
  ])

  // Compute target colors, scales, and selective HDR glow shells whenever state changes
  useEffect(() => {
    const n = nodes.length
    for (let i = 0; i < n; i++) {
      const node = nodes[i]
      const isSelected = node.id === selectedNodeId
      const isHovered = node.id === hoveredNodeId

      let hex = node.color
      let scale = node.radius
      let glow = 0

      if (xRayMode === 'complexity') {
        hex = complexityToHex(node.complexity)
        scale = node.radius * (0.85 + node.complexity * 0.55)
        // Hotspots (>= 0.7) get dedicated GLSL Fresnel rim overlays instead of flat glow sphere
        if (node.complexity >= 0.5 && node.complexity < 0.7) {
          glow = scale * 1.14
        }
      } else if (xRayMode === 'blast' && blastRadius) {
        if (isSelected) {
          hex = '#ffffff'
          scale = node.radius * 1.35
        } else if (blastRadius.downstream.has(node.id)) {
          const hop = blastRadius.downstream.get(node.id) ?? 1
          hex = hop === 1 ? '#ff3b5c' : '#fb923c'
          scale = node.radius * (hop === 1 ? 1.18 : 1.04)
        } else if (blastRadius.upstream.has(node.id)) {
          hex = '#22d3ee'
          scale = node.radius * 1.05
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
            glow = scale * 1.2
          } else {
            hex = '#334155'
            scale = node.radius * 0.72
          }
        } else if (languageFilter && node.language !== languageFilter) {
          hex = '#1e293b'
          scale = node.radius * 0.55
        } else if (node.importedBy.length >= 4 || node.complexity >= 0.8) {
          glow = scale * 1.18
        }
      }

      if (isHovered || isSelected) {
        scale *= 1.18
        // Dedicated Fresnel rim shells handle hovered & selected stars cleanly
        glow = 0
      }

      TMP_COLOR.set(hex)
      targetColors[i * 3] = TMP_COLOR.r
      targetColors[i * 3 + 1] = TMP_COLOR.g
      targetColors[i * 3 + 2] = TMP_COLOR.b
      targetScales[i] = scale
      glowScales[i] = glow

      if (!colorsInitialized.current) {
        currentColors[i * 3] = TMP_COLOR.r
        currentColors[i * 3 + 1] = TMP_COLOR.g
        currentColors[i * 3 + 2] = TMP_COLOR.b
        currentScales[i] = scale
      }
    }

    colorsInitialized.current = true
    dirtyFramesRef.current = 45
  }, [
    nodes,
    xRayMode,
    selectedNodeId,
    hoveredNodeId,
    blastRadius,
    languageFilter,
    targetColors,
    currentColors,
    targetScales,
    currentScales,
    glowScales,
  ])

  // Populate initial transforms once nodes load so raycasting works on frame 0
  useEffect(() => {
    const mesh = instancedRef.current
    const glowMesh = glowInstancedRef.current
    if (!mesh || !glowMesh) return

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      DUMMY.position.set(node.position[0], node.position[1], node.position[2])
      DUMMY.scale.setScalar(node.radius)
      DUMMY.updateMatrix()
      mesh.setMatrixAt(i, DUMMY.matrix)
      mesh.setColorAt(i, TMP_COLOR.set(node.color))

      DUMMY.scale.setScalar(0)
      DUMMY.updateMatrix()
      glowMesh.setMatrixAt(i, DUMMY.matrix)
      glowMesh.setColorAt(i, TMP_COLOR.set(node.color))
    }

    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()

    glowMesh.instanceMatrix.needsUpdate = true
    if (glowMesh.instanceColor) glowMesh.instanceColor.needsUpdate = true
  }, [nodes])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    selectedFresnelMat.uniforms.uTime.value = t
    hoveredFresnelMat.uniforms.uTime.value = t
    blastDownFresnelMat.uniforms.uTime.value = t
    blastUpFresnelMat.uniforms.uTime.value = t
    hotspotFresnelMat.uniforms.uTime.value = t

    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.9
      ringRef.current.rotation.x = Math.PI * 0.42 + Math.sin(t * 0.7) * 0.12
    }

    const mesh = instancedRef.current
    const glowMesh = glowInstancedRef.current
    if (!mesh || !glowMesh) return

    const lerpRate = Math.min(1, delta * 9)
    const forceSync = dirtyFramesRef.current > 0
    if (forceSync) dirtyFramesRef.current -= 1

    let needsMatrixUpdate = forceSync
    let needsColorUpdate = forceSync

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      const cs = currentScales[i]
      const ts = targetScales[i]
      if (Math.abs(cs - ts) > 0.002) {
        currentScales[i] = cs + (ts - cs) * lerpRate
        needsMatrixUpdate = true
      }

      const dr = targetColors[i * 3] - currentColors[i * 3]
      const dg = targetColors[i * 3 + 1] - currentColors[i * 3 + 1]
      const db = targetColors[i * 3 + 2] - currentColors[i * 3 + 2]
      if (Math.abs(dr) + Math.abs(dg) + Math.abs(db) > 0.004 || forceSync) {
        currentColors[i * 3] += dr * lerpRate
        currentColors[i * 3 + 1] += dg * lerpRate
        currentColors[i * 3 + 2] += db * lerpRate
        TMP_COLOR.setRGB(currentColors[i * 3], currentColors[i * 3 + 1], currentColors[i * 3 + 2])
        mesh.setColorAt(i, TMP_COLOR)
        glowMesh.setColorAt(
          i,
          TMP_COLOR.clone().multiplyScalar(xRayMode === 'complexity' ? 1.85 : 1.55),
        )
        needsColorUpdate = true
      }

      if (forceSync || needsMatrixUpdate || glowScales[i] > 0) {
        DUMMY.position.set(node.position[0], node.position[1], node.position[2])
        DUMMY.scale.setScalar(currentScales[i])
        DUMMY.updateMatrix()
        mesh.setMatrixAt(i, DUMMY.matrix)

        const pulse = glowScales[i] > 0 ? 1 + Math.sin(t * 3.2 + i * 0.7) * 0.08 : 0
        DUMMY.scale.setScalar(glowScales[i] * pulse)
        DUMMY.updateMatrix()
        glowMesh.setMatrixAt(i, DUMMY.matrix)
      }
    }

    if (needsMatrixUpdate || nodes.length > 0) {
      mesh.instanceMatrix.needsUpdate = true
      glowMesh.instanceMatrix.needsUpdate = true
    }
    if (needsColorUpdate) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      if (glowMesh.instanceColor) glowMesh.instanceColor.needsUpdate = true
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

  // Hero Fresnel rim overlays for Blast Radius / Complexity hotspots (capped for 60 FPS)
  const fresnelHighlights = useMemo(() => {
    const items: Array<{ node: FileNode; kind: 'down' | 'up' | 'hotspot' }> = []
    if (xRayMode === 'blast' && blastRadius) {
      for (const node of nodes) {
        if (node.id === selectedNodeId) continue
        if (blastRadius.downstream.has(node.id)) {
          items.push({ node, kind: 'down' })
        } else if (blastRadius.upstream.has(node.id)) {
          items.push({ node, kind: 'up' })
        }
      }
    } else if (xRayMode === 'complexity') {
      for (const node of nodes) {
        if (node.complexity >= 0.7) {
          items.push({ node, kind: 'hotspot' })
        }
      }
    }
    return items.slice(0, 48)
  }, [nodes, xRayMode, blastRadius, selectedNodeId])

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

      {/* Selective HDR Additive Glow Cores for hotspots & active hubs */}
      <instancedMesh
        ref={glowInstancedRef}
        args={[glowGeo, undefined, Math.max(1, nodes.length)]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Custom GLSL Fresnel Rim-Lighting overlays for Blast Radius / Complexity Hotspots */}
      {fresnelHighlights.map(({ node, kind }) => (
        <mesh
          key={`fresnel-${node.id}`}
          geometry={sphereGeo}
          material={
            kind === 'down'
              ? blastDownFresnelMat
              : kind === 'up'
                ? blastUpFresnelMat
                : hotspotFresnelMat
          }
          position={node.position}
          scale={node.radius * 1.38}
          raycast={() => null}
        />
      ))}

      {/* Hovered Node Fresnel Rim Shell */}
      {hoveredNode && hoveredNode.id !== selectedNodeId && (
        <mesh
          geometry={sphereGeo}
          material={hoveredFresnelMat}
          position={hoveredNode.position}
          scale={hoveredNode.radius * 1.55}
          raycast={() => null}
        />
      )}

      {/* Selected Node Fresnel Rim Shell + Orbital Telemetry Ring */}
      {selectedNode && (
        <group position={selectedNode.position}>
          <mesh
            geometry={sphereGeo}
            material={selectedFresnelMat}
            scale={selectedNode.radius * 1.72}
            raycast={() => null}
          />
          <mesh ref={ringRef} raycast={() => null}>
            <torusGeometry args={[selectedNode.radius * 2.15, 0.045, 12, 48]} />
            <meshBasicMaterial color="#7dd3fc" toneMapped={false} transparent opacity={0.9} />
          </mesh>
        </group>
      )}

      {/* Single crisp floating tooltip above hovered file node */}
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
