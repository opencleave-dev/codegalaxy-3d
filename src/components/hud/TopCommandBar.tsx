import { AnimatePresence, motion } from 'framer-motion'
import {
  Camera,
  ChevronDown,
  Download,
  FileText,
  FolderOpen,
  GitBranch,
  HelpCircle,
  KeyRound,
  Orbit,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Tag,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { GITHUB_PRESETS } from '../../data/sampleCodebases'
import type { RepoGraph } from '../../types/galaxy'
import { formatNumber } from '../../utils/format'

interface TopCommandBarProps {
  graph: RepoGraph
  fps: number
  autoOrbit: boolean
  showLabels: boolean
  muted: boolean
  loading: boolean
  githubToken: string
  onTokenChange: (token: string) => void
  onLoadGitHub: (url: string) => void
  onLoadSample: () => void
  onLoadSelf: () => void
  onPickLocalFolder: () => void
  onOpenSearch: () => void
  onToggleAutoOrbit: () => void
  onToggleLabels: () => void
  onResetCamera: () => void
  onToggleMute: () => void
  onExportPng: () => void
  onExportReport: () => void
}

export function TopCommandBar({
  graph,
  fps,
  autoOrbit,
  showLabels,
  muted,
  loading,
  githubToken,
  onTokenChange,
  onLoadGitHub,
  onLoadSample,
  onLoadSelf,
  onPickLocalFolder,
  onOpenSearch,
  onToggleAutoOrbit,
  onToggleLabels,
  onResetCamera,
  onToggleMute,
  onExportPng,
  onExportReport,
}: TopCommandBarProps) {
  const [urlInput, setUrlInput] = useState('')
  const [presetsOpen, setPresetsOpen] = useState(false)
  const [tokenOpen, setTokenOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (menuRef.current && !menuRef.current.contains(target)) {
        setPresetsOpen(false)
        setTokenOpen(false)
      }
      if (rightRef.current && !rightRef.current.contains(target)) {
        setExportOpen(false)
        setHelpOpen(false)
      }
    }
    window.addEventListener('mousedown', handleOutside)
    return () => window.removeEventListener('mousedown', handleOutside)
  }, [])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!urlInput.trim() || loading) return
    onLoadGitHub(urlInput.trim())
    setPresetsOpen(false)
  }

  const sourceBadge =
    graph.meta.source === 'github'
      ? 'GITHUB'
      : graph.meta.source === 'local'
        ? 'LOCAL'
        : graph.meta.source === 'self'
          ? 'SELF'
          : 'DEMO'

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 lg:flex-nowrap lg:px-4"
    >
      {/* Left: Brand + Active Repo Identity */}
      <div className="pointer-events-auto flex shrink-0 items-center gap-2.5 rounded-2xl border border-white/10 bg-slate-950/78 px-3 py-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.55)] backdrop-blur-xl">
        <div className="relative flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/25 via-indigo-500/25 to-fuchsia-500/25 ring-1 ring-cyan-400/40">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="bg-gradient-to-r from-white via-cyan-100 to-sky-300 bg-clip-text text-xs font-bold tracking-tight text-transparent sm:text-sm">
              CodeGalaxy 3D
            </span>
            <span className="rounded-md border border-cyan-400/30 bg-cyan-500/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-cyan-300">
              {sourceBadge}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
            <span className="max-w-[130px] truncate font-mono text-slate-200 xl:max-w-[165px]">
              {graph.meta.owner ? `${graph.meta.owner}/${graph.meta.name}` : graph.meta.name}
            </span>
            {graph.meta.stars !== undefined && (
              <span className="inline-flex items-center gap-0.5 text-amber-300">
                <Star className="h-2.5 w-2.5 fill-amber-300" />
                {formatNumber(graph.meta.stars)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Center: Instant GitHub URL + Presets + Local Folder Picker */}
      <div
        ref={menuRef}
        className="pointer-events-auto relative flex items-center gap-1.5 rounded-2xl border border-white/10 bg-slate-950/80 p-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.55)] backdrop-blur-xl"
      >
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <div className="relative flex items-center">
            <GitBranch className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste GitHub URL or owner/repo..."
              aria-label="GitHub repository URL"
              className="h-8 w-36 rounded-xl border border-white/10 bg-slate-900/80 pl-8 pr-2 text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-cyan-400/60 focus:ring-1 focus:ring-cyan-400/40 sm:w-48 xl:w-52"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !urlInput.trim()}
            className="h-8 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-500 px-3 text-xs font-semibold text-slate-950 shadow-sm transition hover:from-cyan-400 hover:to-sky-400 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Visualize
          </button>
        </form>

        <div className="h-5 w-px bg-white/10" />

        <button
          type="button"
          onClick={() => {
            setPresetsOpen((v) => !v)
            setTokenOpen(false)
          }}
          className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/10 bg-slate-900/75 px-2.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400/40 hover:text-white"
        >
          <span>Galaxies</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={onPickLocalFolder}
          disabled={loading}
          title="Open local project folder (or drag & drop anywhere)"
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-2.5 text-xs font-medium text-indigo-200 transition hover:border-indigo-400/60 hover:bg-indigo-500/25 disabled:opacity-45"
        >
          <FolderOpen className="h-3.5 w-3.5 text-indigo-300" />
          <span className="hidden md:inline">Open Folder</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTokenOpen((v) => !v)
            setPresetsOpen(false)
          }}
          title="Optional GitHub token (increases rate limit from 60 to 5,000 req/hr)"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
            githubToken
              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
              : 'border-white/10 bg-slate-900/75 text-slate-400 hover:text-slate-200'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" />
        </button>

        <AnimatePresence>
          {presetsOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              className="absolute left-0 top-12 z-40 w-80 rounded-2xl border border-white/15 bg-slate-950/95 p-2 shadow-2xl backdrop-blur-2xl"
            >
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Instant Built-In Galaxies
              </div>
              <button
                type="button"
                onClick={() => {
                  onLoadSample()
                  setPresetsOpen(false)
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-white/5"
              >
                <div>
                  <div className="text-xs font-semibold text-cyan-200">Nexus Spatial Engine</div>
                  <div className="text-[11px] text-slate-400">Multi-lang TS, GLSL, Rust & Python demo</div>
                </div>
                <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] text-cyan-300">Instant</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadSelf()
                  setPresetsOpen(false)
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-white/5"
              >
                <div>
                  <div className="text-xs font-semibold text-indigo-200">CodeGalaxy 3D (Live Self)</div>
                  <div className="text-[11px] text-slate-400">Inspect this app&apos;s own real source graph</div>
                </div>
                <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-300">Self</span>
              </button>

              <div className="my-1.5 border-t border-white/10" />
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Live Public GitHub Presets
              </div>
              {GITHUB_PRESETS.map((preset) => (
                <button
                  key={preset.repo}
                  type="button"
                  onClick={() => {
                    setUrlInput(preset.repo)
                    onLoadGitHub(preset.repo)
                    setPresetsOpen(false)
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-white/5"
                >
                  <div>
                    <div className="font-mono text-xs font-medium text-slate-100">{preset.label}</div>
                    <div className="text-[11px] text-slate-400">{preset.tagline}</div>
                  </div>
                  <GitBranch className="h-3.5 w-3.5 text-slate-400" />
                </button>
              ))}
            </motion.div>
          )}

          {tokenOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-12 z-40 w-80 rounded-2xl border border-white/15 bg-slate-950/95 p-3 shadow-2xl backdrop-blur-2xl"
            >
              <div className="text-xs font-semibold text-slate-100">Optional GitHub Token</div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                Stored in memory only. Increases GitHub REST API limit from 60 to 5,000 req/hr for large exploration.
              </p>
              <input
                type="password"
                value={githubToken}
                onChange={(e) => onTokenChange(e.target.value)}
                placeholder="ghp_... (optional)"
                className="mt-2 h-8 w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 font-mono text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-cyan-400/50"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right: Metrics + Search & Camera + Labels + Export + Help + Audio */}
      <div
        ref={rightRef}
        className="pointer-events-auto relative flex shrink-0 items-center gap-1.5 rounded-2xl border border-white/10 bg-slate-950/78 px-2.5 py-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.55)] backdrop-blur-xl"
      >
        <div className="hidden items-center gap-2 pr-1 text-[11px] text-slate-300 lg:flex">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2 py-1 font-mono text-emerald-300 ring-1 ring-emerald-500/25">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {fps} FPS
          </span>
          <span>
            <strong className="font-semibold text-white">{formatNumber(graph.nodes.length)}</strong> files
          </span>
          <span className="hidden text-slate-600 xl:inline">·</span>
          <span className="hidden xl:inline">
            <strong className="font-semibold text-white">{formatNumber(graph.edges.length)}</strong> beams
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSearch}
          title="Search & Teleport (Cmd+K or /)"
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 px-2.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
        >
          <Search className="h-3.5 w-3.5 text-cyan-300" />
          <span className="hidden sm:inline">Search</span>
          <kbd className="hidden rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 2xl:inline">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onToggleLabels}
          title="Toggle Selective File Labels (L)"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
            showLabels
              ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
              : 'border-white/10 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Tag className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleAutoOrbit}
          title="Toggle Auto-Orbit (Space)"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition xl:w-auto xl:gap-1.5 xl:px-2 xl:text-xs xl:font-medium ${
            autoOrbit
              ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
              : 'border-white/10 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Orbit className="h-3.5 w-3.5" />
          <span className="hidden 2xl:inline">Orbit</span>
        </button>

        <button
          type="button"
          onClick={onResetCamera}
          title="Reset Camera View"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-slate-900/80 text-slate-300 transition hover:border-white/25 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setExportOpen((v) => !v)
            setHelpOpen(false)
          }}
          title="Export Snapshot (.png) or Architecture Audit (.md)"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
            exportOpen
              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
              : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25 hover:text-white'
          }`}
        >
          <Download className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? 'Unmute Spatial Audio' : 'Mute Spatial Audio'}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
            muted
              ? 'border-white/10 bg-slate-900/80 text-slate-500 hover:text-slate-300'
              : 'border-sky-400/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
          }`}
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => {
            setHelpOpen((v) => !v)
            setExportOpen(false)
          }}
          title="Controls & Keyboard Shortcuts"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
            helpOpen
              ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
              : 'border-white/10 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>

        <AnimatePresence>
          {exportOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-12 z-40 w-64 rounded-2xl border border-white/15 bg-slate-950/95 p-2 text-xs shadow-2xl backdrop-blur-2xl"
            >
              <button
                type="button"
                onClick={() => {
                  onExportPng()
                  setExportOpen(false)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-slate-200 transition hover:bg-white/5"
              >
                <Camera className="h-3.5 w-3.5 text-cyan-300" />
                <div>
                  <div className="font-medium">Export 3D Snapshot</div>
                  <div className="text-[10px] text-slate-400">High-res WebGL capture (.png)</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportReport()
                  setExportOpen(false)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-slate-200 transition hover:bg-white/5"
              >
                <FileText className="h-3.5 w-3.5 text-emerald-300" />
                <div>
                  <div className="font-medium">Architecture Audit</div>
                  <div className="text-[10px] text-slate-400">Health, cycles & hotspots (.md)</div>
                </div>
              </button>
            </motion.div>
          )}

          {helpOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-12 z-40 w-72 rounded-2xl border border-white/15 bg-slate-950/95 p-3.5 text-xs shadow-2xl backdrop-blur-2xl"
            >
              <div className="font-semibold text-white">Navigation & Shortcuts</div>
              <div className="mt-2 space-y-1.5 text-[11px] text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Orbit / Pan / Zoom</span>
                  <span className="font-mono text-slate-200">Drag / Right / Wheel</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Search & Teleport</span>
                  <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">⌘K / /</kbd>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">X-Ray Modes</span>
                  <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">1 · 2 · 3 · 4</kbd>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Cosmos / Strata Layout</span>
                  <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">V</kbd>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Toggle Hub Labels</span>
                  <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">L</kbd>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Pause / Resume Orbit</span>
                  <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">Space</kbd>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Clear Selection / Path</span>
                  <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd>
                </div>
              </div>
              <div className="mt-2.5 border-t border-white/10 pt-2 text-[10px] text-slate-400">
                Tip: Drag & drop any local folder directly onto the canvas to inspect it privately in-browser.
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.header>
  )
}
