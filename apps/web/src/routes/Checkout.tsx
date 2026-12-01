/** Render a clearly labelled, no-money checkout and its terminal outcomes. */
import { CheckoutLogin } from "../features/checkout/CheckoutLogin";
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
        <Receipt result={result} />
      ) : (
        <>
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
  return (
    <main className="mx-auto max-w-xl p-6">
      <a className="inline-flex min-h-11 items-center underline" href="/venues">
        Explore venues
      </a>
      <h1 className="text-3xl font-semibold">Checkout</h1>
      <p className="mt-4 rounded-lg border border-amber-400 bg-amber-50 p-3 font-semibold text-amber-950">
        TEST MODE — no real money
      </p>
      {!selectable && (
        <p className="mt-5">Choose an available slot to start checkout.</p>
      )}
      {needsLogin && <CheckoutLogin pending={pending} signIn={signIn} />}
      {selectable && !needsLogin && <PaymentActions checkout={checkout} />}
      {error && (
        <p role="alert" className="mt-4">
          {error}
        </p>
      )}
    </main>
  );
}
