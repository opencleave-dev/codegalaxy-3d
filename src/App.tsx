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
import { recomputeGraphLayout } from './engine/forceLayout'
import {
  findShortestDependencyPath,
  generateArchitectureMarkdownReport,
} from './parser/architectureInsights'
import { buildLocalCommitEpochs, fetchGitHubCommitEpochs } from './parser/commitHistoryLoader'
import { computeBlastRadius } from './parser/dependencyParser'
import { loadGitHubRepo } from './parser/githubLoader'
import { loadFromDataTransfer, loadFromFileList, pickLocalDirectory } from './parser/localFolderLoader'
import { runRefactorSimulation } from './parser/refactorSimulator'
import type {
  CommitEpoch,
  DependencyPathResult,
  LayoutMode,
  LoadProgress,
  RepoGraph,
  VisualTuning,
  XRayMode,
} from './types/galaxy'
import { parseUrlHashState, serializeUrlHashState } from './utils/urlState'

const DEFAULT_TUNING: VisualTuning = {
  clusterSpread: 1.0,
  nodeScale: 1.0,
  bloomIntensity: 1.12,
  orbitSpeed: 1.0,
}

export default function App() {
  const initialUrl = useMemo(() => parseUrlHashState(window.location.hash), [])

  const [graph, setGraph] = useState<RepoGraph>(() => {
    if (initialUrl.repo === 'self') return buildSelfGalaxyGraph()
    return buildSampleCosmosGraph()
  })
  const [xRayMode, setXRayMode] = useState<XRayMode>(() => initialUrl.mode ?? 'cosmos')
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => initialUrl.layout ?? 'cosmos')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() =>
    initialUrl.repo && initialUrl.repo !== 'self' ? null : initialUrl.focus ?? null,
  )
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
  const [progress, setProgress] = useState<LoadProgress | null>(() =>
    initialUrl.repo && initialUrl.repo !== 'self'
      ? { phase: 'tree', message: `Connecting to ${initialUrl.repo}...`, current: 0, total: 1 }
      : null,
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [githubToken, setGithubToken] = useState('')
  const [teleportTarget, setTeleportTarget] = useState<TeleportTarget | null>(null)
  const [snapshotNonce, setSnapshotNonce] = useState(0)
  const [tuning, setTuning] = useState<VisualTuning>(DEFAULT_TUNING)

  // V3 Refactor Simulator State
  const [brokenEdgeIds, setBrokenEdgeIds] = useState<Set<string>>(() => new Set())
  const [removedNodeIds, setRemovedNodeIds] = useState<Set<string>>(() => new Set())

  // V3 Commit Time-Travel State
  const [historyOpen, setHistoryOpen] = useState(false)
  const [epochs, setEpochs] = useState<CommitEpoch[]>(() => buildLocalCommitEpochs(buildSampleCosmosGraph()))
  const [epochIndex, setEpochIndex] = useState(0)
  const [isPlayingHistory, setIsPlayingHistory] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)

  const abortRef = useRef<AbortController | null>(null)
  const dirInputRef = useRef<HTMLInputElement>(null)
  const dragCounterRef = useRef(0)
  const bootRepoDoneRef = useRef(false)

  const selectedNode = useMemo(
    () => (selectedNodeId ? graph.nodeMap[selectedNodeId] ?? null : null),
    [graph.nodeMap, selectedNodeId],
  )

  const blastRadius = useMemo(() => {
    if (!selectedNodeId) return null
    return computeBlastRadius(graph, selectedNodeId, {
      brokenEdgeIds,
      removedNodeIds,
    })
  }, [graph, selectedNodeId, brokenEdgeIds, removedNodeIds])

  const pathTrace = useMemo<DependencyPathResult | null>(() => {
    if (!selectedNodeId || !pathTargetId) return null
    return findShortestDependencyPath(graph, selectedNodeId, pathTargetId)
  }, [graph, selectedNodeId, pathTargetId])

  const simulation = useMemo(
    () => runRefactorSimulation(graph, brokenEdgeIds, removedNodeIds),
    [graph, brokenEdgeIds, removedNodeIds],
  )

  const activeCommit = useMemo(
    () => (historyOpen ? epochs[epochIndex] ?? null : null),
    [historyOpen, epochs, epochIndex],
  )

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

  const applyNewGraph = useCallback((nextGraph: RepoGraph, focusNodeId?: string) => {
    setGraph(nextGraph)
    setSelectedNodeId(focusNodeId && nextGraph.nodeMap[focusNodeId] ? focusNodeId : null)
    setHoveredNodeId(null)
    setPathTargetId(null)
    setLanguageFilter(null)
    setFolderFilter(null)
    setBrokenEdgeIds(new Set())
    setRemovedNodeIds(new Set())
    setHistoryOpen(false)
    setIsPlayingHistory(false)
    const initialEpochs = buildLocalCommitEpochs(nextGraph)
    setEpochs(initialEpochs)
    setEpochIndex(Math.max(0, initialEpochs.length - 1))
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
    async (url: string, focusId?: string) => {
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
        applyNewGraph(loaded, focusId)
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

  // Hydrate deep-linked GitHub repository if provided in URL hash on initial boot
  useEffect(() => {
    if (bootRepoDoneRef.current || !initialUrl.repo || initialUrl.repo === 'self') return
    bootRepoDoneRef.current = true
    const controller = new AbortController()
    abortRef.current = controller
    void loadGitHubRepo(initialUrl.repo, {
      signal: controller.signal,
      onProgress: setProgress,
    })
      .then((loaded) => {
        applyNewGraph(loaded, initialUrl.focus)
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== 'AbortError') {
          setErrorMessage((err as Error).message || 'Failed to load repository.')
        }
      })
      .finally(() => {
        setProgress(null)
      })
    return () => controller.abort()
  }, [initialUrl, applyNewGraph])

  // Keep shareable URL hash synced cleanly
  useEffect(() => {
    const repoIdentifier =
      graph.meta.source === 'self'
        ? 'self'
        : graph.meta.source === 'github' && graph.meta.owner
          ? `${graph.meta.owner}/${graph.meta.name}`
          : undefined
    const nextHash = serializeUrlHashState({
      repo: repoIdentifier,
      mode: xRayMode,
      layout: layoutMode,
      focus: selectedNodeId,
    })
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash || window.location.pathname + window.location.search)
    }
  }, [graph.meta.source, graph.meta.owner, graph.meta.name, xRayMode, layoutMode, selectedNodeId])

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

  const handleToggleHistory = useCallback(() => {
    setHistoryOpen((prev) => {
      const opening = !prev
      if (opening) {
        setPathTargetId(null)
        const baseEpochs = buildLocalCommitEpochs(graph)
        setEpochs(baseEpochs)
        setEpochIndex(0)
        setIsPlayingHistory(true)
        if (graph.meta.source === 'github') {
          setLoadingHistory(true)
          void fetchGitHubCommitEpochs(graph, { token: githubToken })
            .then((ghEpochs) => {
              setEpochs(ghEpochs)
              setEpochIndex(0)
            })
            .finally(() => setLoadingHistory(false))
        }
      } else {
        setIsPlayingHistory(false)
      }
      return opening
    })
  }, [graph, githubToken])

  // Auto-advance commit timeline playback when Time-Travel is playing
  useEffect(() => {
    if (!historyOpen || !isPlayingHistory || epochs.length <= 1) return
    const timer = window.setInterval(() => {
      setEpochIndex((curr) => {
        if (curr >= epochs.length - 1) {
          setIsPlayingHistory(false)
          return curr
        }
        return curr + 1
      })
    }, 1450)
    return () => window.clearInterval(timer)
  }, [historyOpen, isPlayingHistory, epochs.length])

  const handleTuningChange = useCallback(
    (patch: Partial<VisualTuning>) => {
      setTuning((prev) => {
        const next = { ...prev, ...patch }
        if (patch.clusterSpread !== undefined && Math.abs(patch.clusterSpread - prev.clusterSpread) > 0.01) {
          setGraph((curr) => recomputeGraphLayout(curr, next.clusterSpread))
        }
        return next
      })
    },
    [],
  )

  const handleResetTuning = useCallback(() => {
    setTuning(DEFAULT_TUNING)
    setGraph((curr) => recomputeGraphLayout(curr, DEFAULT_TUNING.clusterSpread))
  }, [])

  const handleToggleBreakEdge = useCallback((edgeId: string) => {
    setBrokenEdgeIds((prev) => {
      const next = new Set(prev)
      if (next.has(edgeId)) next.delete(edgeId)
      else next.add(edgeId)
      return next
    })
  }, [])

  const handleToggleRemoveNode = useCallback((nodeId: string) => {
    setRemovedNodeIds((prev) => {
      const next = new Set(prev)
      if (next.has(nodeId)) next.delete(nodeId)
      else next.add(nodeId)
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

  const handleCopyShareLink = useCallback(() => {
    void navigator.clipboard?.writeText(window.location.href).catch(() => {})
  }, [])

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
        else if (historyOpen) {
          setHistoryOpen(false)
          setIsPlayingHistory(false)
        } else if (pathTargetId) setPathTargetId(null)
        else if (selectedNodeId) setSelectedNodeId(null)
      } else if (!isTyping && !searchOpen) {
        if (e.key === '1') handleModeChange('cosmos')
        else if (e.key === '2') handleModeChange('blast')
        else if (e.key === '3') handleModeChange('complexity')
        else if (e.key === '4') handleModeChange('health')
        else if (e.key.toLowerCase() === 'v') handleToggleLayout()
        else if (e.key.toLowerCase() === 't') handleToggleHistory()
        else if (e.key.toLowerCase() === 'l') setShowLabels((v) => !v)
        else if (e.code === 'Space') {
          e.preventDefault()
          setAutoOrbit((v) => !v)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [searchOpen, historyOpen, pathTargetId, selectedNodeId, handleModeChange, handleToggleLayout, handleToggleHistory])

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
          simulation={simulation}
          activeCommit={activeCommit}
          tuning={tuning}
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
          tuning={tuning}
          onTokenChange={setGithubToken}
          onTuningChange={handleTuningChange}
          onResetTuning={handleResetTuning}
          onLoadGitHub={(url) => void handleLoadGitHub(url)}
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
          onCopyShareLink={handleCopyShareLink}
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
          simulation={simulation}
          historyOpen={historyOpen}
          epochs={epochs}
          epochIndex={epochIndex}
          isPlayingHistory={isPlayingHistory}
          loadingHistory={loadingHistory}
          hotspots={graph.hotspots}
          topHubNode={topHubNode}
          onChangeMode={handleModeChange}
          onToggleLayout={handleToggleLayout}
          onToggleHistory={handleToggleHistory}
          onSelectEpoch={(idx) => {
            setIsPlayingHistory(false)
            setEpochIndex(idx)
          }}
          onTogglePlayHistory={() => setIsPlayingHistory((p) => !p)}
          onTeleportToNode={teleportToNode}
          onClearPathTrace={() => setPathTargetId(null)}
          onBreakEdge={handleToggleBreakEdge}
          onResetSimulation={() => {
            setBrokenEdgeIds(new Set())
            setRemovedNodeIds(new Set())
          }}
          onExportReport={handleExportReport}
        />

        <CodePreviewDrawer
          node={selectedNode}
          allNodes={graph.nodes}
          blastRadius={blastRadius}
          simulation={simulation}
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
          onToggleRemoveNodeSim={handleToggleRemoveNode}
          onToggleBreakEdgeSim={handleToggleBreakEdge}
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
