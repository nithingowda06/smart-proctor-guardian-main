import React from "react";

type Props = { children: React.ReactNode };

type State = { hasError: boolean; info?: string };

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any) {
    // Basic logging; could be replaced with a remote logger
    // eslint-disable-next-line no-console
    console.error("Unhandled UI error:", error);
    this.setState({ info: String(error?.message || error) });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6">
          <div className="mx-auto max-w-xl rounded-lg border bg-background p-6">
            <h2 className="text-xl font-semibold">Something went wrong</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              The page encountered an unexpected error. Try refreshing the page or navigating back.
            </p>
            {this.state.info && (
              <pre className="mt-4 whitespace-pre-wrap text-xs text-muted-foreground">
                {this.state.info}
              </pre>
            )}
            <div className="mt-4">
              <button
                className="rounded-md border px-3 py-1 text-sm hover:bg-accent"
                onClick={() => window.location.reload()}
              >
                Refresh
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
