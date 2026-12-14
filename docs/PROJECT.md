# Tusker Fit Mysuru: Project Handoff

Gym membership app for ~300 members, 2 admins and 10-15 trainers. Source of truth for what exists, how it fits together and what is left. Update it whenever something meaningful changes.

Setup and build commands are in the root [README.md](../README.md). The original plan is `Flowchart.jpg` in the repo root. `158491.jpg` is the logo, `158530.jpg` is the gym mural and `IMG-20261213-WA0014.jpg` is the wordmark logo (branding references).

## 1. Decisions

| Topic | Decision |
|---|---|
| Platforms | Android + iOS from one codebase |
| Mobile | React Native + Expo (SDK 58), TypeScript, Expo Router |
| Backend | Supabase (Postgres, Auth, Storage, Edge Functions). No custom server. **Live**, see section 8. |
| Admin | Separate React web panel in `admin/` (Vite + React + TypeScript + Tailwind + TanStack Query), same Supabase project. **Built**, deployment pending (see section 8). |
| Payments | None in-app. Cash/UPI taken at the gym and recorded by an admin. |
| Language | English only for now |
| Sign-in | Email + password (phone OTP costs SMS money). Email confirmation is currently **off** for testing, turn it on before launch. |
| Signup | Self-signup creates a `pending` account that an admin must approve |
| Push | Expo Notifications (FCM on Android, APNs on iOS) |
| Store accounts | Not purchased yet. Testing is via a side-loaded APK built with EAS. |
| Branding | Black `#0B0B0C` background, orange `#FF8A00` accent (see `mobile/src/lib/theme.ts`) |

## 2. Repository layout

```
Tusk/
  README.md                  setup, run, APK build
  docs/PROJECT.md            this file
  Flowchart.jpg              original product flowchart
  supabase/migrations/       SQL: 0001 schema+RLS, 0002 API grants, 0003 assign_membership() (run in order in the SQL editor)
  admin/                     Admin web panel (Vite + React)
    .env                     local only, gitignored (VITE_SUPABASE_URL / _ANON_KEY). Template: .env.example
    wrangler.jsonc           Cloudflare deploy config (worker name tusker-fit-admin, serves dist/ as a single-page app)
    src/
      main.tsx, App.tsx      providers + routes (RequireAdmin guard)
      auth.tsx               session + profile context, isAdmin
      data.ts                react-query hooks (members, plans, banners, announcements, month revenue)
      lib/supabase.ts        client + row types + fail() helper
      lib/format.ts          local-date helpers, money (INR), membershipInfo() state logic
      components/            Layout (sidebar), ui.tsx (Button, Card, Input, Badge...)
      pages/                 Login, Dashboard, Approvals, Members, MemberDetail, Plans, Banners, Announcements
  mobile/                    Expo member app
    app.json                 name, bundle id com.tuskerfit.mysuru, Expo owner/projectId, icons, plugins
    eas.json                 build profiles: preview (APK, uses EAS "preview" env vars), development, production (AAB)
    .env                     local only, gitignored (public Supabase URL + key). Template: .env.example
    src/
      app/                   routes only (Expo Router)
        _layout.tsx          root: AuthProvider + route guards
        (auth)/login.tsx, signup.tsx
        pending.tsx          pending / rejected / suspended screen
        (tabs)/              index (Home), food (calorie tracker), workout (history), profile
        add-food.tsx         modal: search foods / create custom food / log servings
        new-workout.tsx      modal: build a workout (exercises, sets, duration, intensity)
      components/ui.tsx      Screen, Title, Muted, Card, Input, Button
      lib/supabase.ts        client, Profile type, isSupabaseConfigured
      lib/theme.ts           colors
      lib/dates.ts           local-date helpers (see note below)
      providers/auth.tsx     session + profile context, useAuth()
```

Path alias: `@/*` maps to `mobile/src/*`. Keep non-route code outside `src/app/`.

## 3. Status

| Area | Status |
|---|---|
| Supabase project, schema (0001), grants (0002), RLS, seed foods | **Live and applied** |
| Signup, login, logout | Built, **works** (browser + Android phone) |
| Pending-approval gate (live-unlocks via 15s polling) | Built, **works** (approved via SQL). Rejected/suspended screens untested. |
| Home: membership status, banners, announcements | Built. Renders, but **untested with real data** (no plans/banners/announcements exist yet; needs the admin panel or SQL inserts). |
| Profile tab (view + logout) | Built |
| Calorie tracker (day view, macros, water, add/search/custom food, delete) | Built, **works** (tested on Android phone, data persists across logins) |
| Workout log (log sessions with exercises/sets/reps/weight, history, delete) | Built, **works** (tested on Android phone) |
| Android APK (EAS preview build) | **Built and installed on a real phone** (see section 8). The installed APK is **older than `main`**: it lacks the expiry off-by-one fix and the full-size banner display. Rebuild when ready (see section 8). |
| iOS build | Not possible yet (needs Apple Developer account) |
| Admin web panel | **Built, builds/typechecks/lints clean, login page verified in a browser.** Logged-in pages are untested against live data until `0003` is applied and an admin logs in. Not deployed yet. |
| Push notifications (token registration, sending, expiry reminders) | **Not started** |
| Automated tests | None |

