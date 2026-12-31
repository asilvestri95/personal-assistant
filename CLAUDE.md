# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A self-hosted personal productivity hub (Next.js 15 App Router + Prisma/Postgres + NextAuth v5). Apps: **Trips** (`/trips`, formerly Packing Lists; `/packing/*` redirects in `next.config.ts`), **Credit Card Tracker** (`/cards`), **Bookmarks** (`/bookmarks`) and **Domains** (`/domains`); the sidebar's `NAV` array in `src/components/layout/Sidebar.tsx` is where future apps get added. `/dashboard` is the landing page (login and `/` redirect there) and sits alone above the apps in the sidebar.

## Commands

```bash
npm run dev            # dev server on :3000 (needs Postgres: docker compose up -d db)
npm run build          # production build — also runs TypeScript + ESLint
npm run lint
npm run db:migrate     # prisma migrate deploy
npm run db:seed        # tsx --env-file=.env prisma/seed.ts
npm run db:studio

docker compose up -d --build   # full stack: db → migrate (migrations + seed) → app
docker compose logs app        # runtime errors (e.g. auth MissingSecret)
```

There is no test suite. Node may not be installed on the host; if `npx` is missing, validate changes with `docker compose build app` (its `next build` step typechecks and lints).

## Architecture

**Auth is split in two for the Edge runtime.** `src/lib/auth.config.ts` is adapter-free (JWT session, callbacks that copy `user.id` into the session) and is the only thing `src/middleware.ts` imports. `src/lib/auth.ts` spreads it and adds the Prisma adapter + bcrypt Credentials provider. Never import `auth.ts`, Prisma, or bcrypt into middleware.

**Middleware gates everything.** Unauthenticated requests redirect to `/login` except `/login`, `/register` and `/api/auth/*` (there are no public pages). Static files served from `src/app` (e.g. `icon.svg`) must be added to the `matcher` exclusion or they redirect when signed out.

**Request pattern.** Server pages in `src/app/(dashboard)/…` call `auth()`, query Prisma directly scoped to `session.user.id`, and pass rows to a `"use client"` component in `src/components/…` that owns all state and calls `/api/…` with `fetch`. API route handlers follow one shape: `auth()` → 401, ownership check via `findFirst({ where: { id, userId } })` → 404, zod `safeParse` → 400, then the Prisma write. Route `params` is a `Promise` (Next 15) and must be awaited.

**Admin.** `User.isAdmin` gates `/admin` (checked in `src/app/(dashboard)/admin/layout.tsx`) and `/api/admin/*` (via `requireAdmin()` in `src/lib/admin.ts`). The dashboard layout re-reads `isAdmin` from the DB rather than trusting the JWT.

**Registration** requires an invite code. Codes are single-use and claimed atomically inside a transaction in `src/app/api/auth/register/route.ts`. Admins manage codes on the Admin page's Invite Codes tab (`/api/admin/invite-codes`): codes are stored uppercase, blank means auto-generate (`generateCode()` in `src/lib/invite-codes.ts`), expiry dates are stored as end of day UTC, and used codes are read-only history. `InviteCode.usedBy` is a plain user id, not a relation.

**Trips.** Plan and wireframe in `docs/trips/`. A `Trip` (the old `PackingList`, table `trips`) has four fixed tabs, each its own route under `src/app/(dashboard)/trips/[tripId]/`: Overview (`page.tsx`, read-only summary), `notes` (trip pre/post-trip notes + `TripLink`s), `packing` (`PackingListItem`s, FK `tripId`) and `todos` (`TripTodo`s). `[tripId]/layout.tsx` renders `TripHeader` (details, status, Share, Copy, tab bar) and every page calls `tripPageAccess()` (`src/lib/trip-page.ts`); `getTripRole` is React-`cache`d so the layout and page share one lookup. Header saves call `router.refresh()` because status drives the tabs. Links and to-dos use one generic route `/api/trips/[tripId]/[section]/[rowId]` (`links|todos`, schemas in `src/lib/trips.ts`); links reuse `normalizeUrl`/`titleFor` from bookmarks; to-do due dates are midnight UTC, judged against the viewer's local date.

