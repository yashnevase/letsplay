/** Keep the admin bundle separate until authentication and permissions arrive. */
import { Link } from "react-router-dom";

export function Component() {
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-semibold">Admin console</h1>
      <p className="mt-4">Administration is unavailable.</p>
      <Link className="inline-flex min-h-11 items-center underline" to="/">
        Back to LetsPlay
      </Link>
    </main>
  );
}
