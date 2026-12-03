/** Keep sign-in, booking history and profile settings close to the player. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CheckoutLogin } from "../features/checkout/CheckoutLogin";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  QueryState,
  Toast,
} from "../components/ui/core";
import { PermissionGate } from "./guards";
import { apiGet, apiPost, apiWrite, ApiError } from "../lib/api";
import { History } from "../features/account/History";
type Account = {
  name: string;
  username: string;
  email: string;
  bio: string | null;
  avatarUrl: string | null;
};
function EditProfile({ account }: { account: Account }) {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (values: FormData) =>
      apiWrite<Account>("/api/v1/me", "PATCH", {
        name: values.get("name"),
        bio: values.get("bio"),
      }),
    onSuccess: (row) => client.setQueryData(["account"], row),
  });
  return (
    <form
      className="panel stack"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(new FormData(event.currentTarget));
      }}
    >
      <h2 className="subhead">Profile settings</h2>
      <label className="field">
        Display name
        <input
          name="name"
          defaultValue={account.name}
          maxLength={100}
          required
        />
      </label>
      <label className="field">
        Bio
        <textarea name="bio" defaultValue={account.bio ?? ""} maxLength={180} />
      </label>
      <Button className="primary w-fit" disabled={save.isPending}>
        Save profile
      </Button>
      {save.isSuccess && <p role="status">Profile updated.</p>}
      {save.isError && <Toast>{save.error.message}</Toast>}
    </form>
  );
}
export function Component() {
  const client = useQueryClient();
  const account = useQuery({
    queryKey: ["account"],
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        return await apiGet<Account>("/api/v1/me", signal);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
  });
  const signIn = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      apiPost("/api/v1/auth/login", { email, password }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["account"] });
      void client.invalidateQueries({ queryKey: ["permissions"] });
    },
  });
  const signOut = useMutation({
    mutationFn: () => apiPost("/api/v1/auth/logout", {}),
    onSuccess: () => {
      client.clear();
      client.setQueryData(["account"], null);
      client.setQueryData(["permissions"], []);
    },
  });
  return (
    <main className="shell page stack">
      <h1 className="headline">Your account</h1>
      <QueryState query={account}>
        {account.data ? (
          <>
            <Card>
              <div className="flex flex-wrap items-center gap-4">
                <Avatar name={account.data.name} src={account.data.avatarUrl} />
                <div>
                  <h2 className="subhead">{account.data.name}</h2>
                  <p className="muted">{account.data.email}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  className="button"
                  to={"/players/" + account.data.username}
                >
                  Public profile
                </Link>
                <Link className="button" to="/organizer/apply">
                  Organizer application
                </Link>
                <PermissionGate permission="tournament:manage:own">
                  <Link className="button" to="/admin">
                    Admin console
                  </Link>
                </PermissionGate>
                <Button
                  disabled={signOut.isPending}
                  onClick={() => signOut.mutate()}
                >
                  Sign out
                </Button>
              </div>
              {signOut.isError && <Toast>{signOut.error.message}</Toast>}
            </Card>
            <History />
            <EditProfile account={account.data} />
          </>
        ) : (
          <div className="panel max-w-lg">
            <EmptyState>Sign in to see your bookings and profile.</EmptyState>
            <CheckoutLogin
              title="Sign in"
              pending={signIn.isPending}
              signIn={async (email, password) => {
                await signIn
                  .mutateAsync({ email, password })
                  .catch(() => undefined);
              }}
            />
            {signIn.isError && <Toast>{signIn.error.message}</Toast>}
          </div>
        )}
      </QueryState>
    </main>
  );
}
