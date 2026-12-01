/** Offer a minimal public entry point while catalog features are built. */
import { useQuery } from "@tanstack/react-query";
import { apiGet, ApiError } from "../lib/api";

export function Component() {
  const probe = useQuery({
    queryKey: ["readiness"],
    queryFn: ({ signal }) => apiGet<{ status: string }>("/readyz", signal),
    retry: false,
    staleTime: 30_000,
  });
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-4xl font-semibold text-[var(--accent)]">LetsPlay</h1>
      <a
        href="/venues"
        className="mt-4 inline-flex min-h-11 items-center underline"
      >
        Explore venues
      </a>
      {probe.isPending ? (
        <p role="status" className="mt-4">
          Connecting…
        </p>
      ) : probe.isError ? (
        <div className="mt-4" role="status">
          <p>Service temporarily unavailable.</p>
          {probe.error instanceof ApiError && probe.error.requestId && (
            <p>Reference {probe.error.requestId}</p>
          )}
          <button
            className="min-h-11 underline"
            onClick={() => void probe.refetch()}
          >
            Try again
          </button>
        </div>
      ) : (
        <p className="mt-4">Service available.</p>
      )}
    </main>
  );
}
