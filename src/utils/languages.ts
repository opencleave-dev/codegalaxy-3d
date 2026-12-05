export interface LanguageSpec {
  language: string
  hlLang: string
  color: string
}

const EXT_MAP: Record<string, LanguageSpec> = {
  ts: { language: 'TypeScript', hlLang: 'typescript', color: '#38bdf8' },
  mts: { language: 'TypeScript', hlLang: 'typescript', color: '#38bdf8' },
  cts: { language: 'TypeScript', hlLang: 'typescript', color: '#38bdf8' },
  tsx: { language: 'React TSX', hlLang: 'typescript', color: '#818cf8' },
  js: { language: 'JavaScript', hlLang: 'javascript', color: '#facc15' },
  mjs: { language: 'JavaScript', hlLang: 'javascript', color: '#facc15' },
  cjs: { language: 'JavaScript', hlLang: 'javascript', color: '#facc15' },
  jsx: { language: 'React JSX', hlLang: 'javascript', color: '#fbbf24' },
  py: { language: 'Python', hlLang: 'python', color: '#34d399' },
  pyi: { language: 'Python', hlLang: 'python', color: '#34d399' },
  rs: { language: 'Rust', hlLang: 'rust', color: '#fb923c' },
  go: { language: 'Go', hlLang: 'go', color: '#22d3ee' },
  glsl: { language: 'GLSL Shader', hlLang: 'glsl', color: '#c084fc' },
  vert: { language: 'GLSL Shader', hlLang: 'glsl', color: '#c084fc' },
  frag: { language: 'GLSL Shader', hlLang: 'glsl', color: '#c084fc' },
  wgsl: { language: 'WGSL Shader', hlLang: 'rust', color: '#a855f7' },
  css: { language: 'CSS', hlLang: 'css', color: '#f472b6' },
  scss: { language: 'SCSS', hlLang: 'scss', color: '#ec4899' },
  sass: { language: 'SCSS', hlLang: 'scss', color: '#ec4899' },
  html: { language: 'HTML', hlLang: 'xml', color: '#fb7185' },
  vue: { language: 'Vue', hlLang: 'xml', color: '#4ade80' },
  svelte: { language: 'Svelte', hlLang: 'xml', color: '#f97316' },
  java: { language: 'Java', hlLang: 'java', color: '#f59e0b' },
  kt: { language: 'Kotlin', hlLang: 'kotlin', color: '#a78bfa' },
  swift: { language: 'Swift', hlLang: 'swift', color: '#fb7185' },
  c: { language: 'C', hlLang: 'c', color: '#60a5fa' },
  h: { language: 'C/C++ Header', hlLang: 'cpp', color: '#93c5fd' },
  cpp: { language: 'C++', hlLang: 'cpp', color: '#3b82f6' },
  hpp: { language: 'C/C++ Header', hlLang: 'cpp', color: '#93c5fd' },
  cs: { language: 'C#', hlLang: 'csharp', color: '#a855f7' },
  rb: { language: 'Ruby', hlLang: 'ruby', color: '#f43f5e' },
  php: { language: 'PHP', hlLang: 'php', color: '#8b5cf6' },
  sql: { language: 'SQL', hlLang: 'sql', color: '#2dd4bf' },
  sh: { language: 'Shell', hlLang: 'bash', color: '#86efac' },
  bash: { language: 'Shell', hlLang: 'bash', color: '#86efac' },
  json: { language: 'JSON', hlLang: 'json', color: '#2dd4bf' },
  yaml: { language: 'YAML', hlLang: 'yaml', color: '#14b8a6' },
  yml: { language: 'YAML', hlLang: 'yaml', color: '#14b8a6' },
  toml: { language: 'TOML', hlLang: 'ini', color: '#5eead4' },
  md: { language: 'Markdown', hlLang: 'markdown', color: '#cbd5e1' },
  mdx: { language: 'Markdown', hlLang: 'markdown', color: '#cbd5e1' },
}

const FILENAME_MAP: Record<string, LanguageSpec> = {
  dockerfile: { language: 'Docker', hlLang: 'dockerfile', color: '#0ea5e9' },
  makefile: { language: 'Makefile', hlLang: 'makefile', color: '#94a3b8' },
  license: { language: 'License', hlLang: 'plaintext', color: '#94a3b8' },
}

export function detectLanguage(filePath: string): LanguageSpec {
  const baseName = filePath.split('/').pop()?.toLowerCase() ?? ''
  if (FILENAME_MAP[baseName]) {
    return FILENAME_MAP[baseName]
  }
  const dotIdx = baseName.lastIndexOf('.')
  if (dotIdx !== -1) {
    const ext = baseName.slice(dotIdx + 1)
    if (EXT_MAP[ext]) {
      return EXT_MAP[ext]
    }
  }
  return { language: 'Other', hlLang: 'plaintext', color: '#94a3b8' }
}

const TEXT_EXTENSIONS = new Set([
  ...Object.keys(EXT_MAP),
  'txt',
  'env',
  'example',
  'gitignore',
  'editorconfig',
  'prettierrc',
  'eslintrc',
  'prisma',
  'graphql',
  'gql',
  'proto',
  'xml',
  'svg',
  'astro',
  'lock',
])

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.svelte-kit',
  'target',
  '.venv',
  'venv',
  '__pycache__',
  '.cache',
  '.turbo',
  'coverage',
  '.idea',
  '.vscode',
  'vendor',
  '.gradle',
  'out',
])

const IGNORED_FILES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lockb',
  'cargo.lock',
  'poetry.lock',
  '.ds_store',
  'thumbs.db',
])

export function shouldIncludeRepoPath(rawPath: string): boolean {
  const normalized = rawPath.replaceAll('\\', '/').replace(/^\/+/, '')
  const segments = normalized.split('/')
  for (let i = 0; i < segments.length - 1; i++) {
    if (IGNORED_DIRS.has(segments[i].toLowerCase())) {
      return false
    }
  }
  const fileName = segments[segments.length - 1].toLowerCase()
  if (!fileName || IGNORED_FILES.has(fileName) || fileName.endsWith('.min.js') || fileName.endsWith('.min.css')) {
    return false
  }
  if (FILENAME_MAP[fileName]) {
    return true
  }
  const dotIdx = fileName.lastIndexOf('.')
  if (dotIdx === -1) return false
  const ext = fileName.slice(dotIdx + 1)
  return TEXT_EXTENSIONS.has(ext)
}

const NEBULA_PALETTE = [
  '#38bdf8',
  '#818cf8',
  '#c084fc',
  '#34d399',
  '#fb923c',
  '#f472b6',
  '#2dd4bf',
  '#facc15',
  '#60a5fa',
  '#fb7185',
]

export function hashColorForFolder(folderPath: string): string {
  let hash = 2166136261
  for (let i = 0; i < folderPath.length; i++) {
    hash ^= folderPath.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return NEBULA_PALETTE[Math.abs(hash) % NEBULA_PALETTE.length]
}
