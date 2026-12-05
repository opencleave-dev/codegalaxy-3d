import { buildRepoGraph } from '../parser/dependencyParser'
import type { RawRepoFile, RepoGraph } from '../types/galaxy'

export interface GitHubPreset {
  label: string
  repo: string
  tagline: string
}

export const GITHUB_PRESETS: GitHubPreset[] = [
  { label: 'pmndrs/zustand', repo: 'pmndrs/zustand', tagline: 'Bear necessities state manager' },
  { label: 'immerjs/immer', repo: 'immerjs/immer', tagline: 'Immutable state via structural sharing' },
  { label: 'pmndrs/valtio', repo: 'pmndrs/valtio', tagline: 'Proxy-state made simple' },
]

// Dynamically bundle CodeGalaxy 3D's own live source files (excluding this file to avoid cycles)
const selfRawModules = import.meta.glob(
  [
    '/src/App.tsx',
    '/src/main.tsx',
    '/src/index.css',
    '/src/types/**/*.ts',
    '/src/utils/**/*.ts',
    '/src/parser/**/*.ts',
    '/src/engine/**/*.ts',
    '/src/shaders/**/*.ts',
    '/src/audio/**/*.ts',
    '/src/components/**/*.{ts,tsx}',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>

export function buildSelfGalaxyGraph(): RepoGraph {
  const rawFiles: RawRepoFile[] = Object.entries(selfRawModules).map(([absPath, content]) => ({
    path: absPath.replace(/^\/+/, ''),
    content,
    sizeBytes: content.length,
  }))

  return buildRepoGraph(rawFiles, {
    name: 'codegalaxy-3d (live self)',
    owner: 'opencleave-dev',
    source: 'self',
    branch: 'main',
    description: 'Live interactive architecture of CodeGalaxy 3D itself, inspected via Vite raw module bundling.',
  })
}

const NEXUS_SAMPLE_FILES: RawRepoFile[] = [
  {
    path: 'package.json',
    sizeBytes: 640,
    content: `{
  "name": "nexus-spatial-engine",
  "version": "2.4.0",
  "type": "module",
  "dependencies": {
    "three": "^0.187.0",
    "react": "^19.3.1",
    "ws": "^8.18.0"
  }
}`,
  },
  {
    path: 'README.md',
    sizeBytes: 1120,
    content: `# Nexus Spatial Engine

Real-time WebGL2 & Rust WASM simulation core with distributed telemetry streaming.

## Subsystems
- \`src/core/EventBus.ts\` — Zero-allocation typed event bus shared across all subsystems
- \`src/renderer/PipelineOrchestrator.ts\` — Multi-pass HDR deferred & bloom pipeline
- \`src/shaders/\` — Custom GLSL atmospheric scattering & plasma beam shaders
- \`crates/physics_core/\` — Rust rigid-body spatial hash solver
- \`server/\` — Python FastAPI & WebSocket telemetry bridge`,
  },
  {
    path: 'src/main.tsx',
    sizeBytes: 580,
    content: `import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppShell } from './ui/AppShell'
import { initTelemetry } from './core/TelemetryClient'
import './ui/theme.css'

initTelemetry({ endpoint: 'wss://telemetry.nexus.dev/stream' })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppShell />
  </StrictMode>,
)`,
  },
  {
    path: 'src/core/EventBus.ts',
    sizeBytes: 1850,
    content: `export type Listener<T> = (payload: T) => void

export interface EngineEvents {
  'frame:tick': { dt: number; elapsed: number }
  'entity:spawn': { id: string; position: [number, number, number] }
  'entity:collide': { a: string; b: string; impulse: number }
  'shader:reload': { programId: string }
  'telemetry:alert': { severity: 'warn' | 'critical'; message: string }
}

/**
 * Central pub/sub event bus powering cross-module orchestration.
 * Modifying this contract impacts nearly every downstream subsystem.
 */
class TypedEventBus {
  private channels = new Map<keyof EngineEvents, Set<Listener<unknown>>>()

  on<K extends keyof EngineEvents>(event: K, fn: Listener<EngineEvents[K]>): () => void {
    const listeners = this.channels.get(event) ?? new Set()
    listeners.add(fn as Listener<unknown>)
    this.channels.set(event, listeners)
    return () => listeners.delete(fn as Listener<unknown>)
  }

  emit<K extends keyof EngineEvents>(event: K, payload: EngineEvents[K]): void {
    const listeners = this.channels.get(event)
    if (!listeners) return
    for (const fn of listeners) {
      fn(payload)
    }
  }

  clear(): void {
    this.channels.clear()
  }
}

export const eventBus = new TypedEventBus()`,
  },
  {
    path: 'src/core/MathTypes.ts',
    sizeBytes: 1240,
    content: `export type Vec3 = [number, number, number]
export type Quat = [number, number, number, number]

export interface Transform {
  position: Vec3
  rotation: Quat
  scale: Vec3
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1)
}

export function distance3D(a: Vec3, b: Vec3): number {
  const dx = a[0] - b[0]
  const dy = a[1] - b[1]
  const dz = a[2] - b[2]
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}`,
  },
  {
    path: 'src/core/ConfigStore.ts',
    sizeBytes: 1120,
    content: `import { eventBus } from './EventBus'

export interface EngineConfig {
  targetFps: number
  hdrBloomThreshold: number
  bloomIntensity: number
  enableSpatialAudio: boolean
  physicsSubsteps: number
}

const DEFAULT_CONFIG: EngineConfig = {
  targetFps: 60,
  hdrBloomThreshold: 1.0,
  bloomIntensity: 1.15,
  enableSpatialAudio: true,
  physicsSubsteps: 4,
}

class ConfigStore {
  private state: EngineConfig = { ...DEFAULT_CONFIG }

  get(): Readonly<EngineConfig> {
    return this.state
  }

  update(patch: Partial<EngineConfig>): void {
    this.state = { ...this.state, ...patch }
    if (patch.hdrBloomThreshold !== undefined) {
      eventBus.emit('shader:reload', { programId: 'hdr-bloom' })
    }
  }
}

export const configStore = new ConfigStore()`,
  },
  {
    path: 'src/core/TelemetryClient.ts',
    sizeBytes: 1450,
    content: `import { eventBus } from './EventBus'
import { configStore } from './ConfigStore'

export interface TelemetryOptions {
  endpoint: string
}

let connected = false

export function initTelemetry(options: TelemetryOptions): void {
  if (connected) return
  connected = true
  const cfg = configStore.get()
  eventBus.on('entity:collide', ({ impulse }) => {
    if (impulse > 45 && cfg.targetFps >= 60) {
      eventBus.emit('telemetry:alert', {
        severity: 'warn',
        message: \`High impulse collision recorded on \${options.endpoint}\`,
      })
    }
  })
}`,
  },
  {
    path: 'src/core/SceneGraph.ts',
    sizeBytes: 1620,
    content: `import { eventBus } from './EventBus'
import type { Transform, Vec3 } from './MathTypes'
import { distance3D } from './MathTypes'

export interface SceneNode {
  id: string
  label: string
  transform: Transform
  children: SceneNode[]
}

export class SceneGraph {
  private nodes = new Map<string, SceneNode>()

  spawn(id: string, label: string, position: Vec3): SceneNode {
    const node: SceneNode = {
      id,
      label,
      transform: { position, rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
      children: [],
    }
    this.nodes.set(id, node)
    eventBus.emit('entity:spawn', { id, position })
    return node
  }

  findNearest(origin: Vec3): SceneNode | null {
    let best: SceneNode | null = null
    let minDist = Infinity
    for (const node of this.nodes.values()) {
      const d = distance3D(origin, node.transform.position)
      if (d < minDist) {
        minDist = d
        best = node
      }
    }
    return best
  }
}`,
  },
  {
    path: 'src/shaders/commonNoise.glsl',
    sizeBytes: 980,
    content: `// Shared procedural Simplex & FBM helpers for Nexus shaders
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float fbm3(vec3 p) {
  float value = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amp * sin(p.x + cos(p.y * 1.3 + p.z));
    p *= 2.04;
    amp *= 0.5;
  }
  return value;
}`,
  },
  {
    path: 'src/shaders/atmosphere.frag',
    sizeBytes: 1120,
    content: `#include "commonNoise.glsl"

uniform float uTime;
uniform vec3 uPrimaryHue;
uniform vec3 uSecondaryHue;
varying vec3 vWorldDir;

void main() {
  float cloud = fbm3(vWorldDir * 2.8 + vec3(uTime * 0.02));
  float horizon = smoothstep(-0.3, 0.75, vWorldDir.y);
  vec3 color = mix(uPrimaryHue, uSecondaryHue, clamp(cloud * 0.5 + 0.5, 0.0, 1.0));
  gl_FragColor = vec4(color * (0.28 + 0.45 * horizon), 1.0);
}`,
  },
  {
    path: 'src/shaders/fresnelRim.frag',
    sizeBytes: 740,
    content: `uniform vec3 uRimColor;
uniform float uRimPower;
uniform float uTime;
varying vec3 vNormalView;
varying vec3 vViewPos;

void main() {
  vec3 viewDir = normalize(-vViewPos);
  float fresnel = pow(1.0 - max(dot(viewDir, normalize(vNormalView)), 0.0), uRimPower);
  float pulse = 0.85 + 0.15 * sin(uTime * 3.6);
  gl_FragColor = vec4(uRimColor * fresnel * pulse * 1.8, fresnel);
}`,
  },
  {
    path: 'src/shaders/plasmaBeam.vert',
    sizeBytes: 620,
    content: `attribute float aProgress;
attribute float aSeed;
uniform float uTime;
varying float vProgress;
varying float vSeed;

void main() {
  vProgress = aProgress;
  vSeed = aSeed;
  vec3 displaced = position + normal * sin(aProgress * 12.0 - uTime * 4.0 + aSeed) * 0.025;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}`,
  },
  {
    path: 'src/renderer/ShaderRegistry.ts',
    sizeBytes: 1320,
    content: `import atmosphereFrag from '../shaders/atmosphere.frag'
import fresnelRimFrag from '../shaders/fresnelRim.frag'
import plasmaBeamVert from '../shaders/plasmaBeam.vert'
import { eventBus } from '../core/EventBus'

export interface ShaderProgramEntry {
  id: string
  source: string
  compiledAt: number
}

class ShaderRegistry {
  private programs = new Map<string, ShaderProgramEntry>()

  boot(): void {
    this.register('atmosphere', atmosphereFrag)
    this.register('fresnel-rim', fresnelRimFrag)
    this.register('plasma-beam', plasmaBeamVert)
  }

  register(id: string, source: string): void {
    this.programs.set(id, { id, source, compiledAt: performance.now() })
    eventBus.emit('shader:reload', { programId: id })
  }
}

export const shaderRegistry = new ShaderRegistry()`,
  },
  {
    path: 'src/renderer/CameraRig.ts',
    sizeBytes: 1460,
    content: `import { clamp, lerp, type Vec3 } from '../core/MathTypes'
import { eventBus } from '../core/EventBus'

export class CameraRig {
  private current: Vec3 = [0, 14, 42]
  private target: Vec3 = [0, 0, 0]
  private damping = 0.08

  constructor() {
    eventBus.on('frame:tick', ({ dt }) => {
      this.step(dt)
    })
  }

  flyTo(destination: Vec3): void {
    this.target = destination
  }

  step(dt: number): Vec3 {
    const t = clamp(dt * 60 * this.damping, 0, 1)
    this.current = [
      lerp(this.current[0], this.target[0], t),
      lerp(this.current[1], this.target[1], t),
      lerp(this.current[2], this.target[2], t),
    ]
    return this.current
  }
}`,
  },
  {
    path: 'src/renderer/PostProcessComposer.ts',
    sizeBytes: 1180,
    content: `import { configStore } from '../core/ConfigStore'
import { eventBus } from '../core/EventBus'

export class PostProcessComposer {
  private bloomEnabled = true
  private vignetteDarkness = 0.55

  configure(): { threshold: number; intensity: number; vignette: number } {
    const cfg = configStore.get()
    eventBus.on('shader:reload', ({ programId }) => {
      if (programId === 'hdr-bloom') {
        this.bloomEnabled = true
      }
    })
    return {
      threshold: this.bloomEnabled ? cfg.hdrBloomThreshold : 99,
      intensity: cfg.bloomIntensity,
      vignette: this.vignetteDarkness,
    }
  }
}`,
  },
  {
    path: 'src/renderer/PipelineOrchestrator.ts',
    sizeBytes: 4250,
    content: `import { eventBus } from '../core/EventBus'
import { configStore } from '../core/ConfigStore'
import { SceneGraph } from '../core/SceneGraph'
import { clamp, distance3D, lerp, type Vec3 } from '../core/MathTypes'
import { shaderRegistry } from './ShaderRegistry'
import { CameraRig } from './CameraRig'
import { PostProcessComposer } from './PostProcessComposer'
import { RigidBodyWorld } from '../physics/RigidBodyWorld'
import { SpatialSoundEngine } from '../audio/SpatialSoundEngine'

export interface RenderStats {
  drawCalls: number
  activeShaders: number
  culledNodes: number
  frameTimeMs: number
}

/**
 * Legacy monolith render pipeline orchestrator — high complexity hotspot!
 * Coordinates culling, physics sync, HDR passes, audio spatialization, and telemetry.
 */
export class PipelineOrchestrator {
  private graph: SceneGraph
  private camera: CameraRig
  private composer: PostProcessComposer
  private physics: RigidBodyWorld
  private audio: SpatialSoundEngine
  private running = false
  private lastTimestamp = 0
  private accumulator = 0

  constructor() {
    this.graph = new SceneGraph()
    this.camera = new CameraRig()
    this.composer = new PostProcessComposer()
    this.physics = new RigidBodyWorld()
    this.audio = new SpatialSoundEngine()
  }

  initialize(): void {
    shaderRegistry.boot()
    const post = this.composer.configure()
    if (post.threshold <= 1.0 && post.intensity > 0.5) {
      this.audio.unlock()
    }
    this.graph.spawn('core-star', 'Nexus Singularity', [0, 0, 0])
    this.running = true
    this.lastTimestamp = performance.now()
  }

  tick(now: number): RenderStats {
    if (!this.running) {
      return { drawCalls: 0, activeShaders: 0, culledNodes: 0, frameTimeMs: 0 }
    }

    const rawDt = (now - this.lastTimestamp) / 1000
    const dt = clamp(rawDt, 0.001, 0.05)
    this.lastTimestamp = now
    this.accumulator += dt

    const cfg = configStore.get()
    const fixedStep = 1 / (cfg.targetFps * Math.max(1, cfg.physicsSubsteps))
    let substeps = 0

    while (this.accumulator >= fixedStep && substeps < 8) {
      this.physics.step(fixedStep)
      this.accumulator -= fixedStep
      substeps++
    }

    const camPos = this.camera.step(dt)
    const nearest = this.graph.findNearest(camPos)
    let culledNodes = 0
    let drawCalls = 12

    if (nearest) {
      const dist = distance3D(camPos, nearest.transform.position)
      if (dist > 140) {
        culledNodes += 18
      } else if (dist > 75) {
        culledNodes += 6
        drawCalls += 14
      } else if (dist > 30) {
        drawCalls += 28
      } else {
        drawCalls += 46
        this.audio.triggerHoverTone(lerp(-1, 1, clamp(dist / 30, 0, 1)))
      }
    }

    for (let pass = 0; pass < 4; pass++) {
      if (pass === 0 && cfg.hdrBloomThreshold > 0.8) {
        drawCalls += 4
      } else if (pass === 1 || pass === 2) {
        drawCalls += 6
      } else {
        drawCalls += 2
      }
    }

    eventBus.emit('frame:tick', { dt, elapsed: now / 1000 })

    return {
      drawCalls,
      activeShaders: 3,
      culledNodes,
      frameTimeMs: Math.round(dt * 10000) / 10,
    }
  }

  focusSector(target: Vec3): void {
    this.camera.flyTo(target)
    this.audio.triggerSelectPulse()
  }
}`,
  },
  {
    path: 'src/physics/SpatialHash.ts',
    sizeBytes: 1100,
    content: `import type { Vec3 } from '../core/MathTypes'

export class SpatialHash {
  private cellSize: number
  private buckets = new Map<string, string[]>()

  constructor(cellSize = 4) {
    this.cellSize = cellSize
  }

  private key(pos: Vec3): string {
    const x = Math.floor(pos[0] / this.cellSize)
    const y = Math.floor(pos[1] / this.cellSize)
    const z = Math.floor(pos[2] / this.cellSize)
    return \`\${x}:\${y}:\${z}\`
  }

  insert(id: string, pos: Vec3): void {
    const k = this.key(pos)
    const arr = this.buckets.get(k) ?? []
    arr.push(id)
    this.buckets.set(k, arr)
  }

  clear(): void {
    this.buckets.clear()
  }
}`,
  },
  {
    path: 'src/physics/RigidBodyWorld.ts',
    sizeBytes: 1380,
    content: `import { eventBus } from '../core/EventBus'
import { clamp, distance3D, type Vec3 } from '../core/MathTypes'
import { SpatialHash } from './SpatialHash'

export interface BodyState {
  id: string
  pos: Vec3
  vel: Vec3
}

export class RigidBodyWorld {
  private bodies: BodyState[] = []
  private hash = new SpatialHash(5)

  addBody(id: string, pos: Vec3): void {
    this.bodies.push({ id, pos, vel: [0, 0, 0] })
  }

  step(dt: number): void {
    this.hash.clear()
    for (const body of this.bodies) {
      body.pos[0] += body.vel[0] * dt
      body.pos[1] += body.vel[1] * dt
      body.pos[2] += body.vel[2] * dt
      this.hash.insert(body.id, body.pos)
    }

    if (this.bodies.length >= 2) {
      const a = this.bodies[0]
      const b = this.bodies[1]
      const d = distance3D(a.pos, b.pos)
      if (d < 1.2) {
        eventBus.emit('entity:collide', { a: a.id, b: b.id, impulse: clamp(12 / Math.max(0.1, d), 1, 100) })
      }
    }
  }
}`,
  },
  {
    path: 'src/audio/SpatialSoundEngine.ts',
    sizeBytes: 1180,
    content: `import { configStore } from '../core/ConfigStore'
import { clamp } from '../core/MathTypes'

export class SpatialSoundEngine {
  private muted = false

  unlock(): void {
    const cfg = configStore.get()
    this.muted = !cfg.enableSpatialAudio
  }

  triggerHoverTone(pan: number): void {
    if (this.muted) return
    const clampedPan = clamp(pan, -1, 1)
    void clampedPan
  }

  triggerSelectPulse(): void {
    if (this.muted) return
  }
}`,
  },
  {
    path: 'src/ai/PathfinderAgent.ts',
    sizeBytes: 1380,
    content: `import { SceneGraph } from '../core/SceneGraph'
import { distance3D, type Vec3 } from '../core/MathTypes'
import { eventBus } from '../core/EventBus'
import { NavigationMesh } from './NavigationMesh'

export class PathfinderAgent {
  private graph: SceneGraph
  private navMesh: NavigationMesh

  constructor(graph: SceneGraph) {
    this.graph = graph
    this.navMesh = new NavigationMesh(this)
  }

  computeNextWaypoint(from: Vec3, goal: Vec3): Vec3 {
    const nearest = this.graph.findNearest(from)
    const dist = distance3D(from, goal)
    if (dist < 0.5 && nearest) {
      eventBus.emit('telemetry:alert', {
        severity: 'warn',
        message: \`Agent arrived near \${nearest.label}\`,
      })
    }
    return this.navMesh.snapToWalkable([
      (from[0] + goal[0]) * 0.5,
      (from[1] + goal[1]) * 0.5,
      (from[2] + goal[2]) * 0.5,
    ])
  }
}`,
  },
  {
    path: 'src/ai/NavigationMesh.ts',
    sizeBytes: 620,
    content: `import type { Vec3 } from '../core/MathTypes'
import { PathfinderAgent } from './PathfinderAgent'

/**
 * Runtime navmesh helper creating a classic mutual dependency cycle with PathfinderAgent.
 */
export class NavigationMesh {
  readonly agent: PathfinderAgent

  constructor(agent: PathfinderAgent) {
    this.agent = agent
  }

  snapToWalkable(point: Vec3): Vec3 {
    return [point[0], Math.max(0, point[1]), point[2]]
  }
}`,
  },
  {
    path: 'src/core/DeprecatedBridge.ts',
    sizeBytes: 480,
    content: `/**
 * Unreferenced legacy bridge module flagged by V2 Architecture Health as an orphan.
 */
export function legacySyncStub(channel: string): string {
  return \`legacy:\${channel}\`
}`,
  },
  {
    path: 'src/ui/theme.css',
    sizeBytes: 560,
    content: `:root {
  --nexus-bg: #030712;
  --nexus-accent: #38bdf8;
  --nexus-glass: rgba(15, 23, 42, 0.72);
}

.nexus-hud-panel {
  backdrop-filter: blur(18px);
  background: var(--nexus-glass);
  border: 1px solid rgba(148, 163, 184, 0.18);
}`,
  },
  {
    path: 'src/ui/ViewportCanvas.tsx',
    sizeBytes: 1290,
    content: `import { useEffect, useRef } from 'react'
import { PipelineOrchestrator } from '../renderer/PipelineOrchestrator'

export function ViewportCanvas() {
  const orchestratorRef = useRef<PipelineOrchestrator | null>(null)

  useEffect(() => {
    const engine = new PipelineOrchestrator()
    engine.initialize()
    orchestratorRef.current = engine
    const raf = requestAnimationFrame((ts) => engine.tick(ts))
    return () => cancelAnimationFrame(raf)
  }, [])

  return <div className="relative h-full w-full bg-[#030712]" />
}`,
  },
  {
    path: 'src/ui/TelemetryHud.tsx',
    sizeBytes: 1180,
    content: `import { useEffect, useState } from 'react'
import { eventBus } from '../core/EventBus'
import { configStore } from '../core/ConfigStore'

export function TelemetryHud() {
  const [fps, setFps] = useState(configStore.get().targetFps)

  useEffect(() => {
    return eventBus.on('frame:tick', ({ dt }) => {
      if (dt > 0) setFps(Math.round(1 / dt))
    })
  }, [])

  return (
    <div className="nexus-hud-panel rounded-xl px-4 py-2 text-xs text-cyan-300">
      {fps} FPS
    </div>
  )
}`,
  },
  {
    path: 'src/ui/AppShell.tsx',
    sizeBytes: 980,
    content: `import { ViewportCanvas } from './ViewportCanvas'
import { TelemetryHud } from './TelemetryHud'
import { configStore } from '../core/ConfigStore'

export function AppShell() {
  const cfg = configStore.get()

  return (
    <main className="relative h-screen w-screen overflow-hidden" data-fps={cfg.targetFps}>
      <ViewportCanvas />
      <TelemetryHud />
    </main>
  )
}`,
  },
  {
    path: 'crates/physics_core/src/lib.rs',
    sizeBytes: 860,
    content: `pub mod spatial_grid;
pub mod solver;

use crate::spatial_grid::SpatialGrid;
use crate::solver::VerletIntegrator;

pub struct PhysicsSimulation {
    grid: SpatialGrid,
    integrator: VerletIntegrator,
}

impl PhysicsSimulation {
    pub fn new(cell_size: f32) -> Self {
        Self {
            grid: SpatialGrid::new(cell_size),
            integrator: VerletIntegrator::default(),
        }
    }

    pub fn step(&mut self, dt: f32) {
        self.grid.rebuild();
        self.integrator.integrate(dt);
    }
}`,
  },
  {
    path: 'crates/physics_core/src/spatial_grid.rs',
    sizeBytes: 640,
    content: `pub struct SpatialGrid {
    cell_size: f32,
}

impl SpatialGrid {
    pub fn new(cell_size: f32) -> Self {
        Self { cell_size }
    }

    pub fn rebuild(&mut self) {
        let _ = self.cell_size;
    }
}`,
  },
  {
    path: 'crates/physics_core/src/solver.rs',
    sizeBytes: 720,
    content: `#[derive(Default)]
pub struct VerletIntegrator {
    damping: f32,
}

impl VerletIntegrator {
    pub fn integrate(&mut self, dt: f32) {
        if dt > 0.0 {
            self.damping = 0.995;
        }
    }
}`,
  },
  {
    path: 'server/app.py',
    sizeBytes: 1020,
    content: `from .telemetry_stream import StreamBroker
from .metrics_aggregator import summarize_frames

broker = StreamBroker()

async def ingest_frame_batch(frames: list[dict]) -> dict:
    summary = summarize_frames(frames)
    await broker.broadcast("telemetry", summary)
    return summary`,
  },
  {
    path: 'server/telemetry_stream.py',
    sizeBytes: 760,
    content: `from .auth_guard import verify_token

class StreamBroker:
    def __init__(self) -> None:
        self.clients: list[str] = []

    async def broadcast(self, channel: str, payload: dict) -> None:
        if verify_token("internal"):
            _ = (channel, payload)`,
  },
  {
    path: 'server/metrics_aggregator.py',
    sizeBytes: 680,
    content: `def summarize_frames(frames: list[dict]) -> dict:
    if not frames:
        return {"avg_ms": 0.0, "count": 0}
    total = sum(f.get("frameTimeMs", 16.6) for f in frames)
    return {"avg_ms": round(total / len(frames), 2), "count": len(frames)}`,
  },
  {
    path: 'server/auth_guard.py',
    sizeBytes: 420,
    content: `def verify_token(token: str) -> bool:
    return bool(token and len(token) >= 4)`,
  },
]

export function buildSampleCosmosGraph(): RepoGraph {
  return buildRepoGraph(NEXUS_SAMPLE_FILES, {
    name: 'nexus-spatial-engine',
    owner: 'demo',
    source: 'sample',
    branch: 'main',
    description:
      'Built-in multi-language 3D engine architecture showcasing TypeScript, React TSX, GLSL, Rust, Python, and CSS dependencies.',
  })
}
