import { motion } from 'framer-motion'
import { ChevronDown, ChevronUp, Folder, Layers } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { FolderNebula, LanguageStat } from '../../types/galaxy'

interface LanguageLegendProps {
  languages: LanguageStat[]
  folders: FolderNebula[]
  activeLanguage: string | null
  activeFolder: string | null
  hasOpenDrawer?: boolean
  onToggleLanguage: (language: string) => void
  onToggleFolder: (folderId: string) => void
}

export function LanguageLegend({
  languages,
  folders,
  activeLanguage,
  activeFolder,
  hasOpenDrawer = false,
  onToggleLanguage,
  onToggleFolder,
}: LanguageLegendProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [tab, setTab] = useState<'languages' | 'folders'>('languages')
  const topLangs = languages.slice(0, 7)
  const topFolders = useMemo(
    () => [...folders].sort((a, b) => b.fileCount - a.fileCount || b.totalLoc - a.totalLoc).slice(0, 7),
    [folders],
  )

  return (
    <motion.div
      initial={{ x: -24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.08 }}
      className={`fixed bottom-4 left-4 z-20 hidden w-60 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/78 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl ${
        hasOpenDrawer ? '2xl:block' : 'xl:block'
      }`}
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
      >
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          {tab === 'languages' ? (
            <Layers className="h-3.5 w-3.5 text-cyan-400" />
          ) : (
            <Folder className="h-3.5 w-3.5 text-indigo-400" />
          )}
          {tab === 'languages' ? 'Language Spectrum' : 'Folder Clusters'}
        </span>
        {collapsed ? (
          <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        )}
      </button>

      {!collapsed && (
        <div className="border-t border-white/10 px-3 pb-3 pt-2">
          {/* Tab Switcher */}
          <div className="mb-2 grid grid-cols-2 gap-1 rounded-lg bg-slate-900/90 p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setTab('languages')}
              className={`rounded-md py-1 transition ${
                tab === 'languages' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Languages
            </button>
            <button
              type="button"
              onClick={() => setTab('folders')}
              className={`rounded-md py-1 transition ${
                tab === 'folders' ? 'bg-indigo-500/20 text-indigo-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Folders
            </button>
          </div>

          {tab === 'languages' ? (
            <>
              <div className="mb-2 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                {topLangs.map((lang) => (
                  <div
                    key={lang.language}
                    style={{ width: `${Math.max(3, lang.percentage)}%`, backgroundColor: lang.color }}
                    title={`${lang.language}: ${lang.percentage}%`}
                  />
                ))}
              </div>
              <div className="space-y-1">
                {topLangs.map((lang) => {
                  const selected = activeLanguage === lang.language
                  return (
                    <button
                      key={lang.language}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onToggleLanguage(lang.language)}
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-[11px] transition ${
                        selected
                          ? 'bg-white/10 text-white ring-1 ring-white/25'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: lang.color, boxShadow: `0 0 8px ${lang.color}` }}
                        />
                        <span className="truncate">{lang.language}</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {lang.count} · {lang.percentage}%
                      </span>
                    </button>
                  )
                })}
              </div>
              {activeLanguage && (
                <button
                  type="button"
                  onClick={() => onToggleLanguage(activeLanguage)}
                  className="mt-2 w-full rounded-lg border border-white/10 py-1 text-[10px] font-medium text-cyan-300 transition hover:bg-white/5"
                >
                  Clear Filter ({activeLanguage})
                </button>
              )}
            </>
          ) : (
            <>
              <div className="space-y-1">
                {topFolders.map((folder) => {
                  const selected = activeFolder === folder.id
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onToggleFolder(folder.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] transition ${
                        selected
                          ? 'bg-white/10 text-white ring-1 ring-white/25'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: folder.color, boxShadow: `0 0 8px ${folder.color}` }}
                        />
                        <span className="truncate font-mono text-[10px]">{folder.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400">{folder.fileCount}</span>
                    </button>
                  )
                })}
              </div>
              {activeFolder && (
                <button
                  type="button"
                  onClick={() => onToggleFolder(activeFolder)}
                  className="mt-2 w-full rounded-lg border border-white/10 py-1 text-[10px] font-medium text-indigo-300 transition hover:bg-white/5"
                >
                  Clear Folder ({activeFolder})
                </button>
              )}
            </>
          )}
        </div>
      )}
    </motion.div>
  )
}
