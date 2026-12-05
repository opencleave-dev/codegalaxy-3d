import { describe, expect, it } from 'vitest'
import { complexityToHex, formatBytes, getComplexityLabel } from '../src/utils/format'
import { detectLanguage, shouldIncludeRepoPath } from '../src/utils/languages'

describe('languages & format utilities', () => {
  it('detects languages for extensions and special filenames', () => {
    expect(detectLanguage('src/App.tsx').language).toBe('React TSX')
    expect(detectLanguage('src/shaders/sky.frag').language).toBe('GLSL Shader')
    expect(detectLanguage('crates/core/lib.rs').language).toBe('Rust')
    expect(detectLanguage('Dockerfile').language).toBe('Docker')
    expect(detectLanguage('unknown.xyz').language).toBe('Other')
  })

  it('filters ignored directories, lockfiles, and minified assets', () => {
    expect(shouldIncludeRepoPath('src/index.ts')).toBe(true)
    expect(shouldIncludeRepoPath('node_modules/three/index.js')).toBe(false)
    expect(shouldIncludeRepoPath('.git/HEAD')).toBe(false)
    expect(shouldIncludeRepoPath('dist/assets/index.js')).toBe(false)
    expect(shouldIncludeRepoPath('package-lock.json')).toBe(false)
    expect(shouldIncludeRepoPath('vendor/bundle.min.js')).toBe(false)
  })

  it('formats byte sizes, thermal hex colors, and complexity labels', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.00 MB')
    expect(complexityToHex(0)).toMatch(/^#[0-9a-f]{6}$/i)
    expect(complexityToHex(1)).toMatch(/^#[0-9a-f]{6}$/i)
    expect(getComplexityLabel(0.9).label).toBe('Critical Hotspot')
    expect(getComplexityLabel(0.55).label).toBe('Moderate Load')
    expect(getComplexityLabel(0.1).label).toBe('Clean Module')
  })
})
