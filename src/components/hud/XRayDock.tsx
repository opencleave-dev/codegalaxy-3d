import { AnimatePresence, motion } from 'framer-motion'
import { Flame, Globe, Layers, Radar, Route, ShieldCheck, X, Zap } from 'lucide-react'
import type {
  ArchitectureDiagnostics,
  BlastRadiusResult,
  DependencyPathResult,
  FileNode,
  LayoutMode,
  XRayMode,
} from '../../types/galaxy'
import { formatNumber } from '../../utils/format'

interface XRayDockProps {
  xRayMode: XRayMode
  layoutMode: LayoutMode
  selectedNode: FileNode | null
  blastRadius: BlastRadiusResult | null
  pathTrace: DependencyPathResult | null
  diagnostics: ArchitectureDiagnostics
  hotspots: FileNode[]
  topHubNode: FileNode | null
  onChangeMode: (mode: XRayMode) => void
  onToggleLayout: () => void
  onTeleportToNode: (id: string) => void
  onClearPathTrace: () => void
}

const MODES: Array<{
  id: XRayMode
  label: string
  icon: typeof Globe
  accent: string
}> = [
  {
    id: 'cosmos',
    label: 'Cosmos',
    icon: Globe,
    accent: 'from-cyan-500/25 to-sky-500/25 border-cyan-400/50 text-cyan-200',
  },
  {
    id: 'blast',
    label: 'Blast Radius',
    icon: Radar,
    accent: 'from-rose-500/25 to-amber-500/25 border-rose-400/50 text-rose-200',
  },
  {
    id: 'complexity',
    label: 'Complexity',
    icon: Flame,
    accent: 'from-orange-500/25 to-fuchsia-500/25 border-orange-400/50 text-orange-200',
  },
  {
    id: 'health',
    label: 'Health',
    icon: ShieldCheck,
    accent: 'from-emerald-500/25 to-violet-500/25 border-emerald-400/50 text-emerald-200',
  },
]

