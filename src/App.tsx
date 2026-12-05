import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { spatialAudio } from './audio/spatialAudio'
import { ErrorBoundary } from './components/ErrorBoundary'
import { GalaxyCanvas, type TeleportTarget } from './components/galaxy/GalaxyCanvas'
import { CodePreviewDrawer } from './components/hud/CodePreviewDrawer'
import { DropZoneOverlay } from './components/hud/DropZoneOverlay'
import { LanguageLegend } from './components/hud/LanguageLegend'
import { SearchTeleportModal } from './components/hud/SearchTeleportModal'
import { TopCommandBar } from './components/hud/TopCommandBar'
import { XRayDock } from './components/hud/XRayDock'
import { buildSampleCosmosGraph, buildSelfGalaxyGraph } from './data/sampleCodebases'
import {
  findShortestDependencyPath,
  generateArchitectureMarkdownReport,
} from './parser/architectureInsights'
import { computeBlastRadius } from './parser/dependencyParser'
import { loadGitHubRepo } from './parser/githubLoader'
import { loadFromDataTransfer, loadFromFileList, pickLocalDirectory } from './parser/localFolderLoader'
import type { DependencyPathResult, LayoutMode, LoadProgress, RepoGraph, XRayMode } from './types/galaxy'

export default function App() {
  const [graph, setGraph] = useState<RepoGraph>(() => buildSampleCosmosGraph())
  const [xRayMode, setXRayMode] = useState<XRayMode>('cosmos')
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('cosmos')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [pathTargetId, setPathTargetId] = useState<string | null>(null)
  const [languageFilter, setLanguageFilter] = useState<string | null>(null)
  const [folderFilter, setFolderFilter] = useState<string | null>(null)
  const [autoOrbit, setAutoOrbit] = useState(true)
  const [showLabels, setShowLabels] = useState(true)
  const [muted, setMuted] = useState(false)
  const [fps, setFps] = useState(60)
  const [searchOpen, setSearchOpen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [progress, setProgress] = useState<LoadProgress | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [githubToken, setGithubToken] = useState('')
  const [teleportTarget, setTeleportTarget] = useState<TeleportTarget | null>(null)
  const [snapshotNonce, setSnapshotNonce] = useState(0)

  const abortRef = useRef<AbortController | null>(null)
  const dirInputRef = useRef<HTMLInputElement>(null)
  const dragCounterRef = useRef(0)

  const selectedNode = useMemo(
    () => (selectedNodeId ? graph.nodeMap[selectedNodeId] ?? null : null),
    [graph.nodeMap, selectedNodeId],
  )

  const blastRadius = useMemo(() => {
    if (!selectedNodeId) return null
    return computeBlastRadius(graph, selectedNodeId)
  }, [graph, selectedNodeId])

  const pathTrace = useMemo<DependencyPathResult | null>(() => {
    if (!selectedNodeId || !pathTargetId) return null
    return findShortestDependencyPath(graph, selectedNodeId, pathTargetId)
  }, [graph, selectedNodeId, pathTargetId])

  const topHubNode = useMemo(() => {
    if (graph.nodes.length === 0) return null
    return [...graph.nodes].sort((a, b) => b.importedBy.length - a.importedBy.length)[0] ?? null
  }, [graph.nodes])

  const resetCamera = useCallback(() => {
    const spread = Math.max(46, Math.min(115, 28 + Math.sqrt(graph.nodes.length) * 4.5))
    setTeleportTarget({
      position: [0, spread * 0.36, spread],
      lookAt: [0, 0, 0],
      nonce: Date.now(),
    })
  }, [graph.nodes.length])

  const applyNewGraph = useCallback((nextGraph: RepoGraph) => {
    setGraph(nextGraph)
    setSelectedNodeId(null)
    setHoveredNodeId(null)
    setPathTargetId(null)
    setLanguageFilter(null)
    setFolderFilter(null)
    setErrorMessage(null)
    const spread = Math.max(46, Math.min(115, 28 + Math.sqrt(nextGraph.nodes.length) * 4.5))
    setTeleportTarget({
      position: [0, spread * 0.36, spread],
      lookAt: [0, 0, 0],
      nonce: Date.now(),
    })
  }, [])

  const teleportToNode = useCallback(
    (nodeId: string) => {
      const node = graph.nodeMap[nodeId]
      if (!node) return
      setSelectedNodeId(nodeId)
      const [nx, ny, nz] = layoutMode === 'strata' ? node.strataPosition : node.position
      const dist = Math.hypot(nx, nz)
      const dirX = dist > 0.5 ? nx / dist : 0.45
      const dirZ = dist > 0.5 ? nz / dist : 0.89
      const pullBack = Math.max(11, node.radius * 7.5)
      setTeleportTarget({
        position: [nx + dirX * pullBack, ny + 4.2, nz + dirZ * pullBack],
        lookAt: [nx, ny, nz],
        nonce: Date.now(),
      })
      spatialAudio.playTeleport()
    },
    [graph.nodeMap, layoutMode],
  )

  const handleLoadGitHub = useCallback(
    async (url: string) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setErrorMessage(null)
      setProgress({ phase: 'tree', message: 'Connecting to GitHub API...', current: 0, total: 1 })
      try {
        const loaded = await loadGitHubRepo(url, {
          token: githubToken,
          signal: controller.signal,
          onProgress: setProgress,
        })
        applyNewGraph(loaded)
        spatialAudio.playModeShift('cosmos')
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setErrorMessage((err as Error).message || 'Failed to load repository.')
        }
      } finally {
        setProgress(null)
      }
    },
    [applyNewGraph, githubToken],
  )

  const handlePickLocalFolder = useCallback(async () => {
    setErrorMessage(null)
    try {
      const loaded = await pickLocalDirectory(setProgress)
      applyNewGraph(loaded)
      spatialAudio.playModeShift('cosmos')
    } catch (err) {
      const e = err as Error
      if (e.name === 'AbortError') {
        // User canceled native directory picker
      } else if (e.message === 'DIR_PICKER_UNSUPPORTED') {
        dirInputRef.current?.click()
      } else {
        setErrorMessage(e.message || 'Unable to read local directory.')
      }
    } finally {
      setProgress(null)
    }
  }, [applyNewGraph])

  const handleModeChange = useCallback(
    (mode: XRayMode) => {
      setPathTargetId(null)
      setXRayMode(mode)
      spatialAudio.playModeShift(mode)
      if (mode === 'blast' && !selectedNodeId && topHubNode) {
        setSelectedNodeId(topHubNode.id)
      }
    },
    [selectedNodeId, topHubNode],
  )

  const handleToggleLayout = useCallback(() => {
    setLayoutMode((prev) => {
      const next = prev === 'cosmos' ? 'strata' : 'cosmos'
      spatialAudio.playModeShift(next === 'strata' ? 'health' : 'cosmos')
      return next
    })
  }, [])

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev
      spatialAudio.setMuted(next)
      return next
    })
  }, [])

  const handleSnapshotDataUrl = useCallback(
    (dataUrl: string) => {
      const link = document.createElement('a')
      link.download = `codegalaxy-${graph.meta.name.replace(/[^a-z0-9-_]/gi, '_')}.png`
      link.href = dataUrl
      link.click()
    },
    [graph.meta.name],
  )

  const handleExportReport = useCallback(() => {
    const md = generateArchitectureMarkdownReport(graph)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.download = `codegalaxy-audit-${graph.meta.name.replace(/[^a-z0-9-_]/gi, '_')}.md`
    link.href = url
    link.click()
    URL.revokeObjectURL(url)
  }, [graph])

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA'

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      } else if (e.key === '/' && !isTyping) {
        e.preventDefault()
        setSearchOpen(true)
      } else if (e.key === 'Escape') {
        if (searchOpen) setSearchOpen(false)
        else if (pathTargetId) setPathTargetId(null)
        else if (selectedNodeId) setSelectedNodeId(null)
      } else if (!isTyping && !searchOpen) {
        if (e.key === '1') handleModeChange('cosmos')
        else if (e.key === '2') handleModeChange('blast')
        else if (e.key === '3') handleModeChange('complexity')
        else if (e.key === '4') handleModeChange('health')
        else if (e.key.toLowerCase() === 'v') handleToggleLayout()
        else if (e.key.toLowerCase() === 'l') setShowLabels((v) => !v)
        else if (e.code === 'Space') {
          e.preventDefault()
          setAutoOrbit((v) => !v)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [searchOpen, pathTargetId, selectedNodeId, handleModeChange, handleToggleLayout])

  // Global window drag-and-drop for local project folders
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault()
        dragCounterRef.current += 1
        setIsDragging(true)
      }
    }
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault()
      }
    }
    const onDragLeave = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault()
        dragCounterRef.current = Math.max(0, dragCounterRef.current - 1)
        if (dragCounterRef.current === 0) setIsDragging(false)
      }
    }
    const onDrop = async (e: DragEvent) => {
      e.preventDefault()
      dragCounterRef.current = 0
      setIsDragging(false)
      if (!e.dataTransfer) return
      setErrorMessage(null)
      try {
        const loaded = await loadFromDataTransfer(e.dataTransfer, setProgress)
        applyNewGraph(loaded)
        spatialAudio.playModeShift('cosmos')
      } catch (err) {
        setErrorMessage((err as Error).message || 'Could not parse dropped folder.')
      } finally {
        setProgress(null)
      }
    }

    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [applyNewGraph])

  return (
    <ErrorBoundary>
      <div className="relative h-screen w-screen overflow-hidden bg-[#02040a] select-none">
        <input
          ref={dirInputRef}
          type="file"
          className="hidden"
          multiple
          webkitdirectory=""
          onChange={async (e) => {
            const files = e.target.files
            if (!files || files.length === 0) return
            setErrorMessage(null)
            try {
              const loaded = await loadFromFileList(files, setProgress)
              applyNewGraph(loaded)
            } catch (err) {
              setErrorMessage((err as Error).message || 'Unable to parse selected folder.')
            } finally {
              setProgress(null)
              e.target.value = ''
            }
          }}
        />

        <GalaxyCanvas
          graph={graph}
          xRayMode={xRayMode}
          layoutMode={layoutMode}
          selectedNodeId={selectedNodeId}
          hoveredNodeId={hoveredNodeId}
          blastRadius={blastRadius}
          pathTrace={pathTrace}
          languageFilter={languageFilter}
          folderFilter={folderFilter}
          autoOrbit={autoOrbit}
          showLabels={showLabels}
          teleportTarget={teleportTarget}
          snapshotNonce={snapshotNonce}
          onHoverNode={setHoveredNodeId}
          onSelectNode={(id) => {
            setPathTargetId(null)
            setSelectedNodeId(id)
          }}
          onFpsSample={setFps}
          onSnapshotDataUrl={handleSnapshotDataUrl}
        />

        <TopCommandBar
          graph={graph}
          fps={fps}
          autoOrbit={autoOrbit}
          showLabels={showLabels}
          muted={muted}
          loading={Boolean(progress)}
          githubToken={githubToken}
          onTokenChange={setGithubToken}
          onLoadGitHub={handleLoadGitHub}
          onLoadSample={() => {
            applyNewGraph(buildSampleCosmosGraph())
            spatialAudio.playModeShift('cosmos')
          }}
          onLoadSelf={() => {
            applyNewGraph(buildSelfGalaxyGraph())
            spatialAudio.playModeShift('cosmos')
          }}
          onPickLocalFolder={handlePickLocalFolder}
          onOpenSearch={() => setSearchOpen(true)}
          onToggleAutoOrbit={() => setAutoOrbit((v) => !v)}
          onToggleLabels={() => setShowLabels((v) => !v)}
          onResetCamera={resetCamera}
          onToggleMute={handleToggleMute}
          onExportPng={() => setSnapshotNonce((n) => n + 1)}
          onExportReport={handleExportReport}
        />

        <LanguageLegend
          languages={graph.languageBreakdown}
          folders={graph.folders}
          activeLanguage={languageFilter}
          activeFolder={folderFilter}
          hasOpenDrawer={Boolean(selectedNode)}
          onToggleLanguage={(lang) => {
            setFolderFilter(null)
            setLanguageFilter((curr) => (curr === lang ? null : lang))
          }}
          onToggleFolder={(folderId) => {
            setLanguageFilter(null)
            setFolderFilter((curr) => (curr === folderId ? null : folderId))
          }}
        />

        <XRayDock
          xRayMode={xRayMode}
          layoutMode={layoutMode}
          selectedNode={selectedNode}
          blastRadius={blastRadius}
          pathTrace={pathTrace}
          diagnostics={graph.diagnostics}
          hotspots={graph.hotspots}
          topHubNode={topHubNode}
          onChangeMode={handleModeChange}
          onToggleLayout={handleToggleLayout}
          onTeleportToNode={teleportToNode}
          onClearPathTrace={() => setPathTargetId(null)}
          onExportReport={handleExportReport}
        />

        <CodePreviewDrawer
          node={selectedNode}
          allNodes={graph.nodes}
          blastRadius={blastRadius}
          xRayMode={xRayMode}
          onClose={() => {
            setPathTargetId(null)
            setSelectedNodeId(null)
          }}
          onTeleportToNode={teleportToNode}
          onInspectBlastRadius={() => {
            setPathTargetId(null)
            setXRayMode('blast')
            spatialAudio.playModeShift('blast')
          }}
          onTracePathTo={(targetId) => {
            setPathTargetId(targetId)
            spatialAudio.playTeleport()
          }}
        />

        <SearchTeleportModal
          open={searchOpen}
          nodes={graph.nodes}
          onClose={() => setSearchOpen(false)}
          onTeleport={teleportToNode}
        />

        <DropZoneOverlay
          isDragging={isDragging}
          progress={progress}
          errorMessage={errorMessage}
          onCancelLoad={() => {
            abortRef.current?.abort()
            setProgress(null)
          }}
          onDismissError={() => setErrorMessage(null)}
        />
      </div>
    </ErrorBoundary>
  )
}
