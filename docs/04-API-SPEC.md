# API spec — `/api/v1`, JSON, cookie auth + CSRF, all inputs Zod-validated
Envelope: success `{ "success":true, "data":…, "meta":{ "nextCursor", "hasMore" } }` · failure `{ "success":false, "error":{ "code","message","details?","requestId" } }`. Codes live in `packages/shared/errors.ts` (see `10-ARCHITECTURE-STANDARDS.md` §4).
Access: **G** guest · **U** signed-in user · **O** organizer (own scope) · **A** admin · **S** super admin. Browser writes need `X-CSRF-Token` and an allowed `Origin`. Webhooks use signatures. Anonymous client error reports have a separate rate limit and do not use session credentials. Lists use `?cursor=&limit=` (max 50). `Idempotency-Key` header on hold/order creation.

## Auth & account
| Method | Path | Access | Notes |
|---|---|---|---|
| POST | /auth/signup | G | email, name, password → sends verify email (outbox); rate limited |
| POST | /auth/login | G | verified accounts only; sets `lp_at`, `lp_rt`, `lp_csrf`; lockout backoff |
| POST | /auth/refresh | G (cookie) | rotates refresh; reuse ⇒ 401 `TOKEN_REUSED`, family revoked |
| POST | /auth/logout | U | revokes family, clears cookies |
| POST | /auth/verify-email | G | `{token,password}`; mailbox owner chooses the active password |
| POST | /auth/forgot-password | G | always 200 for accepted requests; queues one reset link per account per minute |
| POST | /auth/reset-password | G | `{token, password}`; verifies mailbox ownership and revokes all refresh families |
| GET | /auth/csrf | G | (re)issues `lp_csrf` |
| GET/PATCH | /me | U | profile, city, bio, avatar_url |
| POST | /me/change-password | U | revokes other sessions |
| GET | /me/permissions | U | role + permission list for UI gating |
| POST | /organizers/apply | U (verified) | `{orgName,message}`; one pending at a time |
| GET | /organizers/application | U | own status |

## Discovery (public, cached, ETag)
| GET | /home | G | fixed v1 rails (banners, tonight, trending, tournaments, open games) |
| GET | /cities, /sports | G | |
| GET | /venues?city&sport&q&sort&cursor | G | approved venues in active cities; sort is `rating` or `newest`; search rejects SQL wildcard and escape characters |
| GET | /venues/:citySlug/:venueSlug | G | venue + resources |
| GET | /venues/:citySlug/:venueSlug/:resourceSlug | G | active resource by its immutable slug |
| GET | /resources/:id/slots?date= | G | grid: `available / held(secondsLeft) / booked / past`, integer `pricePaise`, `slotMinutes`, UTC timestamps; date is an Asia/Kolkata calendar day; ≤3 s server cache |
| GET | /tournaments?sport&status&city&cursor | G | public only |
| GET | /tournaments/:slug | G | teams, schedule, standings |
| GET | /lfg?sport&city&from | G | open posts |
| GET | /announcements | G | Active global announcements, pinned first. Filter with `scope=venue|tournament&targetId=<ULID>` for a public target. |
| GET | /players/:username | G | public profile + achievements |
| GET | /sitemap.xml, /robots.txt | G | served at root paths |

## Booking & payment
| POST | /bookings/hold | U | `{resourceId,startsAt,endsAt}` + `Idempotency-Key` → 201 held, 200 for a matching replay, or 409 `SLOT_TAKEN` with up to three `details.alternatives`. Reusing a key for a different hold returns 409 `CONFLICT`. |
| GET | /bookings/mine | U | |
| GET | /bookings/:code | U (owner) | ticket data incl. QR payload |
| GET | /bookings/holds/:id | U (owner) | checkout summary and hold expiry |
| POST | /bookings/:id/cancel | U (owner) | at least `CANCEL_CUTOFF_HOURS` before start; releases slot rows and queues a test refund for a paid booking. |
| POST | /payments/order | U | `{purpose:'booking'\|'registration', refId}` with `Idempotency-Key` → `{orderId, amountPaise, provider, status}`. Amount comes from the saved payable. |
| POST | /payments/verify | U | `{orderId,paymentId,signature}`; idempotent |
| POST | /payments/webhook | provider | raw JSON body with hex HMAC-SHA256 in `X-Payment-Signature`. Dedupe by event id. |
| POST | /payments/mock/simulate | U | `{orderId,outcome:"success"\|"failure"}`. TEST MODE only. Returns 404 when provider differs from mock. |

