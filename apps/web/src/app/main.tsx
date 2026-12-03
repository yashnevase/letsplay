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
    path: "/admin",
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../layouts/Admin"),
    children: [
      { index: true, lazy: () => import("../routes/Admin") },
      { path: ":section", lazy: () => import("../routes/Admin") },
    ],
  },
  {
    hydrateFallbackElement,
    errorElement: <RouteError />,
    lazy: () => import("../layouts/Public"),
    children: [
      { path: "/", lazy: () => import("../routes/Home") },
      ...["/explore", "/venues", "/play/:sportSlug/:citySlug"].map((path) => ({
        path,
        lazy: () => import("../routes/Catalog"),
      })),
      {
        path: "/venues/:citySlug/:venueSlug",
        lazy: () => import("../routes/Venue"),
      },
      {
        path: "/venues/:citySlug/:venueSlug/:resourceSlug",
        lazy: () => import("../routes/Resource"),
      },
      { path: "/checkout/:holdId?", lazy: () => import("../routes/Checkout") },
      { path: "/tickets/:code", lazy: () => import("../routes/Ticket") },
      { path: "/tournaments", lazy: () => import("../routes/Tournaments") },
      {
        path: "/tournaments/:slug",
        lazy: () => import("../routes/Tournament"),
      },
      { path: "/find-players", lazy: () => import("../routes/FindPlayers") },
      { path: "/players/:username", lazy: () => import("../routes/Player") },
      { path: "/announcements", lazy: () => import("../routes/Announcements") },
      { path: "/account", lazy: () => import("../routes/Account") },
      {
        path: "/organizer/apply",
        lazy: () => import("../routes/OrganizerApply"),
      },
    ],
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
