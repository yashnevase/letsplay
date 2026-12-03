/** Show application status and accept a verified user's organizer request. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  QueryState,
  Toast,
} from "../components/ui/core";
import { apiGet, apiPost, ApiError } from "../lib/api";
type Application = {
  id: string;
  status: string;
  orgName: string;
  message: string;
  reviewNote: string | null;
};
export function Component() {
  const client = useQueryClient();
  const application = useQuery({
    queryKey: ["application"],
    retry: false,
    queryFn: ({ signal }) =>
      apiGet<Application | null>("/api/v1/organizers/application", signal),
  });
  const apply = useMutation({
    mutationFn: (form: FormData) =>
      apiPost<Application>("/api/v1/organizers/apply", {
        orgName: form.get("organization"),
        message: form.get("message"),
      }),
    onSuccess: (row) => client.setQueryData(["application"], row),
  });
  const row = application.data;
  return (
    <main className="shell page stack max-w-3xl">
      <h1 className="headline">Become an organizer</h1>
      <p className="muted">
        Tell us about the games or tournaments you want to host.
      </p>
      {application.error instanceof ApiError &&
      application.error.status === 401 ? (
        <EmptyState>
          <Link className="button primary" to="/account">
            Sign in to apply
          </Link>
        </EmptyState>
      ) : (
        <QueryState query={application}>
          {row && (
            <Card>
              <Badge>{row.status}</Badge>
              <h2 className="subhead">{row.orgName}</h2>
              <p>{row.reviewNote || row.message}</p>
              {row.status === "approved" && (
                <Link to="/admin" className="button primary">
                  Open admin console
                </Link>
              )}
            </Card>
          )}
          {(!row || row.status === "rejected") && (
            <form
              className="panel stack"
              onSubmit={(event) => {
                event.preventDefault();
                apply.mutate(new FormData(event.currentTarget));
              }}
            >
              <label className="field">
                Organization name
                <input required name="organization" maxLength={120} />
              </label>
              <label className="field">
                What will you host?
                <textarea required name="message" maxLength={190} />
              </label>
              <Button className="primary" disabled={apply.isPending}>
                Submit application
              </Button>
              {apply.isError && <Toast>{apply.error.message}</Toast>}
            </form>
          )}
        </QueryState>
      )}
    </main>
  );
}
