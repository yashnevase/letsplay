/** Health probes are public and accept no query parameters. */
import { z } from "zod";
export const healthQuery = z.object({}).strict();
