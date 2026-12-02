/** Track only assigned matches so tentative placements can be rolled back cheaply. */
import type { Fixture } from "./pairings";
import {
  exclusiveTeams,
  possibleParticipants,
  sourceIds,
} from "./participants";
import { MINUTE } from "./problem";
import type { Placement, Problem, Schedule } from "./types";

type Groups = Map<string, Map<string, Placement>>;

function store(groups: Groups, key: string, id: string, slot: Placement) {
  const group = groups.get(key) ?? new Map<string, Placement>();
  group.set(id, slot);
  groups.set(key, group);
}

function conflicts(
  group: Map<string, Placement> | undefined,
  slot: Placement,
  gap: number,
) {
  if (!group) return false;
  for (const other of group.values()) {
    if (slot.start < other.end + gap && other.start < slot.end + gap)
      return true;
  }
  return false;
}

export function occupancy(
  problem: Problem,
  fixtures: readonly Fixture[],
  anchors: Schedule,
) {
  const participants = possibleParticipants(fixtures);
  const peers = exclusiveTeams(problem.cannotOverlap ?? []);
  const dependents = new Map<string, string[]>();
  const courts: Groups = new Map();
  const teams: Groups = new Map();
  const assigned = new Map<string, Placement>();
  const rest = problem.restMinutes * MINUTE;
  const sources = new Map(
    fixtures.map((fixture) => [fixture.id, sourceIds(fixture)]),
  );
  for (const [id, feeders] of sources) {
    for (const source of feeders) {
      const matches = dependents.get(source) ?? [];
      matches.push(id);
      dependents.set(source, matches);
    }
  }
  for (const anchor of anchors) add(anchor.id, anchor);

  function add(id: string, slot: Placement) {
    assigned.set(id, slot);
    store(courts, slot.resourceId, id, slot);
    for (const team of participants.get(id) ?? []) store(teams, team, id, slot);
  }

  function remove(id: string, slot: Placement) {
    assigned.delete(id);
    courts.get(slot.resourceId)?.delete(id);
    for (const team of participants.get(id) ?? []) teams.get(team)?.delete(id);
  }

  function teamsPermit(id: string, slot: Placement) {
    for (const team of participants.get(id) ?? []) {
      if (conflicts(teams.get(team), slot, rest)) return false;
      for (const peer of peers.get(team) ?? []) {
        if (conflicts(teams.get(peer), slot, 0)) return false;
      }
    }
    return true;
  }

  function permits(id: string, slot: Placement) {
    if (
      conflicts(courts.get(slot.resourceId), slot, 0) ||
      !teamsPermit(id, slot)
    )
      return false;
    const sourcesFit = (sources.get(id) ?? []).every(
      (source) => (assigned.get(source)?.end ?? -Infinity) <= slot.start,
    );
    const dependentsFit = (dependents.get(id) ?? []).every(
      (dependent) => (assigned.get(dependent)?.start ?? Infinity) >= slot.end,
    );
    return sourcesFit && dependentsFit;
  }

  function ready(id: string) {
    return (sources.get(id) ?? []).every((source) => assigned.has(source));
  }

  return { assigned, participants, add, remove, permits, ready };
}
