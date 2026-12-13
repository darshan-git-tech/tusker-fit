# Tusker Fit Mysuru: Project Handoff

Gym membership app for ~300 members, 2 admins and 10-15 trainers. Source of truth for what exists, how it fits together and what is left. Update it whenever something meaningful changes.

Setup and build commands are in the root [README.md](../README.md). The original plan is `Flowchart.jpg` in the repo root. `158491.jpg` is the logo, `158530.jpg` is the gym mural and `IMG-20261213-WA0014.jpg` is the wordmark logo (branding references).

## 1. Decisions

| Topic | Decision |
|---|---|
| Platforms | Android + iOS from one codebase |
| Mobile | React Native + Expo (SDK 58), TypeScript, Expo Router |
| Backend | Supabase (Postgres, Auth, Storage, Edge Functions). No custom server. |
| Admin | Separate React web panel (`admin/`, **not built yet**), same Supabase project |
| Payments | None in-app. Cash/UPI taken at the gym and recorded by an admin. |
| Language | English only for now |
| Sign-in | Email + password (phone OTP costs SMS money) |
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
  supabase/migrations/       SQL schema (0001), API grants (0002), RLS, seed data (run in order in the SQL editor)
  mobile/                    Expo member app
    app.json                 name, bundle id com.tuskerfit.mysuru, icons, plugins
    eas.json                 build profiles: preview (APK), development, production (AAB)
    .env.example             EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY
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
| Supabase schema + RLS + seed foods | Written, **not yet applied to a real project** |
| Signup, login, logout | Built, **untested against live Supabase** |
| Pending-approval gate (live-unlocks via 15s polling) | Built, untested |
| Home: membership status, banners, announcements | Built, untested |
| Profile tab (view + logout) | Built |
| Calorie tracker (day view, macros, water, add/search/custom food, delete) | Built, untested against live Supabase |
| Workout log (log sessions with exercises/sets/reps/weight, history, delete) | Built, untested against live Supabase |
| Admin web panel | **Not started** |
| Push notifications (token registration, sending, expiry reminders) | **Not started** |
| EAS APK build | Configured, **not yet run** |
| Automated tests | None |

Verified so far: `tsc --noEmit` clean, `expo lint` clean, `expo-doctor` 20/20, `expo export --platform android` bundles. Nothing has been run on a device.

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

### Account lifecycle
`signUp()` creates an `auth.users` row. A DB trigger (`handle_new_user`) creates a `profiles` row with `status = 'pending'`, `role = 'member'`, copying `full_name` and `phone` from signup metadata. An admin sets `status` to `active` or `rejected` (with `rejection_reason`), or `suspended` later.

### Database (`supabase/migrations/0001_init.sql`)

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
- Trigger `protect_profile_columns` blocks non-admins from changing `role`, `status` or `rejection_reason`, even though members can update their own profile row.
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

1. **Apply and verify the backend:** create the Supabase project, run the migration, turn off email confirmation for testing, create the first admin (steps in README), and test signup, approve and login end to end.
2. **First APK:** `eas build --platform android --profile preview`, install on a phone, and smoke-test.
3. **Admin web panel** (`admin/`: Vite + React + TypeScript + Tailwind, hosted on Vercel or Netlify):
   - admin login that rejects non-admins
   - pending approvals (approve/reject with reason)
   - member list and search
   - assign or renew a membership and record a payment
   - banner manager with image upload to the `banners` bucket
   - announcement composer
   - trainer accounts (set `role = 'trainer'`)
4. **Calorie tracker:** done in the app (see Status). Possible follow-ups: daily calorie goal, recent/favourite foods, per-gram quantities.
5. **Workout log:** done in the app. Possible follow-ups: edit a workout, templates, per-exercise history/PRs.
6. **Push notifications:**
   - register the token in `push_tokens` after login
   - Edge Function that sends via the Expo push API on welcome (profile approved), announcement, and expiry reminders at 7, 3 and 0 days (scheduled with pg_cron)
   - Android needs a Firebase project and `google-services.json`; iOS needs an Apple Developer account
7. **Store release:** Google Play ($25 once) and Apple Developer ($99/year). Apple requires in-app account deletion and a pre-approved demo account for reviewers.

### Ideas for later
QR check-in and streaks, workout templates, body measurements and progress photos, class and trainer schedule, trainer-assigned plans, Kannada UI, online renewals (UPI/Razorpay), WhatsApp reminders.

## 7. Known gaps and risks
- Nothing has been tested against live Supabase or on a device yet.
- The 15-second polling on the pending screen is a simplification. It can be replaced with Supabase Realtime on `profiles`.
- The Home screen shows the latest membership by `end_date`. It does not yet handle future-dated renewals specially.
- There is no password reset flow yet (needed before release).
- Trainers have read-only access and no member assignment yet. All trainers can see all members.
- No automated tests and no CI.
- `IMG-20261213-WA0014.jpg` in the repo root is a red/white "Tusker Fit Mysuru" wordmark logo (a wide variant for headers). It is not used by the app yet.
