/** Give signed-out visitors a direct recovery action. */
import { Link } from "react-router-dom";
import { ApiError } from "../../lib/api";
export function GameError({ error }: { error: Error }) {
  return error instanceof ApiError && error.status === 401 ? (
    <Link className="underline" to="/account">
      Sign in to continue
    </Link>
  ) : (
    error.message
  );
}
