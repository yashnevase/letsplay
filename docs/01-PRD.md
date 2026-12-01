# PRD — LetsPlay

**Tagline:** Book it. Host it. Play it.

## Problem (assumption to validate with 3–5 interviews, Day 1)
Casual players and small organisers (college societies, turf owners, local clubs) juggle WhatsApp groups, phone calls and spreadsheets to book grounds, fill teams, run tournaments and tell people about changes. Existing apps (Playo, Hudle, CricHeroes, iBookSports) cover booking or tournament scoring separately; none that we have verified combines guest-friendly booking, community player-finding, self-hosted tournaments and automatic schedule repair when a venue drops out. (Verify each competitor claim before publishing; cite dates.)

## Personas
- **Player (Aarav, 21):** wants a slot for Saturday 6 pm, a team to join, and to show past wins. Hates mandatory sign-up before seeing availability.
- **Host (Meera, turf owner / society sports secretary):** lists a venue, sets slot prices, hosts a tournament, handles last-minute venue closure.
- **Admin (platform team):** approves venues, moderates, posts announcements, watches the audit log.

## Scope (v1 = what we ship in the sprint; everything else is in `11-ROADMAP.md`)

### v1 Must
1. Foundation per `10-ARCHITECTURE-STANDARDS.md`: layers, envelope, config, JWT+refresh+CSRF, RBAC, migrations + seed (`npm run db:setup`).
2. Guest browsing: fixed home layout (banner carousel, sport chips, tonight's slots, trending venues, upcoming tournaments, open games), venues, slot grid with live availability, tournaments, find-players, announcements. SEO tags on venue and tournament pages.
3. Sign-up/login at checkout (email verify + reset via SMTP), returning to the chosen slot.
4. Slot booking: hold (5 min) → test payment → confirmed; cancel before cutoff; ticket with QR payload; "My bookings".
5. Test payment gateway behind `PaymentProvider`: success/failure, signature-verified, idempotent, TEST MODE label.
6. **Organizer path:** apply → admin approves → scoped console with limits → create venue (admin approves) / resources / tournaments.
7. **Owner walk-in blocking:** organizer blocks a slot for phone/WhatsApp/walk-in customers (same booking service, `kind='blocked_by_host'`). This is the real-world reason venue owners adopt the product.
8. Tournaments: create, register team (entry fee), capacity enforced, public page, results.
9. Admin console `/admin` (top-bar nav): overview, users, organizer applications, venue approvals, bookings, announcements, banners, audit log.
10. Concurrency proven by race test on SQLite and PostgreSQL.

### v1 Should (only after Must is green)
11. Scheduler: generate + independent validator; **repair with diff view**; standings.
12. Find-players (LFG) with join requests; profile with system achievements.
13. Terms + Privacy pages, delete-account; times stored UTC, shown Asia/Kolkata.
14. Load test numbers, Lighthouse ≥ 90, `db:switch` demo (SQLite→PostgreSQL).

### Deferred to v1.1 / v2 (do NOT build or migrate in v1 — see roadmap)
Coupons, reviews, favorites, in-app notifications, slug history, reorderable home sections, site-settings table, venue media gallery, image upload, generic events, team/corporate accounts, bulk/multi-resource bookings, GST invoices, real gateway, MySQL verification, PWA, dark mode, maps.

### Won't (say so in README)
Real money, bank refunds, native apps, chat, live scoring by officials.

**Cut order if time runs short:** Should items (standings → LFG → achievements → repair diff UI, keep engine) → SEO polish → never cut: foundation, booking core + race test, payments, auth/RBAC, organizer approval, walk-in blocking, evidence, a deployed URL.

## Key user stories (acceptance)
- As a guest I can see Saturday's free slots without an account. *Test: E2E without cookies.*
- As a player, two people choosing the same slot at the same time → exactly one succeeds; the other sees alternatives. *Test: race.*
- As a player, if my hold expires before I pay, I'm told and not charged. *Test: integration.*
- As a host, I can run a 16-team tournament across 3 courts without any team double-booked. *Test: validator property.*
- As a host, when Court 2 closes after round 2, one click repairs remaining fixtures, completed matches stay untouched, and I see who moved. *Test: repair properties.*
- As a user, I can apply to become an organizer; an admin approves; I then see only my own venues/tournaments and cannot exceed my limits. *Test: authz + limits.*
- As a super admin, I publish a banner and an announcement without a deploy. *Test: integration + e2e.*
- As an admin, I approve a venue before it is publicly bookable; actions appear in the audit log.

## Non-functional targets (state measured numbers in README)
- Slot grid p95 < 300 ms at 200 concurrent readers (measured, free tier, warm).
- 20 racing buyers → exactly 1 booking, 0 server errors.
- Lighthouse ≥ 90 perf/a11y on home + slot page.
- CI < 6 min, green on main.

## Success metric for the hackathon
A judge can reach "booked" in under 60 seconds on a phone, and every claim in the README has a linked receipt.