Verified: `tsc --noEmit` clean, `expo lint` clean, `expo-doctor` 20/20, Android bundle builds, and the schema and RLS rules were tested on a local Postgres (pending members blocked, self-approval blocked, members see only their own rows, admin sees all). The signed APK runs on a real Android phone against the live Supabase project.

## 4. Architecture

### Auth and routing
- [providers/auth.tsx](../mobile/src/providers/auth.tsx) holds the Supabase session and the user's `profiles` row. `refreshProfile()` re-reads it.
- [app/_layout.tsx](../mobile/src/app/_layout.tsx) uses `Stack.Protected` guards:
  - not signed in: `(auth)`
  - signed in and `status != active`: `pending`
  - signed in and `status == active`: `(tabs)`
- The splash screen stays up until the first session and profile load finishes.
- The session is stored in AsyncStorage.
- **Roles are not routed in the app yet.** Admins and trainers use the web panel. If an admin opens the mobile app they simply see the member UI.

### Admin panel
Admin-only: after login the profile must be `role = 'admin'` and `status = 'active'`, otherwise a "Not an admin account" screen is shown. This is a UX gate only; the real protection is RLS in the database. Pages:
- **Dashboard:** pending count, active members, expiring in 7 days, expired/no plan, and payments collected this month, plus an expiring-soon list.
- **Approvals:** approve, or reject with an optional reason shown to the member.
- **Members / member detail:** search and filter; approve, reject, suspend, reactivate; change role (member/trainer/admin, not your own); assign or renew a membership with payment; membership history (delete to fix mistakes); payment ledger.
- **Plans:** create, edit, deactivate (no delete, old memberships reference them).
- **Banners:** click-or-drop upload area (with preview) to the public `banners` bucket (max 3 MB), or paste an external image link; optional link and schedule, show/hide, delete. Images can be any shape: the mobile Home screen (`mobile/src/components/banner-card.tsx`) shows each one in full at its own proportions, full-width and swipeable, with the shape capped between 3:4 portrait and 2.5:1 wide. Banners with an image show no title overlay (put any text in the image itself); the title is only displayed for banners without an image. Known limitation: some browsers block the file dialog (Microsoft Edge's popup blocking did on the developer's machine, while Chrome works), so drag-and-drop or an image link works instead; allow popups for the site or use Chrome for the click-to-choose button.
- **Announcements:** post a title and message that appears on every active member's Home screen. There is no push yet.

Assigning a plan calls the `assign_membership(...)` database function (migration 0003). It inserts the membership and the payment in one transaction, only for admins, with `end_date = start + duration_days - 1` (inclusive). Renewing early defaults the start to the day after the current end date. The paid date is set in `Asia/Kolkata`.

Membership state (shared rule in `admin/src/lib/format.ts` and the mobile Home screen): `expired` if `end_date` is before today, `expiring` if 6 days or fewer remain after today (7 days left counting today), otherwise `active`; `none` if the member has no membership. The latest `end_date` wins.

### Account lifecycle
`signUp()` creates an `auth.users` row. A DB trigger (`handle_new_user`) creates a `profiles` row with `status = 'pending'`, `role = 'member'`, copying `full_name` and `phone` from signup metadata. An admin sets `status` to `active` or `rejected` (with `rejection_reason`), or `suspended` later.

