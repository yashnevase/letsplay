# UI / UX guide — app-like on phones, expansive on desktop, never plain

## Principles
1. **Mobile first (375 px), then expand.** Phones feel like a native app; desktops reuse the same components with more columns.
2. **Browse-first.** Nothing requires an account until checkout, hosting, or posting.
3. **Scroll should reward.** Home is a stack of horizontally scrollable rails with imagery, motion and live data — not tables.
4. **Fast by design:** skeletons, optimistic UI, prefetch, code-split admin, lazy images.

## Responsive layout system
| Breakpoint | Public site | Admin console |
|---|---|---|
| < 640 (phone) | sticky top bar (logo, city picker, search icon) + **bottom tab bar** (Home · Explore · Tournaments · Play · Me); filters and checkout in **bottom sheets**; single-column cards | top bar with hamburger → full-screen nav sheet; tables render as stacked cards; sticky primary action |
| 640–1023 (tablet) | 2-column grids, tab bar becomes top nav | top bar with icon+label menu, 2-column dashboards |
| ≥ 1024 (desktop) | wide top nav with search, 3–4 column grids, side filters, venue page two-column (gallery + sticky booking card) | **top bar navigation** (Overview · Bookings · Venues · Tournaments · Users · Content · Settings; items filtered by permission), full data tables, filters row, export |
Tokens: `container` max 1280, 4-pt spacing scale, radius 12/16/24, one accent + neutral base + semantic status colors, display + body font pair, elevation scale, motion ≤200 ms with `prefers-reduced-motion`.

## Information architecture & URLs
**Public (`/`)** Home · `/explore` (venues search, filters) · `/venues/:city/:slug` · `/tournaments`, `/tournaments/:slug` · `/play/:sport/:city` landing pages · `/find-players` · `/players/:username` · `/announcements`.
**Account (`/account`, noindex)** Bookings · Tickets · Tournaments · Requests · Favorites · Notifications · Profile · Become an organizer.
**Checkout (`/checkout/:holdId`, noindex)** 3-step bottom sheet / desktop modal.
**Admin (`/admin`, noindex, permission-filtered)** Overview · Bookings · Venues (+approvals) · Resources · Tournaments (schedule board, repair) · Registrations · Organizer applications · Users & roles · Content (banners, announcements) · Settings · Audit log.

## Home — fixed layout in v1 (`banners` managed by admin; reorderable sections are v1.1)
1. **Hero carousel** (banners): full-bleed image, headline, CTA, auto-advance with swipe, pause on touch.
2. **Search capsule**: sport · city · date (works as guest) + sport **chips** with icons.
3. **Tonight near you**: horizontal cards, next free slot + price, "Book".
4. **Trending venues**: photo-led cards, rating, favorite heart, amenities chips.
5. **Upcoming tournaments**: poster cards with teams progress bar, entry fee, countdown to registration close.
6. **Looking for players**: compact cards, spots left avatars, "Ask to join".
7. **Winners wall**: achievements carousel.
8. **Host with us** banner → organizer application.
Rails use infinite horizontal scroll with cursor pagination, scroll-snap, skeleton placeholders, and prefetch the next page in view.

## Venue + slot page (hero screen)
Gallery (swipe) → title/rating/amenities → **date strip (14 days)** → resource tabs → **slot grid**. Cell states: available (price) · held (amber + countdown) · booked (grey) · past (disabled). Sticky bottom bar "Sat 6–7 pm · Court 2 · ₹800 · Continue". Poll every 5–10 s with animated state changes and zero layout shift. Conflict → toast + 3 alternatives. Arrow-key navigation on desktop.

## Checkout (guest → signup → pay → ticket)
Stepper: **1 Review** (hold timer) → **2 Sign in / Sign up** (only if needed; tiny form; email verification can complete later) → **3 Pay** (TEST MODE banner, card/UPI tabs, "Simulate success/failure") → **Ticket** (confetti once, booking code, QR block, add-to-calendar, share with team, cancel policy).

## Tournament pages
Detail: banner, format chips, fees, rules, timeline, teams grid (confirmed/pending), schedule, standings, announcements. Organizer board: round × court × time grid; **Repair** opens a diff modal (moved matches highlighted, affected teams, 0-violations badge, Publish).

## Admin console feel
Dashboard with KPI cards + sparkline charts (bookings, test revenue, conflicts avoided), activity feed from audit log, quick actions, approval queues with badges in the top bar. Organizers see the same shell with a reduced menu and a "limits" meter (e.g. 1/2 venues).

## Copy, a11y, performance
Short, active, friendly ("Court 2 is yours for 10:00 — pay in 4:32"); errors say the next step. Focus-visible, AA contrast, `aria-live` for hold countdown and conflicts, touch targets ≥ 44 px, image `width/height` + lazy, route-level code splitting, Lighthouse ≥ 90 (perf, a11y, SEO) on home and venue pages.

## Components to build once (`components/ui`)
Button, IconButton, Chip, Card, Badge, Avatar, Rail (scroll-snap), Carousel, SearchCapsule, BottomSheet/Modal (one component, responsive), BottomTabBar, TopNav, AdminTopBar, DateStrip, SlotCell, Stepper, Toast, Skeleton, EmptyState, DataTable (cards on phones), FilterBar, ProgressBar, QrBlock, TestModeBanner, DiffList, StatCard, PermissionGate.

## Empty / edge states
No slots today → next available day; no tournaments → "Host the first one"; venue pending approval; payment failed → retry; hold expired → rebook; offline → retry banner; organizer limit reached → explain + contact admin.
