import type { LayoutMode, XRayMode } from '../types/galaxy'

export interface UrlGalaxyState {
  repo?: string
  mode?: XRayMode
  layout?: LayoutMode
  focus?: string
}

const VALID_MODES = new Set<XRayMode>(['cosmos', 'blast', 'complexity', 'health'])
const VALID_LAYOUTS = new Set<LayoutMode>(['cosmos', 'strata'])

export function parseUrlHashState(hash: string): UrlGalaxyState {
  const clean = hash.replace(/^#/, '').trim()
  if (!clean) return {}
  const params = new URLSearchParams(clean)

  const out: UrlGalaxyState = {}
  const repo = params.get('repo')?.trim()
  if (repo) out.repo = repo

  const mode = params.get('mode') as XRayMode | null
  if (mode && VALID_MODES.has(mode)) out.mode = mode

  const layout = params.get('layout') as LayoutMode | null
  if (layout && VALID_LAYOUTS.has(layout)) out.layout = layout

  const focus = params.get('focus')?.trim()
  if (focus) out.focus = focus

  return out
}

export function serializeUrlHashState(state: {
  repo?: string
  mode: XRayMode
  layout: LayoutMode
  focus?: string | null
}): string {
  const params = new URLSearchParams()
  if (state.repo) params.set('repo', state.repo)
  if (state.mode !== 'cosmos') params.set('mode', state.mode)
  if (state.layout !== 'cosmos') params.set('layout', state.layout)
  if (state.focus) params.set('focus', state.focus)

  const str = params.toString()
  return str ? `#${str}` : ''
}
