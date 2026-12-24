import { Component, type ReactNode } from "react";
import Message from "@/components/Message";

/** Shows a message instead of a blank page if something fails to render. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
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
