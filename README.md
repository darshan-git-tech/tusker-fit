# Tusker Fit Mysuru

> Start with [docs/PROJECT.md](docs/PROJECT.md) for decisions, architecture, current status and the remaining roadmap.

| Folder | What |
|---|---|
| `mobile/` | Member app (Expo / React Native, TypeScript) for Android + iOS |
| `supabase/migrations/` | Postgres schema + Row Level Security (run in the Supabase SQL editor) |
| `admin/` | Admin web panel (Vite + React + Tailwind): approvals, members, plans/payments, banners, announcements |

## One-time setup

1. Create a free project at https://supabase.com.
2. Supabase dashboard > SQL Editor > paste and run, in order, each file in `supabase/migrations/` (`0001_init.sql`, `0002_grants.sql`, `0003_assign_membership.sql`). New Supabase projects don't grant table access to the API by default, which is what 0002 fixes.
3. Supabase > Authentication > Providers > Email: turn **off** "Confirm email" while testing.
4. Copy `mobile/.env.example` to `mobile/.env` and fill in the Project URL (without `/rest/v1/`) and the
   **publishable** (anon) key (Project Settings > API Keys). Never use the secret/service_role key. `.env` is gitignored.
5. Make yourself the first admin: sign up in the app, then in the SQL editor run
   `update profiles set role = 'admin', status = 'active' where email = 'you@example.com';`

## Run locally

```
cd mobile
npm install
npx expo start
```

Open with a development build (below), or press `w` for a quick web preview.

## Run the admin panel

```
cd admin
copy .env.example .env      # then fill in the Supabase URL and publishable key
npm install
npm run dev
```

Open http://localhost:5173 and log in with an admin account. Deploy to Cloudflare (free, allows commercial use; Vercel's
free plan does not): the repo contains `admin/wrangler.jsonc`, so connect the GitHub repo in Workers & Pages with root
directory `admin`, build command `npm run build`, deploy command `npx wrangler deploy`, and the two `VITE_` build variables.
Details are in docs/PROJECT.md, section 8.

## APK for your Android phone (no Android Studio needed)

```
cd mobile
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

The Expo project is already linked (`@tusker-fit/tusker-fit`) and the Supabase variables are stored in the EAS `preview` environment (`npx eas-cli env:list preview`). For a brand new project, run `npx eas-cli init` first and create the two variables with
`npx eas-cli env:create --environment preview --visibility plaintext --name EXPO_PUBLIC_SUPABASE_URL --value <url>`
and the same for `EXPO_PUBLIC_SUPABASE_ANON_KEY`, because EAS does not read the local `.env`.

The build takes about 15-20 minutes and gives a download link/QR for an `.apk`. Open it on the phone and
allow "install unknown apps".

## Working on the Mac

`git clone`, then `cd mobile && npm install && npx expo start`. iOS Simulator needs Xcode.
A real iPhone needs an Apple Developer account for installable builds.
