import React from 'react';
import { Code2, RefreshCw, Home } from 'lucide-react';
import { Button } from './ui/button';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundaryClass extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error caught by boundary:', error);
    console.error('Component stack:', errorInfo.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorFallback
          error={this.state.error}
          onReset={this.handleReset}
        />
      );
    }
    return this.props.children;
  }
}

function ErrorFallback({
  error,
  onReset,
}: {
  error: Error | null;
  onReset: () => void;
}) {
  const is404 = error?.message?.includes('404') || error?.message?.toLowerCase().includes('not found');

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-muted mb-6">
          <Code2 className="w-6 h-6 text-muted-foreground" />
        </div>

        <h1 className="text-xl font-semibold text-foreground mb-2">
          {is404 ? 'Route not implemented' : 'Something went wrong'}
        </h1>

        <p className="text-sm text-muted-foreground mb-6">
          {is404
            ? 'This page hasn\'t been built yet. Ask the coding agent to implement it.'
            : 'An unexpected error occurred. Try refreshing or ask the coding agent to fix it.'
          }
        </p>

        {error && (
          <div className="mb-6 p-3 bg-muted rounded-md text-xs font-mono text-muted-foreground text-left overflow-auto max-h-20">
            {error.message}
          </div>
        )}

        <div className="flex gap-2 justify-center">
          <Button onClick={onReset} variant="outline" size="sm">
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Retry
          </Button>
          <Button
            onClick={() => (window.location.href = '/')}
            variant="outline"
            size="sm"
          >
            <Home className="w-3.5 h-3.5 mr-1.5" />
            Home
          </Button>
        </div>
      </div>
    </div>
  );
}

export const ErrorBoundary = ErrorBoundaryClass;
export default ErrorBoundary;
