import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, GitCommitHorizontal, Pause, Play, Sparkles, X } from 'lucide-react'
import type { CommitEpoch } from '../../types/galaxy'

interface TimeTravelScrubberProps {
  epochs: CommitEpoch[]
  activeIndex: number
  isPlaying: boolean
  loading: boolean
  onSelectIndex: (idx: number) => void
  onTogglePlay: () => void
  onClose: () => void
}

export function TimeTravelScrubber({
  epochs,
  activeIndex,
  isPlaying,
  loading,
  onSelectIndex,
  onTogglePlay,
  onClose,
}: TimeTravelScrubberProps) {
  const epoch = epochs[activeIndex]
  if (!epoch) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      className="pointer-events-auto w-full max-w-xl rounded-2xl border border-emerald-400/35 bg-slate-950/92 px-4 py-3 text-xs shadow-2xl backdrop-blur-2xl"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <GitCommitHorizontal className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
            {epoch.shortSha}
          </span>
          <span className="truncate font-medium text-slate-100">{epoch.message}</span>
          {epoch.isRealGitHub && (
            <span className="shrink-0 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-cyan-300">
              GitHub Log
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Exit Time-Travel Mode (T)"
          className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2.5 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onSelectIndex(Math.max(0, activeIndex - 1))}
          disabled={activeIndex === 0}
          aria-label="Previous commit"
          className="rounded-lg border border-white/10 bg-slate-900 p-1.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-35"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause commit timeline' : 'Play commit timeline'}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 transition hover:bg-emerald-500/30"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => onSelectIndex(Math.min(epochs.length - 1, activeIndex + 1))}
          disabled={activeIndex >= epochs.length - 1}
          aria-label="Next commit"
          className="rounded-lg border border-white/10 bg-slate-900 p-1.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-35"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <input
          type="range"
          min={0}
          max={Math.max(0, epochs.length - 1)}
          value={activeIndex}
          onChange={(e) => onSelectIndex(Number(e.target.value))}
          aria-label="Commit history timeline scrubber"
          className="h-1.5 flex-1 cursor-pointer accent-emerald-400"
        />

        <span className="shrink-0 font-mono text-[10px] text-slate-400">
          {activeIndex + 1}/{epochs.length}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
        <span>
          {epoch.author} · {epoch.date}
        </span>
        <div className="flex items-center gap-2">
          {loading && <span className="text-cyan-300">Syncing GitHub commits…</span>}
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <Sparkles className="h-3 w-3" />
            {epoch.touchedNodeIds.size} touched
          </span>
          <span>·</span>
          <span className="font-mono text-slate-200">{epoch.visibleNodeIds.size} visible files</span>
        </div>
      </div>
    </motion.div>
  )
}
