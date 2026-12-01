# Roadmap — v1 → v1.1 → v2 (how we grow without breaking the foundation)

**Plug-in rule:** every roadmap item is a *new module* (`routes/controller/service/repository/schema` + one migration + permissions + tests). It never edits another module's internals; it calls other modules' services. If an item needs to change the booking lock or auth core, write an ADR first.

| Version | Theme | Items | Plugs in as |
|---|---|---|---|
| **v1** (sprint) | Book · Host · Play | everything in PRD "Must" and "Should" | the base modules |
| **v1.1** | Polish and trust | reviews, favorites, in-app notifications, coupons, reorderable home sections, site settings, slug history redirects, venue media gallery, **image upload** (object storage, store object key), peak/off-peak pricing, PWA, dark mode | new modules `reviews`, `favorites`, `notifications`, `coupons`, `settings`; `media` adapter in `lib/` |
| **v2** | Events and organizations | **generic events** (meetups, corporate days, camps) beside tournaments · **team / company accounts** with members and shared billing · multi-resource and recurring/bulk bookings · GST invoices and payouts to venue owners · real gateway adapter (Razorpay live) · waitlists · email/WhatsApp notification channels · maps/geo search · analytics for owners | modules `events`, `organizations`, `invoices`, `payouts`, `waitlists`; new `PaymentProvider` adapter; `NotificationChannel` interface |
| **v3** | Scale | Redis cache adapter, real queue, read replicas, native apps | adapters behind existing interfaces (ADR-0003 triggers) |

## Why v2 will not hurt v1
- `bookings` + `booking_slots` already model "who holds which slot of which resource"; events and corporate bookings reuse them with a new `kind`.
- Permissions are data (`packages/shared/permissions.ts`): new roles/permissions are additions, not rewrites.
- Payments, email, cache, storage are interfaces: new providers are adapters.
- Tournaments stay fixture-specific; generic events get their own module so neither bloats.

## Rule for scope changes
Anything not in PRD v1 is out of scope until it has: a line in this table, an ADR if it touches a core invariant, and a change prompt (end of `06-CODEX-PROMPTS.md`).
