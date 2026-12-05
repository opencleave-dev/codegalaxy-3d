import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { BlastRadiusResult, RepoGraph, XRayMode } from '../../types/galaxy'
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
  selectedNodeId: string | null
  hoveredNodeId: string | null
  blastRadius: BlastRadiusResult | null
  languageFilter: string | null
  autoOrbit: boolean
  teleportTarget: TeleportTarget | null
  onHoverNode: (id: string | null) => void
  onSelectNode: (id: string | null) => void
  onFpsSample: (fps: number) => void
}

interface CameraRigProps {
  autoOrbit: boolean
  teleportTarget: TeleportTarget | null
  onFpsSample: (fps: number) => void
}

function CameraRig({ autoOrbit, teleportTarget, onFpsSample }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()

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

  useEffect(() => {
    if (!teleportTarget) return
    activeFlyRef.current = {
      camPos: new THREE.Vector3(...teleportTarget.position),
      lookAt: new THREE.Vector3(...teleportTarget.lookAt),
      active: true,
    }
  }, [teleportTarget])

  useFrame((_, delta) => {
    // Lightweight FPS sampling without triggering React renders on every frame
    fpsAccum.current.frames += 1
    fpsAccum.current.elapsed += delta
    if (fpsAccum.current.elapsed >= 0.65) {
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
      const t = 1 - Math.exp(-5.4 * Math.min(delta, 0.05))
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
      autoRotateSpeed={0.48}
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
  selectedNodeId,
  hoveredNodeId,
  blastRadius,
  languageFilter,
  autoOrbit,
  teleportTarget,
  onHoverNode,
  onSelectNode,
  onFpsSample,
}: GalaxyCanvasProps) {
  return (
    <div className="absolute inset-0 h-full w-full">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 20, 56], fov: 46, near: 0.1, far: 650 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.NoToneMapping,
        }}
        onPointerMissed={() => {
          onSelectNode(null)
        }}
      >
        <color attach="background" args={['#02040a']} />

        {/* Studio PBR Three-Point Cosmic Lighting */}
        <ambientLight intensity={0.48} />
        <directionalLight position={[38, 48, 32]} intensity={1.75} color="#e0f2fe" />
        <directionalLight position={[-36, -24, -28]} intensity={0.95} color="#a855f7" />
        <pointLight position={[0, 6, 0]} intensity={1.25} distance={95} color="#38bdf8" />

        <CosmicBackdrop />

        <FolderNebulae
          folders={graph.folders}
          xRayMode={xRayMode}
          hasSelection={Boolean(selectedNodeId)}
        />

        <EnergyBeams
          edges={graph.edges}
          nodeMap={graph.nodeMap}
          xRayMode={xRayMode}
          selectedNodeId={selectedNodeId}
          hoveredNodeId={hoveredNodeId}
          blastRadius={blastRadius}
          languageFilter={languageFilter}
        />

        <FileNodes
          nodes={graph.nodes}
          xRayMode={xRayMode}
          selectedNodeId={selectedNodeId}
          hoveredNodeId={hoveredNodeId}
          blastRadius={blastRadius}
          languageFilter={languageFilter}
          onHoverNode={onHoverNode}
          onSelectNode={(id) => onSelectNode(id)}
        />

        <CameraRig
          autoOrbit={autoOrbit}
          teleportTarget={teleportTarget}
          onFpsSample={onFpsSample}
        />

        {/* HDR Selective Bloom + ACES Filmic Tone Mapping + Cinematic Vignette */}
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom
            luminanceThreshold={0.92}
            luminanceSmoothing={0.28}
            intensity={1.15}
            radius={0.74}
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
