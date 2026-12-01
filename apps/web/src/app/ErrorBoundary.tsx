/** Recover from rendering failures and report them without interrupting navigation. */
import { Component, type ReactNode } from "react";
import { reportError } from "../lib/report-error";

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    reportError("render", error);
  }

  render() {
    return this.state.failed ? <ErrorRecovery /> : this.props.children;
  }
}

/** Offer the same recovery action for application and route errors. */
export function ErrorRecovery() {
  return (
    <main role="alert" className="mx-auto max-w-xl p-6">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <button
        className="min-h-11 underline"
        onClick={() => window.location.reload()}
      >
        Reload page
      </button>
    </main>
  );
}
