import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createNebulaShellMaterial } from '../../shaders/fresnelRimShader'
import type { CommitEpoch, FileNode, FolderNebula, LayoutMode, XRayMode } from '../../types/galaxy'

interface FolderNebulaeProps {
  folders: FolderNebula[]
  nodes: FileNode[]
  xRayMode: XRayMode
  layoutMode: LayoutMode
  activeCommit: CommitEpoch | null
  hasSelection: boolean
  hasPathTrace: boolean
}

function createFolderLabelTexture(label: string, colorHex: string, fileCount: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext('2d')!

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  const display = label.length > 26 ? `…${label.slice(-25)}` : label
  const text = `${display}  ·  ${fileCount}`
  ctx.font = '600 26px Inter, system-ui, -apple-system, sans-serif'
  const textWidth = Math.min(440, ctx.measureText(text).width)
  const pillW = textWidth + 46
  const pillH = 52
  const x = (canvas.width - pillW) / 2
  const y = (canvas.height - pillH) / 2

  ctx.fillStyle = 'rgba(6, 11, 25, 0.78)'
  ctx.beginPath()
  ctx.roundRect(x, y, pillW, pillH, 26)
  ctx.fill()

  ctx.strokeStyle = `${colorHex}70`
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = colorHex
  ctx.beginPath()
  ctx.arc(x + 22, canvas.height / 2, 6, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#e2e8f0'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(text, x + 36, canvas.height / 2 + 1)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

interface SingleNebulaProps {
  folder: FolderNebula
  visibleCount: number
  showLabel: boolean
  dimmed: boolean
}

function SingleNebula({ folder, visibleCount, showLabel, dimmed }: SingleNebulaProps) {
  const shellMeshRef = useRef<THREE.Mesh>(null)
  const ringObjRef = useRef<THREE.LineLoop>(null)

  const material = useMemo(() => createNebulaShellMaterial(folder.color), [folder.color])

  const ringGeometry = useMemo(() => {
    const pts: THREE.Vector3[] = []
    const segs = 56
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)))
    }
    return new THREE.BufferGeometry().setFromPoints(pts)
  }, [])

  const ringMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: folder.color,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [folder.color],
  )

  const labelTexture = useMemo(
    () => (showLabel ? createFolderLabelTexture(folder.name, folder.color, visibleCount) : null),
    [visibleCount, folder.name, folder.color, showLabel],
  )

  useEffect(() => {
    return () => {
      material.dispose()
      ringGeometry.dispose()
      ringMaterial.dispose()
      labelTexture?.dispose()
    }
  }, [material, ringGeometry, ringMaterial, labelTexture])

  useFrame((state) => {
    const shellMat = shellMeshRef.current?.material as THREE.ShaderMaterial | undefined
    if (shellMat?.uniforms) {
      shellMat.uniforms.uTime.value = state.clock.elapsedTime
      const targetOpacity = dimmed ? 0.025 : 0.12
      shellMat.uniforms.uOpacity.value += (targetOpacity - shellMat.uniforms.uOpacity.value) * 0.1
    }
    const lineMat = ringObjRef.current?.material as THREE.LineBasicMaterial | undefined
    if (lineMat) {
      lineMat.opacity += ((dimmed ? 0.03 : 0.18) - lineMat.opacity) * 0.1
    }
  })

  const tiltX = ((folder.depth % 3) - 1) * 0.22
  const tiltZ = ((folder.name.length % 5) - 2) * 0.14

  return (
    <group position={folder.center}>
      <mesh ref={shellMeshRef} material={material} scale={folder.radius} renderOrder={1}>
        <sphereGeometry args={[1, 18, 14]} />
      </mesh>
      {visibleCount >= 2 && (
        <lineLoop
          ref={ringObjRef}
          geometry={ringGeometry}
          material={ringMaterial}
          scale={folder.radius * 0.92}
          rotation={[tiltX, 0, tiltZ]}
        />
      )}
      {labelTexture && !dimmed && (
        <sprite position={[0, folder.radius * 0.78 + 1.1, 0]} scale={[7.2, 1.35, 1]}>
          <spriteMaterial map={labelTexture} transparent depthWrite={false} opacity={0.88} />
        </sprite>
      )}
    </group>
  )
}

export function FolderNebulae({
  folders,
  nodes,
  xRayMode,
  layoutMode,
  activeCommit,
  hasSelection,
  hasPathTrace,
}: FolderNebulaeProps) {
  const visibleEntries = useMemo(() => {
    if (!activeCommit) {
      return folders.map((folder) => ({ folder, visibleCount: folder.fileCount }))
    }
    const countsByFolder = new Map<string, number>()
    for (const n of nodes) {
      if (activeCommit.visibleNodeIds.has(n.id)) {
        countsByFolder.set(n.folder, (countsByFolder.get(n.folder) ?? 0) + 1)
      }
    }
    return folders
      .filter((f) => (countsByFolder.get(f.id) ?? 0) > 0)
      .map((folder) => ({ folder, visibleCount: countsByFolder.get(folder.id) ?? 0 }))
  }, [folders, nodes, activeCommit])

  const topLabelIds = useMemo(() => {
    const sorted = [...visibleEntries]
      .filter((entry) => entry.visibleCount >= 2 || visibleEntries.length <= 10)
      .sort((a, b) => b.visibleCount - a.visibleCount || b.folder.totalLoc - a.folder.totalLoc)
      .slice(0, 12)
    return new Set(sorted.map((entry) => entry.folder.id))
  }, [visibleEntries])

  const dimmed = layoutMode === 'strata' || hasPathTrace || (xRayMode === 'blast' && hasSelection)

  return (
    <group>
      {visibleEntries.map(({ folder, visibleCount }) => (
        <SingleNebula
          key={folder.id}
          folder={folder}
          visibleCount={visibleCount}
          showLabel={topLabelIds.has(folder.id)}
          dimmed={dimmed}
        />
      ))}
    </group>
  )
}
