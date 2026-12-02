/** Describe the pure scheduling boundary using UTC epoch milliseconds. */
export interface Window {
  start: number;
  end: number;
}

export interface Team {
  id: string;
  unavailable?: readonly Window[];
}

export interface Resource {
  id: string;
  windows: readonly Window[];
  blackouts?: readonly Window[];
  /** Exact legal starts, when the venue has a booking grid. Otherwise use minutes from opening. */
  allowedStarts?: readonly number[];
}

export interface Problem {
  teams: readonly Team[];
  resources: readonly Resource[];
  format: "round_robin" | "knockout";
  matchMinutes: number;
  restMinutes: number;
  cannotOverlap?: readonly (readonly [string, string])[];
  locked?: readonly Match[];
}

export interface Placement extends Window {
  resourceId: string;
}

export interface Match extends Placement {
  id: string;
  round: number;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeSourceMatchId?: string;
  awaySourceMatchId?: string;
  winnerId?: string;
  status?: "scheduled" | "live" | "completed";
  isPinned?: boolean;
}

export type Schedule = readonly Match[];

export interface Options {
  seed: number;
  now?: number;
  maxNodes?: number;
}

export interface Disruption {
  resourceBlackouts?: readonly { resourceId: string; window: Window }[];
  teamUnavailability?: readonly { teamId: string; window: Window }[];
}

export interface Reason {
  code: string;
  message: string;
}

export interface Violation extends Reason {
  severity: "hard" | "soft";
  matchIds?: readonly string[];
}

export type ScheduleResult =
  { ok: true; schedule: Match[] } | { ok: false; infeasible: Reason[] };

export interface MatchMove {
  matchId: string;
  from: Placement;
  to: Placement;
}

export type RepairResult = ScheduleResult & { moved: MatchMove[] };
