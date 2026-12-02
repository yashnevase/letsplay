/** Verify a complete schedule using its declared fixtures, courts, participants, and times. */
import { possibleParticipants } from "./participants";
import { problemReasons } from "./problem";
import { constraintErrors } from "./validate-constraints";
import { structureErrors } from "./validate-structure";
import { scheduleWarnings } from "./warnings";
import type { Problem, Schedule, Violation } from "./types";

/** Return hard violations and advisory warnings. The validator never calls the solver. */
export function validateSchedule(
  problem: Problem,
  schedule: Schedule,
): Violation[] {
  const invalid = problemReasons(problem);
  if (invalid.length)
    return invalid.map((reason) => ({ ...reason, severity: "hard" }));
  const structure = structureErrors(problem, schedule);
  if (structure.length) return structure.slice(0, MAX_REPORTED_VIOLATIONS);
  const participants = possibleParticipants(schedule);
  const errors: Violation[] = [];
  for (const error of constraintErrors(problem, schedule, participants)) {
    errors.push(error);
    if (errors.length === MAX_REPORTED_VIOLATIONS) break;
  }
  return errors.length
    ? errors
    : scheduleWarnings(problem, schedule, participants);
}

const MAX_REPORTED_VIOLATIONS = 40;
