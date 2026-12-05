import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FileNode } from '../../types/galaxy'
import { formatNumber } from '../../utils/format'

interface SearchTeleportModalProps {
  open: boolean
  nodes: FileNode[]
  onClose: () => void
  onTeleport: (nodeId: string) => void
}

function SearchTeleportBody({
  nodes,
  onClose,
  onTeleport,
}: {
  nodes: FileNode[]
  onClose: () => void
  onTeleport: (nodeId: string) => void
}) {
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const id = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(id)
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      return [...nodes]
        .sort((a, b) => b.importedBy.length - a.importedBy.length || b.linesOfCode - a.linesOfCode)
        .slice(0, 14)
    }
    const tokens = q.split(/\s+/).filter(Boolean)
    return nodes
      .map((node) => {
        const target = `${node.id} ${node.language}`.toLowerCase()
        let score = 0
        for (const tok of tokens) {
          if (node.name.toLowerCase().includes(tok)) score += 6
          else if (target.includes(tok)) score += 2
          else return { node, score: -1 }
        }
        return { node, score: score + (node.name.toLowerCase().startsWith(tokens[0]) ? 4 : 0) }
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 18)
      .map((item) => item.node)
  }, [nodes, query])

  const safeActiveIdx = Math.min(activeIdx, Math.max(0, results.length - 1))

  const handleSelect = (nodeId: string) => {
    onTeleport(nodeId)
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/65 px-4 pt-20 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, y: -16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Search and teleport to file"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.8)] backdrop-blur-2xl"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <Search className="h-4 w-4 text-cyan-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIdx(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIdx((i) => Math.min(results.length - 1, i + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIdx((i) => Math.max(0, i - 1))
              } else if (e.key === 'Enter' && results[safeActiveIdx]) {
                e.preventDefault()
                handleSelect(results[safeActiveIdx].id)
              }
            }}
            placeholder="Search file, folder, or language to teleport camera..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No matching files found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((node, idx) => {
              const active = idx === safeActiveIdx
              return (
                <button
                  key={node.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => handleSelect(node.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    active ? 'bg-cyan-500/15 ring-1 ring-cyan-400/40' : 'hover:bg-white/5'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: node.color, boxShadow: `0 0 8px ${node.color}` }}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-semibold text-slate-100">
                        {node.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">{node.id}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-[11px] text-slate-400">
                    <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-300">
                      {node.language}
                    </span>
                    <span className="font-mono text-cyan-300">{formatNumber(node.linesOfCode)}L</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-500" />
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 bg-slate-900/50 px-4 py-2 text-[11px] text-slate-400">
          <span>↑↓ Navigate · Enter to Fly-To</span>
          <span>Esc to close</span>
        </div>
      </motion.div>
    </motion.div>
  )
}

export function SearchTeleportModal({ open, nodes, onClose, onTeleport }: SearchTeleportModalProps) {
  return (
    <AnimatePresence>
      {open && <SearchTeleportBody key="search-modal" nodes={nodes} onClose={onClose} onTeleport={onTeleport} />}
    </AnimatePresence>
  )
}
