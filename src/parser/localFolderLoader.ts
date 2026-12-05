import type { LoadProgress, RawRepoFile, RepoGraph } from '../types/galaxy'
import { shouldIncludeRepoPath } from '../utils/languages'
import { buildRepoGraph } from './dependencyParser'

const MAX_LOCAL_FILES = 320
const MAX_LOCAL_FILE_BYTES = 350_000

interface CandidateLocalFile {
  path: string
  getFile: () => Promise<File>
}

interface FsEntryLike {
  isFile: boolean
  isDirectory: boolean
  name: string
  file?: (cb: (f: File) => void, err?: (e: unknown) => void) => void
  createReader?: () => {
    readEntries: (cb: (entries: FsEntryLike[]) => void, err?: (e: unknown) => void) => void
  }
}

type DataTransferItemWithFs = DataTransferItem & {
  getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>
}

interface WindowWithPicker extends Window {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>
}

async function collectFromDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
  prefix: string,
  out: CandidateLocalFile[],
): Promise<void> {
  if (out.length >= MAX_LOCAL_FILES * 2) return

  const iterable = dirHandle as unknown as {
    values: () => AsyncIterable<FileSystemHandle>
  }

  for await (const handle of iterable.values()) {
    const relPath = prefix ? `${prefix}/${handle.name}` : handle.name
    if (handle.kind === 'directory') {
      const lower = handle.name.toLowerCase()
      if (
        lower === 'node_modules' ||
        lower === '.git' ||
        lower === 'dist' ||
        lower === 'build' ||
        lower === '.next' ||
        lower === 'target' ||
        lower === '.venv' ||
        lower === '__pycache__'
      ) {
        continue
      }
      await collectFromDirectoryHandle(handle as FileSystemDirectoryHandle, relPath, out)
    } else if (handle.kind === 'file') {
      if (shouldIncludeRepoPath(relPath)) {
        const fileHandle = handle as FileSystemFileHandle
        out.push({
          path: relPath,
          getFile: () => fileHandle.getFile(),
        })
      }
    }
  }
}

async function readAllEntries(entry: FsEntryLike): Promise<FsEntryLike[]> {
  if (!entry.createReader) return []
  const reader = entry.createReader()
  const all: FsEntryLike[] = []
  while (true) {
    const batch = await new Promise<FsEntryLike[]>((resolve, reject) => {
      reader.readEntries(resolve, reject)
    })
    if (batch.length === 0) break
    all.push(...batch)
  }
  return all
}

async function collectFromWebkitEntry(
  entry: FsEntryLike,
  prefix: string,
  out: CandidateLocalFile[],
): Promise<void> {
  if (out.length >= MAX_LOCAL_FILES * 2) return
  const relPath = prefix ? `${prefix}/${entry.name}` : entry.name

  if (entry.isDirectory) {
    const lower = entry.name.toLowerCase()
    if (
      lower === 'node_modules' ||
      lower === '.git' ||
      lower === 'dist' ||
      lower === 'build' ||
      lower === '.next' ||
      lower === 'target' ||
      lower === '.venv'
    ) {
      return
    }
    const children = await readAllEntries(entry)
    for (const child of children) {
      await collectFromWebkitEntry(child, relPath, out)
    }
  } else if (entry.isFile && shouldIncludeRepoPath(relPath)) {
    out.push({
      path: relPath,
      getFile: () =>
        new Promise<File>((resolve, reject) => {
          entry.file?.(resolve, reject)
        }),
    })
  }
}

async function materializeCandidateFiles(
  rootName: string,
  candidates: CandidateLocalFile[],
  onProgress?: (progress: LoadProgress) => void,
): Promise<RepoGraph> {
  if (candidates.length === 0) {
    throw new Error('No supported source code files were found in the selected folder.')
  }

  const totalDiscovered = candidates.length
  const selected = candidates.slice(0, MAX_LOCAL_FILES)
  const rawFiles: RawRepoFile[] = []

  for (let i = 0; i < selected.length; i++) {
    const item = selected[i]
    try {
      const file = await item.getFile()
      if (file.size <= MAX_LOCAL_FILE_BYTES) {
        const content = await file.text()
        rawFiles.push({
          path: item.path,
          content,
          sizeBytes: file.size,
        })
      }
    } catch {
      // Skip unreadable files
    }

    if ((i + 1) % 10 === 0 || i + 1 === selected.length) {
      onProgress?.({
        phase: 'fetching',
        message: `Reading local project files (${i + 1}/${selected.length})...`,
        current: i + 1,
        total: selected.length,
      })
    }
  }

  onProgress?.({
    phase: 'parsing',
    message: 'Resolving local imports & generating 3D cosmos...',
    current: 1,
    total: 1,
  })

  return buildRepoGraph(rawFiles, {
    name: rootName,
    source: 'local',
    description: 'Local workspace loaded directly in-browser via File System Access API',
    truncated: totalDiscovered > MAX_LOCAL_FILES,
    totalFilesDiscovered: totalDiscovered,
  })
}

