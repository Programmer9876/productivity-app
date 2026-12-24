import { Component, type ReactNode } from "react";
import Message from "@/components/Message";

interface Props {
  children: ReactNode;
  /** Shown in place of the children; a full-page message by default. */
  fallback?: ReactNode;
}

/** Shows a message instead of a blank page if something fails to render. */
export default class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { children, fallback } = this.props;
    if (!this.state.failed) return children;
    if (fallback !== undefined) return fallback;
    return (
      <Message title="Something broke">
        <p>Your saved data is safe.</p>
        <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-4">
          Reload
        </button>
      </Message>
    );
  }
}
