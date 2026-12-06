import { AnimatePresence, motion } from 'framer-motion'
import {
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  FlaskConical,
  GitFork,
  Radar,
  Route,
  Scissors,
  Search,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ArchitecturalRole, BlastRadiusResult, FileNode, RefactorSimulation, XRayMode } from '../../types/galaxy'
import { formatBytes, formatNumber, getComplexityLabel } from '../../utils/format'
import { highlightCode } from '../../utils/highlighter'

interface CodePreviewDrawerProps {
  node: FileNode | null
  allNodes: FileNode[]
  blastRadius: BlastRadiusResult | null
  simulation: RefactorSimulation
  xRayMode: XRayMode
  onClose: () => void
  onTeleportToNode: (id: string) => void
  onInspectBlastRadius: () => void
  onTracePathTo: (targetId: string) => void
  onToggleRemoveNodeSim: (id: string) => void
  onToggleBreakEdgeSim: (edgeId: string) => void
}

const MAX_RENDERED_CHARS = 48_000

const ROLE_BADGE: Record<ArchitecturalRole, { label: string; className: string }> = {
  hub: { label: 'Core Hub', className: 'bg-teal-500/20 text-teal-300 border-teal-500/40' },
  cycle: { label: 'In Cycle', className: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40' },
  god: { label: 'God Module', className: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  orphan: { label: 'Orphan', className: 'bg-slate-500/20 text-slate-300 border-slate-500/40' },
  leaf: { label: 'Entry / Leaf', className: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' },
  standard: { label: 'Module', className: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
}

export function CodePreviewDrawer({
  node,
  allNodes,
  blastRadius,
  simulation,
  xRayMode,
  onClose,
  onTeleportToNode,
  onInspectBlastRadius,
  onTracePathTo,
  onToggleRemoveNodeSim,
  onToggleBreakEdgeSim,
}: CodePreviewDrawerProps) {
  const [copied, setCopied] = useState(false)
  const [tracePickerOpen, setTracePickerOpen] = useState(false)
  const [traceQuery, setTraceQuery] = useState('')
  const [findOpen, setFindOpen] = useState(false)
  const [findQuery, setFindQuery] = useState('')
  const [findCursor, setFindCursor] = useState(0)
  const lineRefs = useRef<Map<number, HTMLTableRowElement>>(new Map())

  const { highlightedLines, rawLines } = useMemo(() => {
    if (!node) return { highlightedLines: [], rawLines: [] }
    const truncated =
      node.content.length > MAX_RENDERED_CHARS
        ? `${node.content.slice(0, MAX_RENDERED_CHARS)}\n\n// ... preview truncated at 48KB for instant rendering ...`
        : node.content

    const html = highlightCode(truncated, node.hlLang)
    return {
      highlightedLines: html.split(/\r?\n/),
      rawLines: truncated.split(/\r?\n/),
    }
  }, [node])

  const matchLineIndices = useMemo(() => {
    const q = findQuery.trim().toLowerCase()
    if (!findOpen || !q) return []
    const hits: number[] = []
    for (let i = 0; i < rawLines.length; i++) {
      if (rawLines[i].toLowerCase().includes(q)) hits.push(i)
    }
    return hits
  }, [findOpen, findQuery, rawLines])

  const activeMatchLine =
    matchLineIndices.length > 0 ? matchLineIndices[findCursor % matchLineIndices.length] : -1

  useEffect(() => {
    if (activeMatchLine < 0) return
    const row = lineRefs.current.get(activeMatchLine)
    row?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [activeMatchLine])

  const cascadeDependents = useMemo(() => {
    if (!blastRadius) return []
    const entries: Array<{ id: string; depth: number }> = []
    for (const [id, depth] of blastRadius.downstream) {
      if (depth >= 2) entries.push({ id, depth })
    }
    return entries.sort((a, b) => a.depth - b.depth).slice(0, 14)
  }, [blastRadius])

  const traceCandidates = useMemo(() => {
    if (!node || !tracePickerOpen) return []
    const q = traceQuery.trim().toLowerCase()
    return allNodes
      .filter((n) => n.id !== node.id && (!q || n.id.toLowerCase().includes(q)))
      .slice(0, 10)
  }, [allNodes, node, tracePickerOpen, traceQuery])

  const handleCopy = async () => {
    if (!node) return
    try {
      await navigator.clipboard.writeText(node.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // Ignore clipboard denials
    }
  }

  return (
    <AnimatePresence>
      {node && (
        <motion.aside
          key={node.id}
          initial={{ x: 480, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 480, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 290, damping: 28 }}
          className="fixed bottom-4 right-4 top-28 z-30 flex w-[calc(100vw-2rem)] sm:w-[390px] lg:top-20 lg:w-[480px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/90 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: node.color, boxShadow: `0 0 10px ${node.color}` }}
                />
                <h2 className="truncate font-mono text-sm font-bold text-white">{node.name}</h2>
                <span className="rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                  {node.language}
                </span>
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${ROLE_BADGE[node.role].className}`}
                >
                  {ROLE_BADGE[node.role].label}
                </span>
              </div>
              <p className="mt-1 truncate font-mono text-[11px] text-slate-400">{node.id}</p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setFindOpen((v) => !v)
                  setFindQuery('')
                  setFindCursor(0)
                }}
                aria-pressed={findOpen}
                title="Find in file"
                className={`rounded-lg border p-1.5 transition ${
                  findOpen
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                    : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-300'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onTeleportToNode(node.id)}
                title="Fly Camera to Node"
                className="rounded-lg border border-white/10 bg-slate-900/80 p-1.5 text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-300"
              >
                <Crosshair className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleCopy}
                title="Copy Source Code"
                className="rounded-lg border border-white/10 bg-slate-900/80 p-1.5 text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Close Preview (Esc)"
                className="rounded-lg border border-white/10 bg-slate-900/80 p-1.5 text-slate-300 transition hover:border-rose-400/40 hover:text-rose-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Metrics & X-Ray Actions */}
          <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-900/40 px-4 py-2.5 text-[11px]">
            <div className="flex items-center gap-4">
              <div>
                <div className="text-slate-500">LOC / Size</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-100">
                  {formatNumber(node.linesOfCode)} <span className="text-slate-500">({formatBytes(node.sizeBytes)})</span>
                </div>
              </div>
              <div>
                <div className="text-slate-500">Complexity · Instability</div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span
                    className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium ${getComplexityLabel(node.complexity).badgeClass}`}
                  >
                    {getComplexityLabel(node.complexity).label}
                  </span>
                  <span className="font-mono text-[10px] text-slate-300">I={node.instability}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleRemoveNodeSim(node.id)}
                title="Simulate extracting or removing this module in V3 Refactor Sandbox"
                className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                  simulation.removedNodeIds.has(node.id)
                    ? 'border-teal-400/60 bg-teal-500/25 text-teal-100'
                    : 'border-teal-500/30 bg-teal-500/10 text-teal-300 hover:bg-teal-500/20'
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>{simulation.removedNodeIds.has(node.id) ? 'Restore' : 'Extract'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTracePickerOpen((v) => !v)
                  setTraceQuery('')
                }}
                className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                  tracePickerOpen
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                <Route className="h-3.5 w-3.5" />
                <span>Trace Path</span>
              </button>

              <button
                type="button"
                onClick={onInspectBlastRadius}
                className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                  xRayMode === 'blast'
                    ? 'border-rose-400/60 bg-rose-500/25 text-rose-200'
                    : 'border-rose-500/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                }`}
              >
                <Radar className="h-3.5 w-3.5" />
                <span>Blast: {blastRadius ? blastRadius.downstream.size : node.importedBy.length}</span>
              </button>
            </div>

            {/* Inline Trace Path Target Picker */}
            {tracePickerOpen && (
              <div className="absolute left-4 right-4 top-full z-20 mt-1 rounded-xl border border-amber-400/35 bg-slate-950/98 p-2 shadow-2xl backdrop-blur-xl">
                <input
                  type="text"
                  autoFocus
                  value={traceQuery}
                  onChange={(e) => setTraceQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation()
                      setTracePickerOpen(false)
                    } else if (e.key === 'Enter' && traceCandidates[0]) {
                      e.preventDefault()
                      onTracePathTo(traceCandidates[0].id)
                      setTracePickerOpen(false)
                    }
                  }}
                  placeholder={`Trace dependency path from ${node.name} to...`}
                  className="h-7 w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 font-mono text-[11px] text-slate-100 placeholder-slate-500 outline-none focus:border-amber-400/50"
                />
                <div className="mt-1.5 max-h-40 overflow-y-auto space-y-0.5">
                  {traceCandidates.length === 0 ? (
                    <div className="px-2 py-2 text-center text-[11px] text-slate-500">
                      No matching target files.
                    </div>
                  ) : (
                    traceCandidates.map((cand) => (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => {
                          onTracePathTo(cand.id)
                          setTracePickerOpen(false)
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left font-mono text-[11px] text-slate-200 hover:bg-amber-500/15"
                      >
                        <span className="truncate">{cand.id}</span>
                        <span className="ml-2 shrink-0 text-[10px] text-amber-300">Trace →</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Public Exported Symbols & Dependency Chips */}
          {(node.exports.length > 0 || node.imports.length > 0 || node.importedBy.length > 0) && (
            <div className="max-h-44 space-y-2 overflow-y-auto border-b border-white/10 px-4 py-2.5 text-[11px]">
              {node.exports.length > 0 && (
                <div>
                  <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-300/90">
                    <Box className="h-3 w-3" />
                    Exported API ({node.exports.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {node.exports.map((sym) => (
                      <span
                        key={sym}
                        className="rounded-md border border-indigo-400/25 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200"
                      >
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {node.importedBy.length > 0 && (
                <div>
                  <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-rose-300/90">
                    <GitFork className="h-3 w-3" />
                    Direct Dependents — Breaks on Change ({node.importedBy.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {node.importedBy.map((depId) => (
                      <button
                        key={depId}
                        type="button"
                        onClick={() => onTeleportToNode(depId)}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[11px] text-rose-200 transition hover:border-rose-400/60 hover:bg-rose-500/20"
                      >
                        {depId.split('/').pop()}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {cascadeDependents.length > 0 && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
                    Transitive Cascade ({cascadeDependents.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cascadeDependents.map(({ id, depth }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onTeleportToNode(id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200 transition hover:border-amber-400/60 hover:bg-amber-500/20"
                      >
                        <span className="text-amber-400">L{depth}</span>
                        <span>{id.split('/').pop()}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {node.imports.length > 0 && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-cyan-300/90">
                    Imports ({node.imports.length}) — click scissor to simulate decoupling
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {node.imports.map((impId) => {
                      const edgeId = `${node.id}->${impId}`
                      const isBroken = simulation.brokenEdgeIds.has(edgeId)
                      return (
                        <span
                          key={impId}
                          className={`inline-flex items-center overflow-hidden rounded-lg border font-mono text-[11px] transition ${
                            isBroken
                              ? 'border-teal-400/50 bg-teal-500/15 text-teal-200 line-through'
                              : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onTeleportToNode(impId)}
                            className="px-2 py-0.5 hover:bg-white/10"
                          >
                            {impId.split('/').pop()}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleBreakEdgeSim(edgeId)}
                            title={isBroken ? 'Restore import edge' : 'Simulate breaking this import edge'}
                            className="border-l border-white/10 px-1.5 py-0.5 text-slate-400 hover:bg-teal-500/25 hover:text-teal-200"
                          >
                            <Scissors className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inline Find-in-File Search Bar */}
          {findOpen && (
            <div className="flex items-center gap-2 border-b border-white/10 bg-slate-900/85 px-4 py-2 text-[11px]">
              <Search className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <input
                type="text"
                autoFocus
                value={findQuery}
                onChange={(e) => {
                  setFindQuery(e.target.value)
                  setFindCursor(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation()
                    setFindOpen(false)
                  } else if (e.key === 'Enter' && matchLineIndices.length > 0) {
                    e.preventDefault()
                    setFindCursor((c) => (c + (e.shiftKey ? matchLineIndices.length - 1 : 1)) % matchLineIndices.length)
                  }
                }}
                placeholder="Find symbol or text in file..."
                className="w-full bg-transparent font-mono text-slate-100 placeholder-slate-500 outline-none"
              />
              <span className="shrink-0 font-mono text-[10px] text-slate-400">
                {matchLineIndices.length > 0
                  ? `${(findCursor % matchLineIndices.length) + 1}/${matchLineIndices.length}`
                  : findQuery
                    ? '0/0'
                    : ''}
              </span>
              <button
                type="button"
                disabled={matchLineIndices.length === 0}
                onClick={() =>
                  setFindCursor((c) => (c + matchLineIndices.length - 1) % matchLineIndices.length)
                }
                aria-label="Previous match"
                className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={matchLineIndices.length === 0}
                onClick={() => setFindCursor((c) => (c + 1) % matchLineIndices.length)}
                aria-label="Next match"
                className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Syntax Highlighted Live Code */}
          <div className="flex-1 overflow-auto bg-[#050914]/90 font-mono text-[12px] leading-relaxed">
            <table className="w-full border-collapse">
              <tbody>
                {highlightedLines.map((lineHtml, idx) => {
                  const isActiveMatch = idx === activeMatchLine
                  const isAnyMatch = matchLineIndices.includes(idx)
                  return (
                    <tr
                      key={idx}
                      ref={(el) => {
                        if (el) lineRefs.current.set(idx, el)
                        else lineRefs.current.delete(idx)
                      }}
                      className={
                        isActiveMatch
                          ? 'bg-cyan-500/20'
                          : isAnyMatch
                            ? 'bg-amber-500/10'
                            : 'hover:bg-white/[0.03]'
                      }
                    >
                      <td
                        className={`w-11 select-none border-r px-2.5 py-0.5 text-right text-[11px] ${
                          isActiveMatch
                            ? 'border-cyan-400 text-cyan-300 font-semibold'
                            : 'border-white/5 text-slate-600'
                        }`}
                      >
                        {idx + 1}
                      </td>
                      <td
                        className="hljs whitespace-pre px-3 py-0.5"
                        dangerouslySetInnerHTML={{ __html: lineHtml || ' ' }}
                      />
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
