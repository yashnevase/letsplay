/** Expose the stateless fixture engine without persistence or runtime dependencies. */
export { generate } from "./generate";
export { validateSchedule } from "./validate";
export { repair } from "./repair";
export type {
  Disruption,
  Match,
  MatchMove,
  Options,
  Placement,
  Problem,
  Reason,
  RepairResult,
  Resource,
  Schedule,
  ScheduleResult,
  Team,
  Violation,
  Window,
} from "./types";
