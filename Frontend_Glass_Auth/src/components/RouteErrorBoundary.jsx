import { Component } from "react";
import { Button } from "@/components/ui/button";

function isChunkLoadError(error) {
  const msg = String(error?.message || error || "");
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Loading chunk [\d]+ failed/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /MIME type of ["']?text\/html/i.test(msg) ||
    error?.name === "ChunkLoadError"
  );
}

/**
 * Catches route/lazy-load failures so the app does not stay on a blank white screen.
 * Chunk / stale-deploy errors prompt a hard reload for a fresh index + assets.
 */
export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[RouteErrorBoundary]", error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.assign("/");
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const chunk = isChunkLoadError(error);

    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4 pt-24 pb-12">
        <div className="max-w-md w-full text-center">
          <p className="text-[10px] uppercase tracking-[0.3em] text-brand mb-3">
            {chunk ? "Update available" : "Something went wrong"}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl text-ink font-normal mb-3">
            {chunk ? "A newer version of the site is ready" : "This page could not be shown"}
          </h1>
          <p className="text-sm text-muted leading-relaxed mb-8">
            {chunk
              ? "Your browser loaded an outdated page file. Reload once to fetch the latest scripts — this usually fixes the blank screen."
              : "An unexpected error stopped this page. Reload or go home to continue."}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button type="button" onClick={this.handleReload} className="min-w-[10rem]">
              Reload page
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={this.handleGoHome}
              className="min-w-[10rem]"
            >
              Go to home
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export { isChunkLoadError };
