import React, { ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-screen bg-background text-foreground p-4">
          <div className="max-w-md w-full text-center p-8 rounded-xl border border-border bg-card">
            <h1 className="text-3xl sm:text-4xl leading-tight mb-2">Something went wrong</h1>
            <p className="text-muted-foreground mb-6">
              This page hit an unexpected error. Reloading usually fixes it; your data is safe.
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-md bg-primary text-primary-foreground hover:opacity-90"
              >
                Reload page
              </button>
              <button
                onClick={() => {
                  window.location.href = '/';
                }}
                className="px-4 py-2 rounded-md border border-border hover:bg-muted"
              >
                Go to home
              </button>
            </div>
            {/* Technical details are for developers only. */}
            {import.meta.env.DEV && this.state.error && (
              <details className="text-left whitespace-pre-wrap text-xs text-muted-foreground mt-6">
                <summary className="cursor-pointer">Error details</summary>
                {this.state.error.stack || this.state.error.message}
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
