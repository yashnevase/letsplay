/** Retry rolled-back writes when a database reports transient contention. */
import { setTimeout as wait } from "node:timers/promises";
import { HOLD_RETRY_DELAYS_MS } from "../../constants/booking";
import { unitOfWork } from "../../lib/prisma";
import {
  tournamentRepository,
  retryableTournamentError,
  type TournamentRepository,
} from "./repository";
const transact = unitOfWork(tournamentRepository);
/** Run a retryable transaction scoped to the tournament repository. */
export async function tournamentTransaction<T>(
  work: (repo: TournamentRepository) => Promise<T>,
) {
  for (const delay of HOLD_RETRY_DELAYS_MS) {
    try {
      return await transact(work);
    } catch (error) {
      if (!retryableTournamentError(error)) throw error;
      await wait(delay);
    }
  }
  return transact(work);
}
