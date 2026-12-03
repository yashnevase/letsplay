/** Keep idempotency keys stable across retries and move a new hold into a reloadable checkout URL. */
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiGet, apiPost, ApiError } from "../../lib/api";

type Outcome = "success" | "failure";
type Proof = { orderId: string; paymentId: string; signature: string };
export type Settlement = {
  status: string;
  bookingCode?: string;
  refundReason?: string;
};
type Order = Settlement & {
  orderId: string;
  amountPaise: number;
  provider: string;
};

function keyFor(scope: string, reset = false) {
  const storageKey = "letsplay-checkout:" + scope;
  const key =
    (reset ? undefined : sessionStorage.getItem(storageKey)) ??
    crypto.randomUUID();
  sessionStorage.setItem(storageKey, key);
  return key;
}

async function csrf() {
  return (await apiGet<{ csrfToken: string }>("/api/v1/auth/csrf")).csrfToken;
}

async function checkoutHold(
  selection: { resourceId: string; startsAt: string; endsAt: string },
  token: string,
) {
  const { resourceId, startsAt, endsAt } = selection;
  const scope = "hold:" + resourceId + ":" + startsAt + ":" + endsAt;
  const request = (reset = false) =>
    apiPost<{ id: string; status: string; holdExpiresAt: string | null }>(
      "/api/v1/bookings/hold",
      selection,
      token,
      keyFor(scope, reset),
    );
  const hold = await request();
  if (
    hold.status === "expired" ||
    hold.status === "cancelled" ||
    (hold.status === "held" &&
      hold.holdExpiresAt &&
      Date.parse(hold.holdExpiresAt) <= Date.now())
  )
    return request(true);
  return hold;
}

export function useCheckout() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const bookingId = useParams().holdId ?? params.get("bookingId");
  const registrationId = params.get("registrationId");
  const resourceId = params.get("resourceId");
  const startsAt = params.get("startsAt");
  const endsAt = params.get("endsAt");
  const selectable = Boolean(
    bookingId || registrationId || (resourceId && startsAt && endsAt),
  );
  const hold = useQuery({
    queryKey: ["hold", bookingId],
    enabled: !!bookingId,
    retry: false,
    queryFn: ({ signal }) =>
      apiGet<{
        holdExpiresAt: string | null;
        startsAt: string;
        endsAt: string;
        amountPaise: number;
        resource: { name: string; venue: { name: string } };
      }>("/api/v1/bookings/holds/" + bookingId, signal),
  });
  const [order, setOrder] = useState<Order>();
  const [result, setResult] = useState<Settlement>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [alternatives, setAlternatives] = useState<
    { startsAt: string; endsAt: string; amountPaise: number }[]
  >([]);
  const [needsLogin, setNeedsLogin] = useState(false);

  async function run(action: () => Promise<void>) {
    setPending(true);
    setError("");
    setAlternatives([]);
    try {
      await action();
      setNeedsLogin(false);
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === "SLOT_TAKEN") {
        const details = failure.details as
          { alternatives?: typeof alternatives } | undefined;
        setAlternatives(details?.alternatives ?? []);
      }
      if (failure instanceof ApiError && failure.status === 401)
        setNeedsLogin(true);
      else
        setError(
          failure instanceof ApiError
            ? failure.message
            : "Checkout could not continue. Try again or choose another slot.",
        );
    } finally {
      setPending(false);
    }
  }

  async function prepare(rotated = false) {
    await run(async () => {
      const token = await csrf();
      let target = bookingId ?? registrationId;
      if (!target && resourceId && startsAt && endsAt) {
        const hold = await checkoutHold(
          { resourceId, startsAt, endsAt },
          token,
        );
        target = hold.id;
        navigate("/checkout/" + encodeURIComponent(target), {
          replace: true,
        });
      }
      if (!target) return;
      const next = await apiPost<Order>(
        "/api/v1/payments/order",
        { purpose: registrationId ? "registration" : "booking", refId: target },
        token,
        keyFor("order:" + target, rotated),
      );
      setOrder(next);
      setResult(next.status === "created" ? undefined : next);
    });
  }

  async function pay(outcome: Outcome) {
    if (!order) return;
    await run(async () => {
      const token = await csrf();
      const simulated = await apiPost<Settlement & { callback?: Proof }>(
        "/api/v1/payments/mock/simulate",
        { orderId: order.orderId, outcome },
        token,
      );
      const verified = simulated.callback
        ? await apiPost<Settlement>(
            "/api/v1/payments/verify",
            simulated.callback,
            token,
          )
        : simulated;
      setResult(verified);
    });
  }

  async function signIn(email: string, password: string) {
    await run(async () => {
      await apiPost("/api/v1/auth/login", { email, password }, await csrf());
    });
  }

  return {
    selectable,
    order,
    result,
    pending,
    error,
    needsLogin,
    prepare,
    pay,
    signIn,
    hold,
    startsAt,
    endsAt,
    registrationId,
    resourceId,
    alternatives,
  };
}
