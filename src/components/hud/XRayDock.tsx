import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Flame,
  FlaskConical,
  Globe,
  History,
  Layers,
  Radar,
  RotateCcw,
  Route,
  Scissors,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react'
import { useState } from 'react'
import type {
  ArchitectureDiagnostics,
  BlastRadiusResult,
  CommitEpoch,
  DependencyPathResult,
  FileNode,
  LayoutMode,
  RefactorSimulation,
  XRayMode,
} from '../../types/galaxy'
import { formatNumber } from '../../utils/format'
import { TimeTravelScrubber } from './TimeTravelScrubber'

interface XRayDockProps {
  xRayMode: XRayMode
  layoutMode: LayoutMode
  selectedNode: FileNode | null
  blastRadius: BlastRadiusResult | null
  pathTrace: DependencyPathResult | null
  diagnostics: ArchitectureDiagnostics
  simulation: RefactorSimulation
  historyOpen: boolean
  epochs: CommitEpoch[]
  epochIndex: number
  isPlayingHistory: boolean
  loadingHistory: boolean
  hotspots: FileNode[]
  topHubNode: FileNode | null
  onChangeMode: (mode: XRayMode) => void
  onToggleLayout: () => void
  onToggleHistory: () => void
  onSelectEpoch: (idx: number) => void
  onTogglePlayHistory: () => void
  onTeleportToNode: (id: string) => void
  onClearPathTrace: () => void
  onBreakEdge: (edgeId: string) => void
  onResetSimulation: () => void
  onExportReport: () => void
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
  simulation,
  historyOpen,
  epochs,
  epochIndex,
  isPlayingHistory,
  loadingHistory,
  hotspots,
  topHubNode,
  onChangeMode,
  onToggleLayout,
  onToggleHistory,
  onSelectEpoch,
  onTogglePlayHistory,
  onTeleportToNode,
  onClearPathTrace,
  onBreakEdge,
  onResetSimulation,
  onExportReport,
}: XRayDockProps) {
  const [auditOpen, setAuditOpen] = useState(false)
  const hasDrawer = Boolean(selectedNode)
  const activeDiag = simulation.active ? simulation.projectedDiagnostics : diagnostics

  const gradeColor =
    activeDiag.grade.startsWith('A')
      ? 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15'
      : activeDiag.grade === 'B'
        ? 'text-cyan-300 border-cyan-400/40 bg-cyan-500/15'
        : 'text-amber-300 border-amber-400/40 bg-amber-500/15'

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-4 z-20 flex-col items-center gap-2.5 px-4 transition-all duration-300 ${
        hasDrawer ? 'hidden md:flex md:pr-[410px] lg:pr-[500px]' : 'flex'
      }`}
    >
      {/* Global Active Simulation Indicator when outside Audit popover */}
      <AnimatePresence>
        {simulation.active && !(xRayMode === 'health' && auditOpen) && !historyOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-teal-400/40 bg-slate-950/90 px-3 py-1.5 text-[11px] text-teal-200 shadow-lg backdrop-blur-xl"
          >
            <FlaskConical className="h-3.5 w-3.5 text-teal-300" />
            <span>
              <strong>Simulating:</strong>{' '}
              {simulation.brokenEdgeIds.size > 0 && `${simulation.brokenEdgeIds.size} severed edge(s)`}
              {simulation.brokenEdgeIds.size > 0 && simulation.removedNodeIds.size > 0 && ' · '}
              {simulation.removedNodeIds.size > 0 && `${simulation.removedNodeIds.size} extracted file(s)`}
            </span>
            <span className="rounded bg-teal-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
              {simulation.healthDelta >= 0 ? `+${simulation.healthDelta}` : simulation.healthDelta} pts
            </span>
            <button
              type="button"
              onClick={onResetSimulation}
              className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-slate-200 hover:bg-white/10"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              Reset
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Expanded Health Audit & V3 What-If Refactor Simulator Popover */}
      <AnimatePresence>
        {xRayMode === 'health' && auditOpen && !historyOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="pointer-events-auto w-full max-w-xl rounded-2xl border border-emerald-500/30 bg-slate-950/92 p-3.5 text-xs shadow-2xl backdrop-blur-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-2">
                <span className={`rounded-lg border px-2 py-0.5 font-mono font-bold ${gradeColor}`}>
                  {activeDiag.grade} · {activeDiag.healthScore}/100
                </span>
                {simulation.active && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-300">
                    <FlaskConical className="h-3 w-3" />
                    Sim {simulation.healthDelta >= 0 ? `+${simulation.healthDelta}` : simulation.healthDelta} pts
                  </span>
                )}
                <span className="font-semibold text-white">Audit & Refactor Simulator</span>
              </div>

              <div className="flex items-center gap-1.5">
                {simulation.active && (
                  <button
                    type="button"
                    onClick={onResetSimulation}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[10px] font-medium text-slate-200 hover:bg-white/10"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset Sim
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExportReport}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25"
                >
                  <FileText className="h-3 w-3" />
                  Export .md
                </button>
                <button
                  type="button"
                  onClick={() => setAuditOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* V3 What-If Auto-Suggested Fix */}
            {simulation.suggestedFix && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-400/30 bg-teal-500/10 px-3 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                    <FlaskConical className="h-3 w-3" />
                    Suggested Refactor (+{simulation.suggestedFix.healthGain} pts)
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-slate-200">
                    Break <span className="text-teal-200">{simulation.suggestedFix.sourceName}</span> →{' '}
                    <span className="text-teal-200">{simulation.suggestedFix.targetName}</span>{' '}
                    <span className="font-sans text-slate-400">({simulation.suggestedFix.reason})</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onBreakEdge(simulation.suggestedFix!.edgeId)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-400/50 bg-teal-500/25 px-2.5 py-1 text-[11px] font-semibold text-teal-100 transition hover:bg-teal-500/35"
                >
                  <Scissors className="h-3 w-3" />
                  Simulate Break
                </button>
              </div>
            )}

            <div className="mt-2.5 grid max-h-44 gap-2.5 overflow-y-auto sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-fuchsia-300">
                  Circular Cycles ({activeDiag.cycles.length})
                </div>
                {activeDiag.cycles.length === 0 ? (
                  <p className="text-[11px] text-emerald-400/90">
                    {simulation.cyclesResolved > 0
                      ? `All ${simulation.cyclesResolved} cycle(s) resolved in simulation!`
                      : 'No circular dependencies detected.'}
                  </p>
                ) : (
                  <div className="space-y-1">
                    {activeDiag.cycles.slice(0, 4).map((cyc, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onTeleportToNode(cyc[0])}
                        className="block w-full truncate rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/10 px-2 py-1 text-left font-mono text-[10px] text-fuchsia-200 hover:bg-fuchsia-500/20"
                      >
                        {cyc.map((p) => p.split('/').pop()).join(' ↔ ')}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-rose-300">
                  God Modules ({activeDiag.godModuleIds.length}) & Orphans ({activeDiag.orphanIds.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {activeDiag.godModuleIds.slice(0, 4).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onTeleportToNode(id)}
                      className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] text-rose-200 hover:bg-rose-500/25"
                    >
                      {id.split('/').pop()}
                    </button>
                  ))}
                  {activeDiag.orphanIds.slice(0, 4).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onTeleportToNode(id)}
                      className="rounded-lg border border-slate-500/35 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:bg-slate-700"
                    >
                      orphan: {id.split('/').pop()}
                    </button>
                  ))}
                  {activeDiag.godModuleIds.length === 0 && activeDiag.orphanIds.length === 0 && (
                    <p className="text-[11px] text-slate-500">Zero god modules or orphans found.</p>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contextual Telemetry Banner OR V3 Time-Travel Scrubber */}
      <AnimatePresence mode="wait">
        {historyOpen ? (
          <TimeTravelScrubber
            key="time-travel"
            epochs={epochs}
            activeIndex={epochIndex}
            isPlaying={isPlayingHistory}
            loading={loadingHistory}
            onSelectIndex={onSelectEpoch}
            onTogglePlay={onTogglePlayHistory}
            onClose={onToggleHistory}
          />
        ) : pathTrace ? (
          pathTrace.found ? (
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
          ) : (
            <motion.div
              key="path-trace-missing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-slate-600/50 bg-slate-950/90 px-4 py-2 text-xs text-slate-300 shadow-xl backdrop-blur-xl"
            >
              <Route className="h-3.5 w-3.5 text-slate-400" />
              <span>
                No dependency connection between <strong className="font-mono text-white">{pathTrace.fromId.split('/').pop()}</strong> and{' '}
                <strong className="font-mono text-white">{pathTrace.toId.split('/').pop()}</strong>
              </span>
              <button
                type="button"
                onClick={onClearPathTrace}
                className="rounded-lg border border-white/10 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Dismiss
              </button>
            </motion.div>
          )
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
              {activeDiag.grade} ({activeDiag.healthScore}/100)
            </span>
            {simulation.active && (
              <span className="rounded bg-teal-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-200">
                SIM {simulation.healthDelta >= 0 ? `+${simulation.healthDelta}` : simulation.healthDelta}
              </span>
            )}
            <span className="text-fuchsia-300">
              <strong>{activeDiag.cycles.length}</strong> cycles
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-rose-300">
              <strong>{activeDiag.godModuleIds.length}</strong> god
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-teal-300">
              <strong>{activeDiag.coreHubIds.length}</strong> hubs
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-400">
              <strong>{activeDiag.orphanIds.length}</strong> orphans
            </span>
            <button
              type="button"
              onClick={() => setAuditOpen((v) => !v)}
              aria-expanded={auditOpen}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              <span>Audit</span>
              {auditOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Main Glassmorphism Mode Dock + Strata + History Toggles */}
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
              aria-pressed={active}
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
          aria-pressed={layoutMode === 'strata'}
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

        <button
          type="button"
          aria-pressed={historyOpen}
          onClick={onToggleHistory}
          title="Git Commit Evolution Time-Travel Scrubber (T)"
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
            historyOpen
              ? 'border-emerald-400/55 bg-emerald-500/25 text-emerald-100'
              : 'border-white/10 bg-slate-900/75 text-slate-300 hover:border-emerald-400/35 hover:text-white'
          }`}
        >
          <History className="h-3.5 w-3.5 text-emerald-300" />
          <span>History</span>
        </button>
      </motion.div>
    </div>
  )
}
