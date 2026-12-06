import type { CommitEpoch, RepoGraph } from '../types/galaxy'

interface GitHubCommitListItem {
  sha: string
  commit: {
    message: string
    author: {
      name: string
      date: string
    }
  }
}

interface GitHubCommitDetail {
  sha: string
  files?: Array<{
    filename: string
    status: string
  }>
}

/**
 * Generates deterministic topological architectural epochs for instant time-travel
 * playback on built-in samples, local folders, or offline sessions.
 */
export function buildLocalCommitEpochs(graph: RepoGraph): CommitEpoch[] {
  const ordered = [...graph.nodes].sort((a, b) => {
    // Core foundations (low instability, high fan-in) materialize first; UI/entry leaves last
    const scoreA = a.instability - a.importedBy.length * 0.08
    const scoreB = b.instability - b.importedBy.length * 0.08
    return scoreA - scoreB || a.id.localeCompare(b.id)
  })

  if (ordered.length === 0) return []

  const milestones: Array<{ tag: string; message: string; ratio: number; date: string }> = [
    { tag: 'epoch-1', message: 'chore: bootstrap core foundations & shared contracts', ratio: 0.24, date: 'Day 1' },
    { tag: 'epoch-2', message: 'feat: implement shaders, parsers & domain services', ratio: 0.5, date: 'Day 4' },
    { tag: 'epoch-3', message: 'feat: wire pipeline orchestration & physics engine', ratio: 0.76, date: 'Day 8' },
    { tag: 'epoch-4', message: 'feat: launch interactive UI, HUD & integration tests', ratio: 0.92, date: 'Day 12' },
    { tag: 'HEAD', message: 'release: full production cosmos snapshot', ratio: 1.0, date: 'HEAD' },
  ]

  const epochs: CommitEpoch[] = []
  let prevVisible = new Set<string>()

  for (let m = 0; m < milestones.length; m++) {
    const ms = milestones[m]
    const cutoff = Math.max(1, Math.min(ordered.length, Math.round(ordered.length * ms.ratio)))
    const visible = new Set<string>()
    const touched = new Set<string>()

    for (let i = 0; i < cutoff; i++) {
      const id = ordered[i].id
      visible.add(id)
      if (!prevVisible.has(id)) {
        touched.add(id)
      }
    }

    if (touched.size === 0 && cutoff > 0) {
      touched.add(ordered[cutoff - 1].id)
    }

    epochs.push({
      id: ms.tag,
      shortSha: ms.tag === 'HEAD' ? 'HEAD' : `0${m + 1}a${cutoff.toString(16)}`,
      message: ms.message,
      author: graph.meta.owner ?? 'architecture',
      date: ms.date,
      visibleNodeIds: visible,
      touchedNodeIds: touched,
      isRealGitHub: false,
    })

    prevVisible = visible
  }

  return epochs
}

/**
 * Fetches recent commit milestones from GitHub REST API and maps modified files
 * onto the loaded RepoGraph for chronological commit replay. Falls back to
 * topological evolution epochs if rate-limited or offline.
 */
export async function fetchGitHubCommitEpochs(
  graph: RepoGraph,
  options?: { token?: string; signal?: AbortSignal },
): Promise<CommitEpoch[]> {
  if (graph.meta.source !== 'github' || !graph.meta.owner || !graph.meta.name) {
    return buildLocalCommitEpochs(graph)
  }

  const headers: HeadersInit = { Accept: 'application/vnd.github+json' }
  if (options?.token?.trim()) {
    headers.Authorization = `Bearer ${options.token.trim()}`
  }

  try {
    const branchParam = graph.meta.branch ? `&sha=${encodeURIComponent(graph.meta.branch)}` : ''
    const res = await fetch(
      `https://api.github.com/repos/${graph.meta.owner}/${graph.meta.name}/commits?per_page=7${branchParam}`,
      { headers, signal: options?.signal },
    )
    if (!res.ok) return buildLocalCommitEpochs(graph)

    const commits = (await res.json()) as GitHubCommitListItem[]
    if (!Array.isArray(commits) || commits.length < 2) {
      return buildLocalCommitEpochs(graph)
    }

    // Fetch per-commit file diffs in parallel (chronological oldest -> newest)
    const chronological = [...commits].reverse()
    const details = await Promise.all(
      chronological.map(async (c) => {
        try {
          const dRes = await fetch(
            `https://api.github.com/repos/${graph.meta.owner}/${graph.meta.name}/commits/${c.sha}`,
            { headers, signal: options?.signal },
          )
          if (!dRes.ok) return null
          return (await dRes.json()) as GitHubCommitDetail
        } catch {
          return null
        }
      }),
    )

    const allIds = new Set(graph.nodes.map((n) => n.id))
    // Reconstruct visibility backward from HEAD: files added later weren't present earlier
    const addedInCommit = details.map((d) => {
      const added = new Set<string>()
      const touched = new Set<string>()
      for (const f of d?.files ?? []) {
        if (allIds.has(f.filename)) {
          touched.add(f.filename)
          if (f.status === 'added') added.add(f.filename)
        }
      }
      return { added, touched }
    })

    const epochs: CommitEpoch[] = new Array(chronological.length)
    const runningVisible = new Set(allIds)

    for (let i = chronological.length - 1; i >= 0; i--) {
      const c = chronological[i]
      const info = addedInCommit[i]
      const msgLine = c.commit.message.split('\n')[0] || 'commit'
      const dateStr = c.commit.author.date.slice(0, 10)

      epochs[i] = {
        id: c.sha,
        shortSha: c.sha.slice(0, 7),
        message: msgLine,
        author: c.commit.author.name,
        date: dateStr,
        visibleNodeIds: new Set(runningVisible),
        touchedNodeIds: info.touched,
        isRealGitHub: true,
      }

      for (const addedId of info.added) {
        runningVisible.delete(addedId)
      }
    }

    return epochs
  } catch {
    return buildLocalCommitEpochs(graph)
  }
}
