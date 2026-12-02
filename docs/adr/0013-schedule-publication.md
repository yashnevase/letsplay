# ADR 0013 — Tournament schedule publication

- Status accepted
- Date 2026-12-02
- Implements [ADR 0005](0005-pure-scheduler-package.md)

Draft generation and repair use the pure scheduler. The independent validator checks fixture coverage, bracket topology, resource windows, occupancy, team availability, rest, and immutable fixtures. It returns bounded hard-error diagnostics and advisory warnings. Search is deterministic for the supplied problem, clock, and seed. If the search reaches its budget, it can return the best repair already found or report that the budget was exhausted.

Each published fixture has one active court booking with one slot row per unit. Publication locks the tournament row, checks the draft revision, revalidates the whole draft, and cancels and replaces reservations only for changed placements. The unique booking slot constraint resolves races with other occupancy. A slot conflict rolls back the cancellations and new reservations together. Completed, live, and pinned fixtures retain their placements and booking IDs.

Registration settlement and publication both lock the tournament before reading the clock. Settlement takes the tournament lock before the registration lock and checks that registration is open before confirming a capture. Publication waits while any pending payment can still settle. Registration creation must use the same tournament lock and check that registration is open.

Knockout rounds can reserve courts before their participants are known. Each unresolved side points to its feeder match. The forward migration preserves existing fixtures and is archived for PostgreSQL, SQLite, and MySQL.
