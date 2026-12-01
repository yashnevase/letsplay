# apps/web — rules for this folder
Read `docs/07-UI-UX-GUIDE.md` and the `ui-design-system` skill before editing.
- Layout: `src/{app,routes,layouts,features/<feature>,components/ui,hooks,lib,styles}`. `features/*` own their API hooks, components, and types; `components/ui` is feature-agnostic.
- All HTTP goes through `src/lib/api.ts` (one fetch wrapper: base URL, CSRF header, 401→refresh→retry once, envelope unwrap, typed errors). No `fetch` in components.
- Server state = TanStack Query only. Local UI state = React state. No global store unless an ADR says so.
- Routes are lazy; `/admin/*` is a separate chunk. Guards live in `routes/guards.tsx` and use permissions from `packages/shared`, not role strings.
- Mobile first: design at 375 px, then expand. Phones: bottom tab bar + bottom sheets. ≥1024 px: top nav + side panels. Admin: top bar navigation, tables become cards on phones.
- Every screen ships loading (skeleton), empty, and error states. Respect `prefers-reduced-motion`.
- Each public page sets title/description/canonical via `useSeo()`; images have width/height and `loading="lazy"`.
