import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type {
  BlastRadiusResult,
  CommitEpoch,
  DependencyPathResult,
  LayoutMode,
  RefactorSimulation,
  RepoGraph,
  VisualTuning,
  XRayMode,
} from '../../types/galaxy'
import { CosmicBackdrop } from './CosmicBackdrop'
import { EnergyBeams } from './EnergyBeams'
import { FileNodes } from './FileNodes'
import { FolderNebulae } from './FolderNebulae'

export interface TeleportTarget {
  position: [number, number, number]
  lookAt: [number, number, number]
  nonce: number
}

interface GalaxyCanvasProps {
  graph: RepoGraph
  xRayMode: XRayMode
  layoutMode: LayoutMode
  selectedNodeId: string | null
  hoveredNodeId: string | null
  blastRadius: BlastRadiusResult | null
  pathTrace: DependencyPathResult | null
  simulation: RefactorSimulation | null
  activeCommit: CommitEpoch | null
  tuning: VisualTuning
  languageFilter: string | null
  folderFilter: string | null
  autoOrbit: boolean
  showLabels: boolean
  teleportTarget: TeleportTarget | null
  snapshotNonce: number
  onHoverNode: (id: string | null) => void
  onSelectNode: (id: string | null) => void
  onFpsSample: (fps: number) => void
  onSnapshotDataUrl: (dataUrl: string) => void
}

interface CameraRigProps {
  autoOrbit: boolean
  orbitSpeed: number
  teleportTarget: TeleportTarget | null
  snapshotNonce: number
  onFpsSample: (fps: number) => void
  onSnapshotDataUrl: (dataUrl: string) => void
}

function createStrataLabelTexture(label: string, colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 80
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  ctx.font = '700 22px Inter, system-ui, -apple-system, sans-serif'
  const w = Math.min(440, ctx.measureText(label).width) + 42
  const h = 42
  const x = (canvas.width - w) / 2
  const y = (canvas.height - h) / 2

  ctx.fillStyle = 'rgba(5, 10, 24, 0.82)'
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 21)
  ctx.fill()

  ctx.strokeStyle = `${colorHex}66`
  ctx.lineWidth = 1.75
  ctx.stroke()

  ctx.fillStyle = colorHex
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function StrataGuides({ visible, radius, nodeCount }: { visible: boolean; radius: number; nodeCount: number }) {
  const ringGeo = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)))
    }
    return new THREE.BufferGeometry().setFromPoints(pts)
  }, [])

  const layerLabels = useMemo(
    () => [
      { id: 'entry', text: 'ENTRY & UI CONSUMERS', color: '#818cf8', tex: createStrataLabelTexture('ENTRY & UI CONSUMERS', '#818cf8') },
      { id: 'domain', text: 'SERVICES & MIDDLEWARE', color: '#38bdf8', tex: createStrataLabelTexture('SERVICES & MIDDLEWARE', '#38bdf8') },
      { id: 'core', text: 'CORE FOUNDATIONS', color: '#2dd4bf', tex: createStrataLabelTexture('CORE FOUNDATIONS', '#2dd4bf') },
    ],
    [],
  )

  useEffect(() => {
    return () => {
      ringGeo.dispose()
      for (const lbl of layerLabels) lbl.tex.dispose()
    }
  }, [ringGeo, layerLabels])

  if (!visible) return null

  const strataHeight = Math.max(22, Math.min(42, 16 + Math.sqrt(Math.max(1, nodeCount)) * 2.2))
  const half = strataHeight * 0.42
  const ys = [half, 0, -half]

  return (
    <group>
      {layerLabels.map((lvl, idx) => (
        <group key={lvl.id} position={[0, ys[idx], 0]}>
          <lineLoop geometry={ringGeo} scale={radius}>
            <lineBasicMaterial color={lvl.color} transparent opacity={0.22} depthWrite={false} />
          </lineLoop>
          <sprite position={[-radius * 0.88, 1.2, 0]} scale={[8.8, 1.38, 1]}>
            <spriteMaterial map={lvl.tex} transparent depthWrite={false} opacity={0.86} />
          </sprite>
        </group>
      ))}
    </group>
  )
}

