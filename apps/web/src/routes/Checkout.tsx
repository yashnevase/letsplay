/** Render a clearly labelled, no-money checkout and its terminal outcomes. */
import { CheckoutLogin } from "../features/checkout/CheckoutLogin";
import { useState } from "react";
import { Link } from "react-router-dom";
import { BottomSheet } from "../components/ui/overlays";
import { EmptyState, TestModeBanner, Toast } from "../components/ui/core";
import { Stepper } from "../components/ui/booking";
import { Review } from "../features/checkout/Review";
import { formatDay, formatTime, money as price } from "../lib/format";
import { useCheckout, type Settlement } from "../features/checkout/useCheckout";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
const button = "min-h-11 rounded border px-4 disabled:opacity-60";

function Receipt({ result }: { result: Settlement }) {
  if (result.status === "paid" && result.bookingCode)
    return (
      <section className="my-5" role="status">
        <h2 className="text-xl font-semibold">Booking confirmed</h2>
        {result.bookingCode && <p>Confirmation code {result.bookingCode}</p>}
        <Link
          className="button primary mt-4"
          to={"/tickets/" + result.bookingCode}
        >
          View ticket
        </Link>
      </section>
    );
  if (result.status === "refunded")
    return (
      <p role="status" className="my-5">
        {result.refundReason === "HOLD_EXPIRED"
          ? "Your hold expired. The test payment was refunded."
          : "The test payment was refunded."}
      </p>
    );
  if (result.status === "refund_pending")
    return (
      <p role="status" className="my-5">
        The test refund is pending.
      </p>
    );
  return (
    <p role="status" className="my-5">
      Test payment declined.
    </p>
  );
}

function PaymentActions({
  checkout,
}: {
  checkout: ReturnType<typeof useCheckout>;
}) {
  const { order, result, pending, prepare, pay } = checkout;
  const [channel, setChannel] = useState("Card");
  if (!order)
    return (
      <button
        className={button + " mt-5"}
        disabled={pending}
        onClick={() => void prepare()}
      >
        {pending ? "Preparing…" : "Continue to test payment"}
      </button>
    );
  return (
    <section className="mt-5">
      <h2 className="text-xl font-semibold">
        Test total {money.format(order.amountPaise / 100)}
      </h2>
      {result ? (
        checkout.registrationId && result.status === "paid" ? (
          <p role="status">Team registration confirmed.</p>
        ) : (
          <Receipt result={result} />
        )
      ) : (
        <>
          <div className="flex gap-2" aria-label="Test payment method">
            {["Card", "UPI"].map((label) => (
              <button
                type="button"
                className={"button " + (channel === label ? "primary" : "")}
                aria-pressed={channel === label}
                key={label}
                onClick={() => setChannel(label)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="my-4">
            Use the simulator to test a payment. No payment details are needed.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              className={button + " bg-[var(--accent)] text-white"}
              disabled={pending}
              onClick={() => void pay("success")}
            >
              Simulate success
            </button>
            <button
              className={button}
              disabled={pending}
              onClick={() => void pay("failure")}
            >
              Simulate failure
            </button>
          </div>
        </>
      )}
      {result?.status === "failed" && (
        <button
          className={button}
          disabled={pending}
          onClick={() => void prepare(true)}
        >
          Try another test payment
        </button>
      )}
    </section>
  );
}

export function Component() {
  const checkout = useCheckout();
  const { selectable, pending, needsLogin, error, signIn } = checkout;
  const [showLogin, setShowLogin] = useState(true);
  return (
    <main className="shell page max-w-2xl stack">
      <a className="inline-flex min-h-11 items-center underline" href="/venues">
        Explore venues
      </a>
      <h1 className="headline">Checkout</h1>
      <div className="panel stack">
        <TestModeBanner />
        <Stepper step={checkout.order ? 2 : needsLogin ? 1 : 0} />
        <Review checkout={checkout} />
        {!selectable && (
          <EmptyState>Choose an available slot to start checkout.</EmptyState>
        )}
        {needsLogin && (
          <button className="button primary" onClick={() => setShowLogin(true)}>
            Sign in to continue
          </button>
        )}
        <BottomSheet
          open={needsLogin && showLogin}
          title="Continue checkout"
          onClose={() => setShowLogin(false)}
        >
          <CheckoutLogin pending={pending} signIn={signIn} />
        </BottomSheet>
        {selectable && !needsLogin && <PaymentActions checkout={checkout} />}
        {error && <Toast>{error}</Toast>}
        <Alternatives checkout={checkout} />
      </div>
    </main>
  );
}
function Alternatives({
  checkout,
}: {
  checkout: ReturnType<typeof useCheckout>;
}) {
  const id = checkout.resourceId;
  if (!id || !checkout.alternatives.length) return null;
  return (
    <section className="stack">
      <h2 className="subhead">Nearby times</h2>
      {checkout.alternatives.map((slot) => (
        <Link
          key={slot.startsAt}
          className="button"
          to={
            "/checkout?" +
            new URLSearchParams({
              resourceId: id,
              startsAt: slot.startsAt,
              endsAt: slot.endsAt,
            })
          }
        >
          {formatDay(slot.startsAt)} · {formatTime(slot.startsAt)} ·{" "}
          {price(slot.amountPaise)}
        </Link>
      ))}
    </section>
  );
}