export async function loadFromDataTransfer(
  dataTransfer: DataTransfer,
  onProgress?: (progress: LoadProgress) => void,
): Promise<RepoGraph> {
  const items = Array.from(dataTransfer.items ?? [])
  const candidates: CandidateLocalFile[] = []
  let rootName = 'local-project'

  onProgress?.({
    phase: 'tree',
    message: 'Scanning dropped project directory...',
    current: 0,
    total: 1,
  })

  for (const rawItem of items) {
    if (rawItem.kind !== 'file') continue
    const item = rawItem as DataTransferItemWithFs

    // Prefer modern File System Access API
    if (typeof item.getAsFileSystemHandle === 'function') {
      try {
        const handle = await item.getAsFileSystemHandle()
        if (handle) {
          if (handle.kind === 'directory') {
            rootName = handle.name
            await collectFromDirectoryHandle(handle as FileSystemDirectoryHandle, '', candidates)
            continue
          } else if (handle.kind === 'file') {
            const fileHandle = handle as FileSystemFileHandle
            if (shouldIncludeRepoPath(fileHandle.name)) {
              candidates.push({ path: fileHandle.name, getFile: () => fileHandle.getFile() })
            }
            continue
          }
        }
      } catch {
        // Fallback below to webkitGetAsEntry
      }
    }

    if (typeof item.webkitGetAsEntry === 'function') {
      const entry = item.webkitGetAsEntry() as unknown as FsEntryLike | null
      if (entry) {
        if (entry.isDirectory) {
          rootName = entry.name
          const children = await readAllEntries(entry)
          for (const child of children) {
            await collectFromWebkitEntry(child, '', candidates)
          }
        } else if (entry.isFile && shouldIncludeRepoPath(entry.name)) {
          candidates.push({
            path: entry.name,
            getFile: () =>
              new Promise<File>((resolve, reject) => {
                entry.file?.(resolve, reject)
              }),
          })
        }
      }
    }
  }

  return materializeCandidateFiles(rootName, candidates, onProgress)
}

export async function pickLocalDirectory(
  onProgress?: (progress: LoadProgress) => void,
): Promise<RepoGraph> {
  const win = window as WindowWithPicker
  if (typeof win.showDirectoryPicker !== 'function') {
    throw new Error('DIR_PICKER_UNSUPPORTED')
  }

  const dirHandle = await win.showDirectoryPicker({ mode: 'read' })
  onProgress?.({
    phase: 'tree',
    message: `Scanning ${dirHandle.name}...`,
    current: 0,
    total: 1,
  })

  const candidates: CandidateLocalFile[] = []
  await collectFromDirectoryHandle(dirHandle, '', candidates)
  return materializeCandidateFiles(dirHandle.name, candidates, onProgress)
}

export async function loadFromFileList(
  fileList: FileList,
  onProgress?: (progress: LoadProgress) => void,
): Promise<RepoGraph> {
  const files = Array.from(fileList)
  const firstRel = (files[0] as File & { webkitRelativePath?: string })?.webkitRelativePath || ''
  const rootName = firstRel.includes('/') ? firstRel.split('/')[0] : 'local-project'

  const candidates: CandidateLocalFile[] = []
  for (const file of files) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    const stripped = rel.includes('/') ? rel.split('/').slice(1).join('/') : rel
    if (shouldIncludeRepoPath(stripped)) {
      candidates.push({
        path: stripped,
        getFile: async () => file,
      })
    }
  }

  return materializeCandidateFiles(rootName, candidates, onProgress)
}
