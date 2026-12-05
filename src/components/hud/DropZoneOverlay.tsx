import { AnimatePresence, motion } from 'framer-motion'
import { FolderUp, Loader2, X } from 'lucide-react'
import type { LoadProgress } from '../../types/galaxy'

interface DropZoneOverlayProps {
  isDragging: boolean
  progress: LoadProgress | null
  errorMessage: string | null
  onCancelLoad: () => void
  onDismissError: () => void
}

export function DropZoneOverlay({
  isDragging,
  progress,
  errorMessage,
  onCancelLoad,
  onDismissError,
}: DropZoneOverlayProps) {
  const pct =
    progress && progress.total > 0 ? Math.min(100, Math.round((progress.current / progress.total) * 100)) : 25

  return (
    <>
      {/* Drag-and-Drop Full Viewport Cosmic Overlay */}
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              className="flex flex-col items-center rounded-3xl border-2 border-dashed border-cyan-400/70 bg-slate-900/90 px-12 py-10 text-center shadow-[0_0_80px_rgba(56,189,248,0.25)]"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/15 ring-1 ring-cyan-400/40">
                <FolderUp className="h-8 w-8 text-cyan-300" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-white">Drop Any Project Folder</h2>
              <p className="mt-1 max-w-xs text-xs text-slate-300">
                CodeGalaxy 3D parses local folders directly in your browser via the File System Access API. Nothing leaves your machine.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Repo Parsing / Downloading Progress Banner */}
      <AnimatePresence>
        {progress && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed left-1/2 top-20 z-40 w-[92vw] max-w-md -translate-x-1/2 rounded-2xl border border-cyan-400/35 bg-slate-950/92 p-4 shadow-2xl backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                <span className="text-xs font-medium text-slate-100">{progress.message}</span>
              </div>
              <button
                type="button"
                onClick={onCancelLoad}
                className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Cancel
              </button>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <motion.div
                className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-400"
                initial={{ width: '10%' }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.25 }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Toast */}
      <AnimatePresence>
        {errorMessage && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed left-1/2 top-20 z-40 flex w-[92vw] max-w-lg -translate-x-1/2 items-start justify-between gap-3 rounded-2xl border border-rose-500/40 bg-slate-950/95 p-4 text-xs text-rose-200 shadow-2xl backdrop-blur-2xl"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={onDismissError}
              className="shrink-0 rounded-lg p-1 text-rose-300 hover:bg-rose-500/15"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
