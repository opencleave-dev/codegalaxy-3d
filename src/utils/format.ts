export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US')
}

export function getComplexityLabel(normalized: number): {
  label: string
  badgeClass: string
  colorHex: string
} {
  if (normalized >= 0.75) {
    return {
      label: 'Critical Hotspot',
      badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      colorHex: '#fb7185',
    }
  }
  if (normalized >= 0.45) {
    return {
      label: 'Moderate Load',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      colorHex: '#f59e0b',
    }
  }
  return {
    label: 'Clean Module',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    colorHex: '#34d399',
  }
}

/**
 * Interpolates a thermal heatmap RGB hex string from normalized complexity [0..1]
 * Cool emerald/cyan -> Amber -> Intense Crimson/Magenta
 */
export function complexityToHex(t: number): string {
  const clamped = Math.max(0, Math.min(1, t))
  if (clamped < 0.35) {
    const u = clamped / 0.35
    return lerpHex('#0ea5e9', '#10b981', u)
  }
  if (clamped < 0.7) {
    const u = (clamped - 0.35) / 0.35
    return lerpHex('#10b981', '#f59e0b', u)
  }
  const u = (clamped - 0.7) / 0.3
  return lerpHex('#f59e0b', '#ff2a5f', u)
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const a = parseInt(hexA.slice(1), 16)
  const b = parseInt(hexB.slice(1), 16)
  const ar = (a >> 16) & 255
  const ag = (a >> 8) & 255
  const ab = a & 255
  const br = (b >> 16) & 255
  const bg = (b >> 8) & 255
  const bb = b & 255
  const r = Math.round(ar + (br - ar) * t)
  const g = Math.round(ag + (bg - ag) * t)
  const bl = Math.round(ab + (bb - ab) * t)
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`
}