### Database (`supabase/migrations/`)
Run in order in the Supabase SQL editor. `0001_init.sql` creates everything; `0002_grants.sql` grants the API roles table access (newer Supabase projects don't do this automatically, without it every query fails with `permission denied`).

| Table | Purpose |
|---|---|
| `profiles` | One per user. `role` (member/trainer/admin), `status` (pending/active/rejected/suspended) |
| `membership_plans` | Plan catalogue (name, duration_days, price) |
| `memberships` | A member's plan period (`start_date`, `end_date`). The latest `end_date` is the current plan. |
| `payments` | Ledger of offline payments (amount, mode, receipt_no, recorded_by) |
| `banners` | Promo banners (image_url, link_url, schedule, sort_order). Images go in the public `banners` storage bucket. |
| `announcements` | Admin messages. `audience` is a uuid[] and null means all members. |
| `push_tokens` | Expo push token per user/device |
| `food_items` | Shared (created_by null, seeded) and per-user custom foods |
| `food_logs` | Member meals (denormalised name and macros so edits to a food don't rewrite history) |
| `water_logs` | Glasses per day, PK (member_id, logged_on) |
| `workouts` / `workout_sets` | Session header plus exercise/set/reps/weight rows |

Membership status (Active / Expiring soon / Expired) is **computed in the client** from `end_date` (see `membershipState` in `(tabs)/index.tsx`). A daily scheduled job is still needed for expiry reminder pushes.

### Security model (RLS is on for every table)
- Helper functions `is_admin()`, `is_staff()` (admin or trainer) and `is_active_member()` are `SECURITY DEFINER`. All require `status = 'active'`.
- Members read and write only their own rows. Staff can read members, memberships and logs. Only admins write plans, memberships, payments, banners, announcements and profile status.
- Trigger `protect_profile_columns` blocks logged-in non-admins from changing `role`, `status` or `rejection_reason`, even though members can update their own profile row. It deliberately does nothing when `auth.uid()` is null (SQL editor, service role), which is how the first admin is created.
- Table grants (0002) go to `authenticated` and `service_role` only. `anon` has no table access; signup works because the profile row is created by a `SECURITY DEFINER` trigger.
- Banners and announcements are readable only by active members.
- The mobile app uses the **anon key only**. The service_role key must never be put in the app, in `.env`, or in the repo. Use it only inside Edge Functions.

## 5. Conventions
- **Day keys (`logged_on`, `performed_on`) are the user's local date.** Always send them explicitly using `toDateStr()` from `lib/dates.ts`. Never rely on the DB default `current_date` (UTC) or `toISOString()`, or entries logged late evening IST land on the wrong day.
- Food and workout screens reload on focus (`useFocusEffect`), so modals just save and `router.back()`.
- Logged foods copy name and macros into `food_logs` (scaled by servings), so editing a food later doesn't change history.
- Deleting a workout cascades to its sets. Saving a workout is two inserts; if the sets insert fails the workout row is deleted again.
- Use `npx expo install <pkg>` (not `npm install`) so versions match the SDK.
- Expo changes between SDKs. Check https://docs.expo.dev/llms.txt before touching Expo APIs (see `mobile/AGENTS.md`).
- Before finishing any change: `cd mobile; npx tsc --noEmit; npx expo lint`.
- Schema changes go in a **new** numbered migration file (`0003_...sql`). Never edit an applied one. Newer Supabase projects don't auto-grant table access to the API, so new tables are covered by the default privileges in `0002_grants.sql`; still write RLS policies for every table.
- Colors come from `lib/theme.ts`. Reuse `components/ui.tsx` instead of restyling raw RN components.
- Keep `mobile/.env` to public values only.

## 6. Remaining work, in order

Done: backend setup, first admin, first APK, admin web panel code (see sections 3 and 8).

1. **Apply migration 0003, deploy the admin panel to Cloudflare** (see "Hosting decision" in section 8), then smoke-test every admin page with real data and fix what breaks. Create the real plans.
2. **Admin follow-ups:** trainers' own view (currently admin-only), member export (CSV), payment edit/void, reorder banners by drag, audit log of admin actions.
3. **Calorie tracker / workout log follow-ups:** daily calorie goal, recent/favourite foods, edit a logged entry or workout, templates, per-exercise history/PRs.
4. **Password reset** and **account deletion** (needed before release; Apple requires deletion).
5. **Push notifications:**
   - register the token in `push_tokens` after login
   - Edge Function that sends via the Expo push API on welcome (profile approved), announcement, and expiry reminders at 7, 3 and 0 days (scheduled with pg_cron)
   - Android needs a Firebase project and `google-services.json`; iOS needs an Apple Developer account
6. **Before real members use it:** turn Supabase email confirmation back on (and set up custom SMTP, the built-in mailer is heavily rate limited), review RLS once more, and set an `eas.json` production profile with its own EAS `production` env vars.
   - Option to consider: Expo over-the-air updates (`expo-updates` + `eas update`) so screen changes reach installed phones in about a minute without a 15-minute APK rebuild. Not set up yet; requires one more build to include it, and only JS/UI changes qualify (native changes still need a rebuild).
7. **Store release:** Google Play ($25 once) and Apple Developer ($99/year). Apple requires in-app account deletion and a pre-approved demo account for reviewers.

### Ideas for later
QR check-in and streaks, workout templates, body measurements and progress photos, class and trainer schedule, trainer-assigned plans, Kannada UI, online renewals (UPI/Razorpay), WhatsApp reminders.

## 7. Known gaps and risks
- Home screen features (membership card, banners, announcements) have not been exercised with real data yet.
- The 15-second polling on the pending screen is a simplification. It can be replaced with Supabase Realtime on `profiles`.
- The Home screen shows the latest membership by `end_date`. It does not yet handle future-dated renewals specially.
- There is no password reset flow yet (needed before release).
- Trainers have read-only access and no member assignment yet. All trainers can see all members.
- Email confirmation is off, so anyone can sign up with any email (they still need admin approval to use the app).
- No automated tests and no CI.
- The `preview` build profile in `eas.json` sets `"channel": "preview"` but `expo-updates` is not installed, so EAS prints a harmless warning. Remove the channel or install `expo-updates` if OTA updates are wanted.
- `IMG-20261213-WA0014.jpg` in the repo root is a red/white "Tusker Fit Mysuru" wordmark logo (a wide variant for headers). It is not used by the app yet.

## 8. Environments and operations

Only public identifiers are recorded here. Never write passwords or secret/service_role keys into this repo.

| Item | Value |
|---|---|
| GitHub | https://github.com/darshan-git-tech/tusker-fit (branch `main`) |
| Supabase project | `tusker-fit` (free tier), URL `https://yqagyekgaqwhowmbexfu.supabase.co`, dashboard https://supabase.com/dashboard/project/yqagyekgaqwhowmbexfu |
| Supabase key in the app | the **publishable** (anon) key only, via `EXPO_PUBLIC_SUPABASE_ANON_KEY` |
| Expo project | `@tusker-fit/tusker-fit` (owner account `tusker-fit`), https://expo.dev/accounts/tusker-fit/projects/tusker-fit |
| Android signing key | generated and stored by EAS (remote credentials). Don't delete the Expo project, or updates can no longer install over existing builds. |
| Android package / iOS bundle id | `com.tuskerfit.mysuru` |

### Hosting decision for the admin panel
**Cloudflare (free plan), not Vercel.** Vercel's free Hobby plan is restricted to personal, non-commercial use, and an admin tool for a business is commercial use, so Vercel would need the paid Pro plan (~$20/month). Cloudflare's free plan allows commercial sites, with unlimited static-asset bandwidth and requests. Netlify's free plan also allows commercial use but has a 300-credit monthly cap, which is the fallback (it would need a `public/_redirects` file containing `/* /index.html 200` for SPA routing). Verified from vendor fair-use pages and pricing summaries on 2026-12-14; re-check if budget matters.
- **How it is deployed:** Cloudflare now recommends *Workers Static Assets* (with Workers Builds for Git deploys) over the older "Pages" product for new sites. [admin/wrangler.jsonc](../admin/wrangler.jsonc) tells Cloudflare to serve `dist/` and send unknown paths to `index.html` (needed for client-side routes such as `/members`). `wrangler` is a dev dependency of `admin`. `npx wrangler deploy --dry-run` (after `npm run build`) validates the config locally.
- **Dashboard setup:** Workers & Pages > Create application > connect GitHub repo `darshan-git-tech/tusker-fit`. Project name must be exactly `tusker-fit-admin` (it must match `name` in wrangler.jsonc). Root directory `admin`, build command `npm run build`, deploy command `npx wrangler deploy`, build variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public values only). Every push to `main` redeploys.
- The site is served from a free `tusker-fit-admin.<account>.workers.dev` address; a custom domain is optional.
- The panel is public on the internet, protected by the admin login and by RLS in the database (a non-admin who logs in sees nothing and can change nothing). The page has a `noindex` tag so search engines skip it. Optional extra gate later: Cloudflare Access (free for up to 50 users) in front of the site.

### Config locations
- **Local dev:** `mobile/.env` (gitignored, copy from `.env.example`).
- **Cloud builds:** EAS does not read `.env`. Variables live in the EAS `preview` environment: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (list with `npx eas-cli env:list preview`). A `production` environment must be created separately before a store build.

### Common tasks
- **Run the app locally:** `cd mobile; npx expo start`, press `w` for the browser preview.
- **Run the admin panel locally:** `cd admin; npm install; npm run dev` (http://localhost:5173). Needs `admin/.env`. Check with `npm run build` and `npm run lint` before pushing.
- **Build an APK:** `cd mobile; npx eas-cli build --platform android --profile preview` (needs `npx eas-cli login`). Takes ~15-20 min; the result is a download link/QR on the build page. Free EAS plans have a monthly build quota, so test in the browser preview first.
- **Create the first admin** (SQL editor; the person must have signed up in the app first). After that, use the admin panel's member page to change roles:
  `update profiles set role = 'admin', status = 'active' where email = 'person@example.com';`
- **Approve / assign plans / manage banners:** use the admin panel. SQL fallbacks: approve with `update profiles set status = 'active' where email = '...'`; assign a plan with `select assign_membership(member_id, plan_id, start_date, amount, 'cash')`.
