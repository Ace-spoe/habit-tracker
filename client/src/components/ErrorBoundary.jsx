import { Component } from "react";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (typeof this.props.onReset === "function") {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-[60vh] flex items-center justify-center p-6 bg-canvas text-ink"
        >
          <div className="max-w-md w-full bg-surface rounded-2xl p-6 border border-line text-center space-y-4">
            <h2 className="text-lg font-semibold text-ink">Something went wrong</h2>
            <p className="text-xs sm:text-sm text-ink-muted">
              {this.state.error?.message || "An unexpected error occurred while rendering this view."}
            </p>
            <div className="flex gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="hf-control min-h-[44px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg cursor-pointer"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="hf-control min-h-[44px] px-4 py-2 bg-surface-elevated border border-line hover:bg-surface-muted text-ink font-medium text-sm rounded-lg cursor-pointer"
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
