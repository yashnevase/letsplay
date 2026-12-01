/** Report errors captured by React Router's own boundary. */
import { useEffect } from "react";
import { useRouteError } from "react-router-dom";
import { reportError } from "../lib/report-error";
import { ErrorRecovery } from "./ErrorBoundary";

export function RouteError() {
  const error = useRouteError();
  useEffect(() => {
    reportError("render", error);
  }, [error]);
  return <ErrorRecovery />;
}
