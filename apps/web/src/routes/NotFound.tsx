/** Provide a recovery path for unknown browser routes. */
import { Link } from "react-router-dom";

export function Component() {
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link className="inline-flex min-h-11 items-center underline" to="/">
        Back to LetsPlay
      </Link>
    </main>
  );
}