**Trip sharing.** Per user only, `VIEW` or `EDIT` (`TripShare.permission`); public links were removed. Access goes through `tripAccessWhere()` and `requireTrip(id, "view" | "edit" | "owner")` in `src/lib/trips.ts`. Editors change everything on every tab including details and status; viewers get `readOnly` UI (no gathered/packed or notes edits); only owners delete or share. Anyone with access can copy a trip (the copy is theirs, unshared). Shared trips show on the recipient's Trips page and dashboard (purple `Users` icon, "Shared by X · can edit / view only").

**Bags.** Saved bags live in the `Bag` table (per user, unique name) and are managed on the Trips Defaults page's Bags tab. `PackingListItem.bag` is deliberately a plain string, not a foreign key, so one-time custom bags work and renaming or deleting a saved bag never alters existing trips. `BagSelect` merges the viewer's saved bags with one-time bags already used in the trip.

**Trip status.** `Trip.status` is set manually and is mostly a label. `TRAVELING` and `COMPLETED` show post-trip notes (per item, and on the Notes tab). `PLANNING` shows a delete-category button in each category header (confirmed via `ConfirmDialog`, bulk `DELETE /api/trips/[tripId]/items` with `itemIds`). `COMPLETED` also locks the trip in the UI only (not the API): item name, qty, bag, pre-trip notes (item and trip) and category become read-only, and items can't be added. Gathered/packed, post-trip notes, links and to-dos stay editable. Copies (`CopyTripDialog`, options for notes/links/to-dos; packing always) reset to `PLANNING` and clear gathered/packed and post-trip notes; the source's pre-trip and post-trip notes are concatenated into the copy's pre-trip notes (trip notes joined by a blank line, item notes by ` | ` since they are single-line inputs); to-dos come over unchecked without due dates.

**Credit Card Tracker.** Spec in `docs/credit-card-tracker/requirements.md`. A `CreditCard` has calendar `CardYear`s; each year owns fees, benefits (+ per-period `BenefitUsage`), earn rates and offers. `CreditCard.rewardCurrency` is `CASH | POINTS | MILES` (cash cards hide the point value; miles only relabel points). Money is integer cents; `CardEarnRate.earned` and `CardOffer.amount` are points for `POINTS` rows and cents for `CASH`. All math (benefit used/left/missed, summaries, spend↔earned) lives in `src/lib/cards-math.ts`, shared by client and server; editing an earn row's `earned` back-solves `spendCents`, any other change recomputes `earned`. Starting a year copies fees, benefits (no usage) and earn rates (spend reset) from the closest earlier year; offers are never copied. Benefit name/frequency/amount/`notExpected` are edited in `BenefitDialog` (the list shows the amount read-only as `$x /month|quarter|half|year`); `CardBenefit.notExpected` keeps a benefit in the card's totals but hides it from the dashboard's "about to expire" list, and is copied to new years. Cards are shared per user with `VIEW`/`EDIT` (`CreditCardShare`); card routes don't use the `findFirst({ id, userId })` pattern but `requireCard`/`requireCardYear` from `src/lib/cards.ts` (view / edit / owner). Only owners edit card details, delete cards or years, and manage sharing. Row CRUD is one generic route: `/api/card-years/[yearId]/[section]/[rowId]` with section `fees|benefits|earn|offers`. The wide card sections switch to their table layout at `xl` (fees at `lg`).

**Bookmarks.** Every `Bookmark` lives in a flat (non-nested) `BookmarkFolder`; sharing is per folder with `VIEW`/`EDIT` (`BookmarkFolderShare`), guarded by `requireFolder`/`requireBookmark` in `src/lib/bookmarks.ts` the same way as cards (only owners rename, delete or share folders; moving a bookmark needs edit on both folders). `Bookmark.tags` is a plain `String[]` (presets "Read later", "Reference", "Favorite", "To do" plus free-form tags, de-duplicated case-insensitively), so shared folders need no per-user tag table. URLs go through `normalizeUrl()`: a missing scheme becomes `https://` and only http(s) is accepted, since links are rendered as `href`s. A blank title falls back to the host. Pages are never fetched server-side (no SSRF); favicons load from the site's own `/favicon.ico` with a globe fallback.

