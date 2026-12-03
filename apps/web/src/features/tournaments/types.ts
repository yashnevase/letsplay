/** Public tournament projections contain team names and match results only. */
export type Tournament = {
  id: string;
  slug: string;
  name: string;
  coverUrl: string;
  format: string;
  status: string;
  entryFeePaise: number;
  registeredCount: number;
  maxTeamsCount: number;
  startsOn: string;
  endsOn: string;
  sport: { name: string };
  venue: { name: string; city: { name: string } } | null;
};
export type Match = {
  id: string;
  round: number;
  homeRegistrationId: string | null;
  awayRegistrationId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  startsAt: string;
  resource: { name: string };
  resourceId: string;
  status: string;
};
export type Detail = Tournament & {
  rules: string;
  registrations: { id: string; teamName: string }[];
  matches: Match[];
};
