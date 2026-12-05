import { motion } from 'framer-motion'
import { ChevronDown, ChevronUp, Layers } from 'lucide-react'
import { useState } from 'react'
import type { LanguageStat } from '../../types/galaxy'

interface LanguageLegendProps {
  languages: LanguageStat[]
  activeFilter: string | null
  hasOpenDrawer?: boolean
  onToggleFilter: (language: string) => void
}

export function LanguageLegend({
  languages,
  activeFilter,
  hasOpenDrawer = false,
  onToggleFilter,
}: LanguageLegendProps) {
  const [collapsed, setCollapsed] = useState(false)
  const topLangs = languages.slice(0, 7)

  return (
    <motion.div
      initial={{ x: -24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.08 }}
      className={`fixed bottom-4 left-4 z-20 hidden w-60 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/78 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl ${
        hasOpenDrawer ? '2xl:block' : 'md:block'
      }`}
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
      >
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          <Layers className="h-3.5 w-3.5 text-cyan-400" />
          Language Spectrum
        </span>
        {collapsed ? (
          <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        )}
      </button>

      {!collapsed && (
        <div className="border-t border-white/10 px-3 pb-3 pt-2.5">
          {/* Distribution Bar */}
          <div className="mb-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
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
              const selected = activeFilter === lang.language
              return (
                <button
                  key={lang.language}
                  type="button"
                  onClick={() => onToggleFilter(lang.language)}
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
          {activeFilter && (
            <button
              type="button"
              onClick={() => onToggleFilter(activeFilter)}
              className="mt-2 w-full rounded-lg border border-white/10 py-1 text-[10px] font-medium text-cyan-300 transition hover:bg-white/5"
            >
              Clear Filter ({activeFilter})
            </button>
          )}
        </div>
      )}
    </motion.div>
  )
}
