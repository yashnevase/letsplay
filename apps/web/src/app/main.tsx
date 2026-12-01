/** Provide routing and server-state caching at the shared application boundary. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { RouteError } from "./RouteError";
import { ErrorBoundary } from "./ErrorBoundary";
import { reportError } from "../lib/report-error";
import "../styles/tokens.css";

window.onerror = (_message, _file, _line, _column, error) => {
  reportError("uncaught", error);
};

const hydrateFallbackElement = (
  <p role="status" className="p-6">
    Loading...
  </p>
);
const router = createBrowserRouter([
  {
    path: "/",
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../routes/Home"),
  },
  {
    path: "/admin/*",
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../routes/Admin"),
  },
  ...["/venues", "/play/:sportSlug/:citySlug"].map((path) => ({
    path,
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../routes/Catalog"),
  })),
  {
    path: "/venues/:citySlug/:venueSlug",
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../routes/Venue"),
  },
  {
    path: "/venues/:citySlug/:venueSlug/:resourceSlug",
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../routes/Resource"),
  },
  {
    path: "/checkout",
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../routes/Checkout"),
  },
  ...["/verify-email", "/reset-password"].map((path) => ({
    path,
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../routes/AccountToken"),
  })),
  {
    path: "*",
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../routes/NotFound"),
  },
]);
const root = document.querySelector("#root");
if (!root) throw new Error("Missing application root");
createRoot(root).render(
  <ErrorBoundary>
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </ErrorBoundary>,
);
