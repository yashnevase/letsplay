---
name: community-features
description: Use for find-players (looking-for-group), player profiles and achievements/wins, announcements, and hosted-tournament discovery.
---

# Community features

## Find players (LFG)
- Post: sport, optional venue/resource, `play_at`, `spots_needed`, skill level, note. Status `open -> filled | closed`.
- Join request flow: player requests -> poster accepts/declines -> when accepted count == spots, post becomes `filled` (transaction + row lock to avoid overfill).
- Discovery: filter by sport, date, city; sort by soonest; show spots left. Account required to post/request; browsing is public.
- Safety: rate limit posts, report button, no phone numbers shown until accepted, host/admin can remove posts.

## Profiles, wins and achievements
- Profile: display name, city, sports, bio, stats (games booked, tournaments played).
- **Achievements are system-generated** when a tournament completes (winner/runner-up/participant) so they can't be self-awarded; show on profile and tournament page. Manual "add past win" entries are labelled *self-reported*.

## Announcements
Scopes: global (admin), venue (host), tournament (organiser). Fields: title, body, pinned, publish window. Pinned global ribbon on home; venue/tournament announcements on their pages. Admin can unpublish.

## Hosted tournaments (self-host + browse)
- Any host can create a tournament (draft -> registration_open -> scheduled -> live -> completed). Public tournaments appear in the Tournaments tab with entry fee, spots left (confirmed teams / max), start date.
- Registration capacity enforced in a transaction that locks the tournament row; paid entry uses the same checkout and mock payments flow as slot booking.
- Private/society tournaments: invite link/code, hidden from public lists.

## Tests required
LFG overfill race, achievement creation idempotent on completion, announcement visibility by scope, private tournament not listed.
