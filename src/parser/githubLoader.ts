import type { LoadProgress, RawRepoFile, RepoGraph } from '../types/galaxy'
import { shouldIncludeRepoPath } from '../utils/languages'
import { buildRepoGraph } from './dependencyParser'

const MAX_GITHUB_FILES = 220
const MAX_FILE_BYTES = 260_000
const CONCURRENCY = 12

export interface ParsedGitHubTarget {
  owner: string
  repo: string
  branch?: string
}

export function parseGitHubUrl(input: string): ParsedGitHubTarget | null {
  const trimmed = input.trim().replace(/\/+$/, '').replace(/\.git$/, '')
  if (!trimmed) return null

  // Allow shorthand `owner/repo`
  if (/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(trimmed)) {
    const [owner, repo] = trimmed.split('/')
    return { owner, repo }
  }

  try {
    const withProto = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`
    const url = new URL(withProto)
    if (!url.hostname.endsWith('github.com')) return null
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts.length < 2) return null
    const owner = parts[0]
    const repo = parts[1]
    let branch: string | undefined
    if (parts[2] === 'tree' && parts[3]) {
      branch = parts.slice(3).join('/')
    }
    return { owner, repo, branch }
  } catch {
    return null
  }
}

interface GitHubRepoApi {
  name: string
  description: string | null
  stargazers_count: number
  default_branch: string
  html_url: string
  owner?: { login: string }
}

interface GitHubTreeItem {
  path: string
  type: 'blob' | 'tree' | 'commit'
  size?: number
}

interface GitHubTreeApi {
  sha: string
  truncated: boolean
  tree: GitHubTreeItem[]
}

function scorePriorityPath(path: string): number {
  const lower = path.toLowerCase()
  let score = 0
  if (lower.startsWith('src/') || lower.includes('/src/')) score += 40
  if (lower.startsWith('packages/') || lower.startsWith('lib/') || lower.startsWith('app/')) score += 25
  if (/\.(tsx?|jsx?|py|rs|go|glsl|vert|frag|vue|svelte)$/.test(lower)) score += 30
  if (lower.includes('test') || lower.includes('spec') || lower.includes('__tests__')) score -= 18
  if (lower.includes('docs/') || lower.endsWith('.md')) score -= 12
  if (lower.includes('example') || lower.includes('fixture')) score -= 10
  return score
}

export async function loadGitHubRepo(
  input: string,
  options?: {
    token?: string
    signal?: AbortSignal
    onProgress?: (progress: LoadProgress) => void
  },
): Promise<RepoGraph> {
  const target = parseGitHubUrl(input)
  if (!target) {
    throw new Error('Invalid GitHub repository URL. Try e.g. https://github.com/pmndrs/zustand or owner/repo.')
  }

  const headers: HeadersInit = {
    Accept: 'application/vnd.github+json',
  }
  if (options?.token?.trim()) {
    headers.Authorization = `Bearer ${options.token.trim()}`
  }

  options?.onProgress?.({
    phase: 'tree',
    message: `Connecting to ${target.owner}/${target.repo}...`,
    current: 0,
    total: 1,
  })

  const repoRes = await fetch(`https://api.github.com/repos/${target.owner}/${target.repo}`, {
    headers,
    signal: options?.signal,
  })

  if (!repoRes.ok) {
    if (repoRes.status === 404) {
      throw new Error(`Repository "${target.owner}/${target.repo}" was not found or is private.`)
    }
    if (repoRes.status === 403 || repoRes.status === 429) {
      throw new Error(
        'GitHub API rate limit reached (60 req/hr unauthenticated). Add a free GitHub token in settings or drag-and-drop a local folder.',
      )
    }
    throw new Error(`GitHub API returned status ${repoRes.status}.`)
  }

  const repoData = (await repoRes.json()) as GitHubRepoApi
  const branch = target.branch || repoData.default_branch || 'main'

  options?.onProgress?.({
    phase: 'tree',
    message: `Indexing repository tree (${branch})...`,
    current: 1,
    total: 2,
  })

  const treeRes = await fetch(
    `https://api.github.com/repos/${target.owner}/${target.repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers, signal: options?.signal },
  )

  if (!treeRes.ok) {
    throw new Error(`Could not fetch file tree for branch "${branch}" (status ${treeRes.status}).`)
  }

  const treeData = (await treeRes.json()) as GitHubTreeApi
  const codeBlobs = treeData.tree.filter(
    (item) =>
      item.type === 'blob' &&
      shouldIncludeRepoPath(item.path) &&
      (item.size ?? 0) <= MAX_FILE_BYTES,
  )

  if (codeBlobs.length === 0) {
    throw new Error('No supported source code files were found in this repository.')
  }

  const totalDiscovered = codeBlobs.length
  const sortedBlobs =
    codeBlobs.length > MAX_GITHUB_FILES
      ? [...codeBlobs].sort((a, b) => scorePriorityPath(b.path) - scorePriorityPath(a.path)).slice(0, MAX_GITHUB_FILES)
      : codeBlobs

  const rawFiles: RawRepoFile[] = new Array(sortedBlobs.length)
  let completed = 0
  let cursor = 0

  async function worker() {
    while (cursor < sortedBlobs.length) {
      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      const idx = cursor++
      const blob = sortedBlobs[idx]
      const encodedPath = blob.path
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/')
      const rawUrl = `https://raw.githubusercontent.com/${target!.owner}/${target!.repo}/${encodeURIComponent(branch)}/${encodedPath}`

      let content = ''
      try {
        const res = await fetch(rawUrl, { signal: options?.signal })
        if (res.ok) {
          content = await res.text()
        } else {
          content = `// Unable to fetch raw content (${res.status}) for ${blob.path}`
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') throw err
        content = `// Preview skipped due to network error for ${blob.path}`
      }

      rawFiles[idx] = {
        path: blob.path,
        content,
        sizeBytes: blob.size ?? content.length,
      }

      completed++
      if (completed % 5 === 0 || completed === sortedBlobs.length) {
        options?.onProgress?.({
          phase: 'fetching',
          message: `Downloading source cosmos (${completed}/${sortedBlobs.length} files)...`,
          current: completed,
          total: sortedBlobs.length,
        })
      }
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, sortedBlobs.length) }, () => worker())
  await Promise.all(workers)

  options?.onProgress?.({
    phase: 'parsing',
    message: 'Resolving AST/import dependencies & computing 3D force layout...',
    current: 1,
    total: 1,
  })

  return buildRepoGraph(rawFiles, {
    name: repoData.name,
    owner: repoData.owner?.login ?? target.owner,
    source: 'github',
    url: repoData.html_url,
    branch,
    description: repoData.description ?? undefined,
    stars: repoData.stargazers_count,
    truncated: treeData.truncated || totalDiscovered > MAX_GITHUB_FILES,
    totalFilesDiscovered: totalDiscovered,
  })
}