**Domains.** One `Domain` row per owned domain (name unique per user, normalized by `normalizeDomain()` to a lowercase host without scheme/path/`www.`, IDNs stored as punycode). Money is integer cents; `renewalDate` and `closedDate` are midnight UTC like trip dates, sent to the client as `YYYY-MM-DD`, and "renewing soon" (≤ `RENEWING_SOON_DAYS`) is judged against the viewer's local date. `status` is `NOT_USED | IN_USE | SOLD | REMOVED`; `closedDate` (when it left the owner's control) only exists for `SOLD`/`REMOVED` — `toDomainData()` clears it for open statuses. Closed domains are excluded from totals and the default "Active" filter. Status is read-only on the list (a badge) and changed only in the edit dialog, where choosing Sold/Removed defaults the closed date to today. Extensibility: built-in fields are typed columns (add a column + `domainSchema`/`toDomainData` in `src/lib/domains.ts` + the dialog); per-domain user-defined data lives in `customFields` JSON (`[{label, value}]`, labels suggested from other domains). Sharing isn't built yet, but all access already goes through `domainAccessWhere()` and `requireDomain(id, "view" | "edit" | "owner")` with an `OWNER | EDIT | VIEW` role, and the client honours `role`; adding a `DomainShare` table (like `BookmarkFolderShare`) and `ShareDialog` only touches the access section of `src/lib/domains.ts` plus the UI.

**Dashboard.** `src/app/(dashboard)/dashboard/page.tsx` loads a narrowed slice of every app (trips not completed, card benefits/active offers for the years around today, active domains with a renewal date, "Read later" bookmarks) and `DashboardClient` does all date math in the browser after mount, because the server runs in UTC. Credits shown are the unused amount of each benefit's current period when that period ends within `WINDOW_DAYS` (30). When adding an app, add its highlight here too.

**Shared UI.** `src/components/ui/` holds `Modal`, `ConfirmDialog` and `ShareDialog` (email + view/edit, parameterised by `endpoint`), used by trips, cards and bookmarks.

**Dates.** Trip dates come from `<input type="date">` and are stored as midnight UTC. `formatDate()` in `src/lib/utils.ts` formats in UTC on purpose; local-time formatting shows the previous day for US users.

## Database & Docker

- Migrations in `prisma/migrations/` are hand-written SQL in Prisma's format. When changing `schema.prisma`, add a new timestamped migration folder; Docker applies it on the next `up --build`.
- The `migrate` service (Dockerfile `migrator` stage) runs `prisma migrate deploy` then `prisma/seed.ts`. The seed only acts when the DB has no users: it creates an admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` (printing a generated password if unset) and invite codes `WELCOME-2024`, `PACK-IT-UP`, `ASSISTANT-01`.
- `AUTH_SECRET` is required; compose refuses to start without it. `AUTH_URL` and `NEXT_PUBLIC_APP_URL` must be set to the public address when not using `localhost`.
- The app image uses Next's `output: "standalone"`.

## UI conventions

- Dark VS Code-style theme: use the Tailwind tokens in `tailwind.config.ts` (`bg-*`, `text-*`, `accent-*`, `status-*`) and the component classes in `src/app/globals.css` (`vscode-input`, `vscode-btn-*`, `card`, `card-header`, `card-body`, `badge-*`). Icons are `lucide-react`.
- Every page must work on mobile. Below `md` the sidebar is a drawer. Tables (item rows, admin users) use a stacked grid on phones via `order-*`/`col-span-*` and switch to the full column layout at `lg` (items) or `md` (admin, share). Use static Tailwind arbitrary classes (e.g. `lg:grid-cols-[…]`), not inline `gridTemplateColumns`.
- Row action buttons use `reveal-on-hover` (hidden until hover on mouse devices, always visible on touch). Don't use `opacity-0 group-hover:opacity-100`.
- On phones the gathered and packed checkboxes are told apart by color only: green for gathered, blue for packed. Keep that pairing in any UI showing these counts.
