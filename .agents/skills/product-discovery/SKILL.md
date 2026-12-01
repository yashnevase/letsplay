---
name: product-discovery
description: Use at the start of a project or feature to define the user problem, personas, competitor gaps, MVP scope and cut-order. Produces docs/discovery/*.md with evidence links.
---

# Product discovery (lifecycle stage: Understand)

## Output (all in `docs/discovery/`)
1. `problem.md` — one paragraph: who hurts, when, how often, what they do today.
2. `competitors.md` — Playo, Hudle, CricHeroes, iBookSports etc.: what each does, what is missing for *our* wedge. Cite URLs and the date visited. Do not claim a competitor lacks a feature unless you checked.
3. `personas.md` — Player, Host (venue owner / tournament organiser), Admin. For each: goal, frustration, the one flow that matters.
4. `scope.md` — Must / Should / Could with a **cut order** (what is dropped first if time runs out).
5. `user-stories.md` — `As a <persona> I want <x> so that <y>`, each with an acceptance test sentence.

## Method
- Start from the wedge, not the feature list. LetsPlay wedge: *one place where a player can book a slot, join or host a tournament, and find people to play with — and a host gets fair schedules that repair themselves when a venue drops out.*
- Interview or at least survey 3–5 real people (a college sports secretary, a turf owner, a regular player). Save raw notes in `docs/discovery/interviews/` with date and first name only.
- Every claim in the PRD links to a discovery note or is marked "assumption".
- Finish by listing the 3 riskiest assumptions and the cheapest test for each.

## Done when
A judge can read `problem.md` + `scope.md` in 3 minutes and see why this exists, who it is for, and what was deliberately left out.
