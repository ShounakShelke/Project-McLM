import React from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto my-12 max-w-xl rounded-xl border border-red-400/50 bg-surface p-6 text-ink shadow-lg">
          <h1 className="font-heading text-lg font-bold text-ink-danger">
            Project McLM Runtime Error
          </h1>
          <p className="mt-2 text-xs text-muted">
            Something failed while rendering the UI. Details:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-surface-alt p-3 font-mono text-xs text-ink">
            {this.state.error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="ink-btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-bold"
          >
            Reload App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