function CameraRig({
  autoOrbit,
  orbitSpeed,
  teleportTarget,
  snapshotNonce,
  onFpsSample,
  onSnapshotDataUrl,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const { camera, gl } = useThree()

  const activeFlyRef = useRef<{
    camPos: THREE.Vector3
    lookAt: THREE.Vector3
    active: boolean
  }>({
    camPos: new THREE.Vector3(0, 20, 56),
    lookAt: new THREE.Vector3(0, 0, 0),
    active: false,
  })

  const isUserDraggingRef = useRef(false)
  const fpsAccum = useRef({ frames: 0, elapsed: 0 })
  const pendingSnapshotRef = useRef(false)

  useEffect(() => {
    if (!teleportTarget) return
    activeFlyRef.current = {
      camPos: new THREE.Vector3(...teleportTarget.position),
      lookAt: new THREE.Vector3(...teleportTarget.lookAt),
      active: true,
    }
  }, [teleportTarget])

  useEffect(() => {
    if (snapshotNonce > 0) {
      pendingSnapshotRef.current = true
    }
  }, [snapshotNonce])

  // Priority 2 runs right after EffectComposer (priority 1) renders to the backbuffer
  useFrame(() => {
    if (!pendingSnapshotRef.current) return
    pendingSnapshotRef.current = false
    try {
      onSnapshotDataUrl(gl.domElement.toDataURL('image/png'))
    } catch {
      // Ignore tainted canvas errors if any
    }
  }, 2)

  useFrame((_, delta) => {
    fpsAccum.current.frames += 1
    fpsAccum.current.elapsed += delta
    if (fpsAccum.current.elapsed >= 0.6) {
      const fps = Math.round(fpsAccum.current.frames / fpsAccum.current.elapsed)
      onFpsSample(Math.min(144, fps))
      fpsAccum.current.frames = 0
      fpsAccum.current.elapsed = 0
    }

    const controls = controlsRef.current
    if (!controls) return

    const fly = activeFlyRef.current
    controls.autoRotate = autoOrbit && !isUserDraggingRef.current && !fly.active
    if (fly.active) {
      const t = 1 - Math.exp(-5.6 * Math.min(delta, 0.05))
      camera.position.lerp(fly.camPos, t)
      controls.target.lerp(fly.lookAt, t)
      controls.update()

      if (
        camera.position.distanceTo(fly.camPos) < 0.08 &&
        controls.target.distanceTo(fly.lookAt) < 0.08
      ) {
        fly.active = false
      }
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.055}
      rotateSpeed={0.68}
      zoomSpeed={0.92}
      panSpeed={0.75}
      minDistance={3.5}
      maxDistance={190}
      autoRotate={autoOrbit}
      autoRotateSpeed={0.48 * orbitSpeed}
      onStart={() => {
        isUserDraggingRef.current = true
        activeFlyRef.current.active = false
      }}
      onEnd={() => {
        isUserDraggingRef.current = false
      }}
    />
  )
}

export function GalaxyCanvas({
  graph,
  xRayMode,
  layoutMode,
  selectedNodeId,
  hoveredNodeId,
  blastRadius,
  pathTrace,
  simulation,
  activeCommit,
  tuning,
  languageFilter,
  folderFilter,
  autoOrbit,
  showLabels,
  teleportTarget,
  snapshotNonce,
  onHoverNode,
  onSelectNode,
  onFpsSample,
  onSnapshotDataUrl,
}: GalaxyCanvasProps) {
  const strataRadius = Math.max(24, Math.pow(graph.nodes.length, 0.45) * 7.2)

  return (
    <div className="absolute inset-0 h-full w-full">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 20, 56], fov: 46, near: 0.1, far: 650 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.NoToneMapping,
          preserveDrawingBuffer: false,
        }}
        onPointerMissed={() => {
          onSelectNode(null)
        }}
      >
        <color attach="background" args={['#02040a']} />
        <fogExp2 attach="fog" args={['#020512', 0.0028]} />

        <ambientLight intensity={0.48} />
        <directionalLight position={[38, 48, 32]} intensity={1.75} color="#e0f2fe" />
        <directionalLight position={[-36, -24, -28]} intensity={0.95} color="#a855f7" />
        <pointLight position={[0, 6, 0]} intensity={1.25} distance={95} color="#38bdf8" />

        <CosmicBackdrop />

        <StrataGuides visible={layoutMode === 'strata'} radius={strataRadius} nodeCount={graph.nodes.length} />

        <FolderNebulae
          folders={graph.folders}
          nodes={graph.nodes}
          xRayMode={xRayMode}
          layoutMode={layoutMode}
          activeCommit={activeCommit}
          hasSelection={Boolean(selectedNodeId)}
          hasPathTrace={Boolean(pathTrace?.found)}
        />

        <EnergyBeams
          edges={graph.edges}
          nodeMap={graph.nodeMap}
          xRayMode={xRayMode}
          layoutMode={layoutMode}
          selectedNodeId={selectedNodeId}
          hoveredNodeId={hoveredNodeId}
          blastRadius={blastRadius}
          pathTrace={pathTrace}
          diagnostics={graph.diagnostics}
          simulation={simulation}
          activeCommit={activeCommit}
          languageFilter={languageFilter}
          folderFilter={folderFilter}
        />

        <FileNodes
          nodes={graph.nodes}
          xRayMode={xRayMode}
          layoutMode={layoutMode}
          selectedNodeId={selectedNodeId}
          hoveredNodeId={hoveredNodeId}
          blastRadius={blastRadius}
          pathTrace={pathTrace}
          simulation={simulation}
          activeCommit={activeCommit}
          nodeScaleMultiplier={tuning.nodeScale}
          languageFilter={languageFilter}
          folderFilter={folderFilter}
          showLabels={showLabels}
          onHoverNode={onHoverNode}
          onSelectNode={(id) => onSelectNode(id)}
        />

        <CameraRig
          autoOrbit={autoOrbit}
          orbitSpeed={tuning.orbitSpeed}
          teleportTarget={teleportTarget}
          snapshotNonce={snapshotNonce}
          onFpsSample={onFpsSample}
          onSnapshotDataUrl={onSnapshotDataUrl}
        />

        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom
            luminanceThreshold={0.92}
            luminanceSmoothing={0.28}
            intensity={tuning.bloomIntensity}
            radius={0.72}
            levels={4}
            resolutionScale={0.5}
            mipmapBlur
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette eskil={false} offset={0.22} darkness={0.62} />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