export function XRayDock({
  xRayMode,
  layoutMode,
  selectedNode,
  blastRadius,
  pathTrace,
  diagnostics,
  hotspots,
  topHubNode,
  onChangeMode,
  onToggleLayout,
  onTeleportToNode,
  onClearPathTrace,
}: XRayDockProps) {
  const hasDrawer = Boolean(selectedNode)
  const gradeColor =
    diagnostics.grade.startsWith('A')
      ? 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15'
      : diagnostics.grade === 'B'
        ? 'text-cyan-300 border-cyan-400/40 bg-cyan-500/15'
        : 'text-amber-300 border-amber-400/40 bg-amber-500/15'

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-4 z-20 flex-col items-center gap-2.5 px-4 transition-all duration-300 ${
        hasDrawer ? 'hidden md:flex md:pr-[410px] lg:pr-[500px]' : 'flex'
      }`}
    >
      {/* Contextual Telemetry Banner */}
      <AnimatePresence mode="wait">
        {pathTrace?.found ? (
          <motion.div
            key="path-trace-telemetry"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex max-w-3xl flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-400/40 bg-slate-950/90 px-4 py-2 text-xs shadow-xl backdrop-blur-xl"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
              <Route className="h-3.5 w-3.5" />
              Path ({pathTrace.nodePath.length - 1} hops):
            </span>
            <div className="flex flex-wrap items-center gap-1 font-mono text-[11px]">
              {pathTrace.nodePath.map((id, idx) => (
                <span key={id} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onTeleportToNode(id)}
                    className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-amber-200 hover:bg-amber-500/30"
                  >
                    {id.split('/').pop()}
                  </button>
                  {idx < pathTrace.nodePath.length - 1 && <span className="text-slate-500">→</span>}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={onClearPathTrace}
              title="Clear Dependency Path"
              className="ml-1 rounded-lg border border-white/10 p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </motion.div>
        ) : xRayMode === 'blast' ? (
          <motion.div
            key="blast-telemetry"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-rose-500/30 bg-slate-950/85 px-4 py-2 text-xs shadow-xl backdrop-blur-xl"
          >
            {selectedNode && blastRadius ? (
              <>
                <span className="flex items-center gap-1.5 font-mono font-semibold text-white">
                  <Zap className="h-3.5 w-3.5 text-rose-400" />
                  {selectedNode.name}
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-rose-300">
                  <strong>{blastRadius.downstream.size}</strong> impacted files break
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-amber-300">
                  <strong>{Math.round(blastRadius.impactRatio * 100)}%</strong> blast radius
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-cyan-300">
                  <strong>{blastRadius.upstream.size}</strong> upstream deps
                </span>
              </>
            ) : (
              <>
                <span className="text-slate-300">
                  Click any file star to inspect every downstream module that breaks if it changes
                </span>
                {topHubNode && (
                  <button
                    type="button"
                    onClick={() => onTeleportToNode(topHubNode.id)}
                    className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 font-mono text-[11px] font-medium text-rose-200 transition hover:bg-rose-500/25"
                  >
                    Inspect Hub: {topHubNode.name}
                  </button>
                )}
              </>
            )}
          </motion.div>
        ) : xRayMode === 'complexity' && hotspots.length > 0 ? (
          <motion.div
            key="complexity-hotspots"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex max-w-2xl flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-orange-500/30 bg-slate-950/85 px-3 py-2 text-xs shadow-xl backdrop-blur-xl"
          >
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-orange-300">
              <Flame className="h-3.5 w-3.5 text-rose-400" />
              Hotspots:
            </span>
            {hotspots.slice(0, 4).map((node) => (
              <button
                key={node.id}
                type="button"
                onClick={() => onTeleportToNode(node.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/90 px-2 py-1 font-mono text-[11px] text-slate-200 transition hover:border-orange-400/50 hover:text-orange-200"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
                <span>{node.name}</span>
                <span className="text-slate-400">{formatNumber(node.linesOfCode)}L</span>
              </button>
            ))}
          </motion.div>
        ) : xRayMode === 'health' ? (
          <motion.div
            key="health-telemetry"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-slate-950/88 px-3.5 py-2 text-xs shadow-xl backdrop-blur-xl"
          >
            <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono font-bold ${gradeColor}`}>
              {diagnostics.grade} ({diagnostics.healthScore}/100)
            </span>
            <span className="text-fuchsia-300">
              <strong>{diagnostics.cycles.length}</strong> cycles
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-rose-300">
              <strong>{diagnostics.godModuleIds.length}</strong> god modules
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-teal-300">
              <strong>{diagnostics.coreHubIds.length}</strong> core hubs
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-400">
              <strong>{diagnostics.orphanIds.length}</strong> orphans
            </span>
            {(diagnostics.cycles[0]?.[0] || diagnostics.godModuleIds[0]) && (
              <button
                type="button"
                onClick={() =>
                  onTeleportToNode(diagnostics.cycles[0]?.[0] ?? diagnostics.godModuleIds[0])
                }
                className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-0.5 font-mono text-[11px] text-fuchsia-200 transition hover:bg-fuchsia-500/25"
              >
                Inspect {diagnostics.cycles[0] ? 'Cycle' : 'God Module'}
              </button>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Main Glassmorphism Mode Dock + Strata Toggle */}
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.05 }}
        className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-white/12 bg-slate-950/82 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
      >
        {MODES.map((mode) => {
          const Icon = mode.icon
          const active = xRayMode === mode.id
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onChangeMode(mode.id)}
              className={`relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="xray-active-pill"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className={`absolute inset-0 rounded-xl border bg-gradient-to-r ${mode.accent}`}
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{mode.label}</span>
            </button>
          )
        })}

        <div className="mx-1 h-5 w-px bg-white/10" />

        <button
          type="button"
          onClick={onToggleLayout}
          title="Morph between 3D Cosmos clusters and layered Dependency Strata (V)"
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
            layoutMode === 'strata'
              ? 'border-indigo-400/55 bg-indigo-500/25 text-indigo-100'
              : 'border-white/10 bg-slate-900/75 text-slate-300 hover:border-indigo-400/35 hover:text-white'
          }`}
        >
          <Layers className="h-3.5 w-3.5 text-indigo-300" />
          <span>{layoutMode === 'strata' ? 'Strata View' : '3D Cosmos'}</span>
        </button>
      </motion.div>
    </div>
  )
}
