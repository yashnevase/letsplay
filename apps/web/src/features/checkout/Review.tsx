/** Review the selected slot and its active hold window. */
import { useState, useEffect } from "react";
import { formatDay, formatTime } from "../../lib/format";
import type { useCheckout } from "./useCheckout";
function HoldClock({ deadline }: { deadline?: string | null }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!deadline) return null;
  const seconds = Math.max(0, Math.ceil((Date.parse(deadline) - now) / 1000));
  return (
    <p className="font-semibold">
      {seconds
        ? `Hold ends in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
        : "Your hold has expired."}
    </p>
  );
}

export function Review({
  checkout,
}: {
  checkout: ReturnType<typeof useCheckout>;
}) {
  const start = checkout.hold.data?.startsAt ?? checkout.startsAt;
  const end = checkout.hold.data?.endsAt ?? checkout.endsAt;
  return (
    <>
      {start && end && (
        <div>
          <h2 className="subhead">
            {checkout.hold.data?.resource.name ?? "Review your slot"}
          </h2>
          <p>
            {formatDay(start)} · {formatTime(start)}–{formatTime(end)}
          </p>
          <HoldClock deadline={checkout.hold.data?.holdExpiresAt} />
        </div>
      )}
    </>
  );
}
