---
name: ui-design-system
description: Use when building or polishing any screen: tokens, layout, motion, copy, empty/loading/error states, mobile behaviour. Aim: attractive, fast, BookMyShow-grade clarity.
---

# UI design system

(Also install a general design skill from skills.sh, e.g. `anthropics/skills` -> `frontend-design`, and read it before large UI work. See docs/RESOURCES.md.)

## Principles
1. **Browse first, ask later.** Home, venue pages, slot grids, tournaments and find-players are fully usable without an account. Sign-up appears as a bottom sheet / step *at confirm*, and returns the user to the exact slot they chose.
2. **Slot grid is the hero.** Date strip -> sport/venue chips -> time grid with live states: available / held by someone (counts down) / booked / past. Price visible on every cell. Selected cell pinned in a sticky summary bar.
3. **Three-tap booking:** pick slot -> sign in (if needed) -> pay (test) -> ticket-style confirmation with QR-like code and "Add to calendar".
4. **Every state designed:** loading skeletons, empty states with a next action, errors with recovery ("Someone just booked that — here are 3 nearby slots").
5. **Mobile first** (most users are on phones); 44px targets; bottom nav for players, sidebar for host/admin.

## Tokens
Pick one accent (e.g. electric green or orange) on a dark-or-light neutral base; 8px spacing scale; radius 12/16; two font weights; one display font for headings. Define as CSS variables in `apps/web/src/styles/tokens.css` and use only tokens.

## Sections that make it feel alive
Announcement ribbon (pinned, dismissible), "Playing today near you", tournament cards with progress bar (teams 11/16), "Looking for players" cards with spots left, player profile with achievements/wins, venue rating placeholder only if real data exists.

## Admin/host UI
Dense tables with filters, status chips, approve/suspend actions, tournament schedule board (drag is stretch; "Repair" button + diff view is the hero), audit log view.

## Quality bar
Lighthouse performance and accessibility >= 90 on home and slot page; keyboard operable; contrast AA; no layout shift on slot updates; `prefers-reduced-motion` respected. Record scores in evidence.

## Responsive + app-feel rules (added)
Design at 375 px first. Phones: bottom tab bar, bottom sheets, scroll-snap rails, cards instead of tables. Desktop: top nav, multi-column, sticky booking card. Admin uses a **top bar** nav (permission-filtered), not a sidebar. One `BottomSheet/Modal` component serves both. Home is composed from `home_sections`; every rail has skeleton, empty and error states. Honour `prefers-reduced-motion`. Public pages call `useSeo()`.
