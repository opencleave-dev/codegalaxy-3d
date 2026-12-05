import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('CodeGalaxy 3D runtime error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#030712] px-6 text-center">
          <div className="max-w-md rounded-2xl border border-rose-500/30 bg-slate-900/80 p-6 backdrop-blur-xl">
            <h1 className="text-lg font-semibold text-rose-300">WebGL / Render Context Error</h1>
            <p className="mt-2 text-sm text-slate-300">{this.state.message || 'An unexpected error occurred.'}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-cyan-400"
            >
              Reload Galaxy
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
