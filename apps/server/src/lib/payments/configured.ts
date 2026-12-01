/** Non-shipped gateway choices fail closed and never expose the simulator. */
import { env } from "../../config/env";
import { MOCK_PROVIDER } from "../../constants/payment";
import { MockProvider } from "./mock";

export const configuredPaymentProvider =
  env.PAYMENT_PROVIDER === MOCK_PROVIDER
    ? new MockProvider(env.PAYMENT_WEBHOOK_SECRET)
    : null;