## Organizer console (O = own scope, A/S = any)
| POST/PATCH | /manage/venues, /manage/venues/:id | O | starts `pending`; limit check |
| POST/PATCH | /manage/venues/:id/resources | O | price, hours, slot length |
| POST | /manage/resources/:id/blackouts | O | returns impact preview for tournaments |
| POST | /manage/resources/:id/blocks | O | `{startsAt, endsAt}` as ISO instants. Creates a confirmed walk-in block on the owned court. Optional `Idempotency-Key`. A slot conflict returns 409 `SLOT_TAKEN`. |
| DELETE | /manage/bookings/:id | O | Release an upcoming block at a venue the organizer owns. Replays return the cancelled booking. Other venues and non-block bookings return 404. |
| GET | /manage/bookings?venue= | O/A | bookings for own venues |
| POST/PATCH | /manage/tournaments, /:id | O | limit check |
| POST | /manage/tournaments/:id/open-registration | O | |
| POST | /manage/tournaments/:id/schedule/generate | O/A | `{seed?}` → draft `{revision, schedule, warnings}` |
| POST | /manage/tournaments/:id/schedule/publish | O/A | `{revision, schedule, disruption?}` → published `{revision, schedule, warnings}` |
| POST | /manage/tournaments/:id/schedule/repair | O/A | `{seed?, disruption}` → draft `{revision, schedule, disruption, moved, unchanged, violations, warnings}` |
| POST | /manage/matches/:id/result | O/A | `{homeScore, awayScore}` records the result and returns the match and tournament status. Identical submissions replay successfully. |

Schedule placements and disruption windows use UTC milliseconds. Tournament start and end dates bound the eligible Asia/Kolkata calendar days, inclusive. `disruption` accepts `resourceBlackouts: [{resourceId, window: {start, end}}]` and `teamUnavailability: [{teamId, window: {start, end}}]`. Send the returned draft's `revision`, `schedule`, and any `disruption` to publish. Repair leaves the published matches and reservations in place. Its `violations` list contains the same soft warnings as `warnings` when repair succeeds.

Publish requires pending registration payments to settle or reach their expiry before it validates the complete draft against current tournament facts. It replaces changed reservations in one transaction. A hard violation returns 409 `SCHEDULE_INVALID`. A competing draft or result returns 409 `CONFLICT` when its revision is stale. An occupied slot returns 409 `SLOT_TAKEN`, preserving the previous publication. Unsuccessful generation and repair return 409 `SCHEDULE_INFEASIBLE` with structured reasons.

Knockout results require a winner and populate the winner's next fixture. The last result completes the tournament and awards `tournament_winner` once per winning captain. Round robins rank by three points per win, one per draw, then score difference. Teams tied at the top share the award.

## Player tournaments & community
| POST | /tournaments/:id/register | U | `{teamName, unavailable?: [{start, end}]}`. Free entries confirm immediately. Paid entries reserve capacity as `pending_payment` and return the registration ID for `/payments/order` with `purpose: "registration"`. |
| POST | /lfg | U | `{sportId, cityId, venueId?, startsAt, spotsTotalCount, note}` |
| POST | /lfg/:id/request | U | Submit a join request. Repeated submissions return the existing request. |
| GET | /lfg/:id/requests | U (author) | Paginated join requests |
| POST | /lfg/:id/requests/:userId/decision | U (author) | `{decision:"accepted"\|"declined"}`. The database enforces remaining capacity. |
| POST | /lfg/:id/close | U (author) | Close the game to new requests. |
| POST/PATCH/DELETE | /manage/announcements[/:id] | O | Publish to an owned venue or tournament. Edits and deletion require authorship. |

Registration windows use UTC milliseconds. Private tournaments admit registration from their owner. Expired pending entries release capacity through the sweeper and on the next registration attempt. Resubmitting an expired entry under the same team name creates a fresh registration ID.

## Admin / Super admin (all audited)
| GET | /admin/overview | A | active counts, pending organizer applications, and captured test revenue |
| GET | /admin/organizer-applications | A | paginated applications |
| GET/PATCH | /admin/organizer-applications/:id | A | approve/reject (+ set limits) |
| GET/PATCH | /admin/organizers/:userId/limits | A | Read or update an organizer's quota. |
| GET/PATCH | /admin/venues/:id/status | A | approve/suspend |
| GET/PATCH | /admin/users, /admin/users/:id | A (role changes S) | Paginated members. Patch `{isDisabled?, role?}` on the user ID. |
| CRUD | /admin/announcements | A | |
| CRUD | /admin/banners | S | Manage the banner rail. |
| GET | /admin/audit?cursor | A | |

Announcement scope and target are set at creation. Edit the title, body, pin, or publish window with PATCH. Banners accept an allowed image URL and a same-site link. `GET /home` returns `banners`, `tonight`, `trendingVenues`, `upcomingTournaments`, `openGames`, and a separate `pinnedAnnouncements` field for the global ribbon. Tonight uses the Asia/Kolkata calendar and lists sample bookable starts from 18:00 onward. Home inventory is advisory and cached for up to 30 seconds.

## v1.1 — deferred, do not build in v1
`/favorites/*`, `/venues/:id/reviews`, `/me/notifications*`, `/admin/home-sections`, `/admin/settings`, `/admin/sports|cities` CRUD (v1 seeds them), coupons, slug-history redirects. `GET /home` in v1 returns a fixed set of rails (banners, tonight, trending venues, upcoming tournaments, open games).

## Ops
`POST /client-errors` accepts rate-limited guest diagnostics and logs them with `source:client`. `GET /healthz` returns `{status, db, version, uptime}` and `GET /readyz` checks readiness. An authenticated `/internal/metrics` route remains planned.
