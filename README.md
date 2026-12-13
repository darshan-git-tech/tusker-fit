# Tusker Fit Mysuru

> Start with [docs/PROJECT.md](docs/PROJECT.md) for decisions, architecture, current status and the remaining roadmap.

| Folder | What |
|---|---|
| `mobile/` | Member app (Expo / React Native, TypeScript) for Android + iOS |
| `supabase/migrations/` | Postgres schema + Row Level Security (run in the Supabase SQL editor) |
| `admin/` | Admin web panel (planned) |

## One-time setup

1. Create a free project at https://supabase.com.
2. Supabase dashboard > SQL Editor > paste and run `supabase/migrations/0001_init.sql`, then run `supabase/migrations/0002_grants.sql` (new Supabase projects don't grant table access to the API by default).
3. Supabase > Authentication > Providers > Email: turn **off** "Confirm email" while testing.
4. Copy `mobile/.env.example` to `mobile/.env` and fill in the Project URL and anon key
   (Project Settings > API). Only the public anon key goes here, never the service_role key.
5. Make yourself the first admin: sign up in the app, then in the SQL editor run
   `update profiles set role = 'admin', status = 'active' where email = 'you@example.com';`

## Run locally

```
cd mobile
npm install
npx expo start
```

Open with a development build (below), or press `w` for a quick web preview.

## APK for your Android phone (no Android Studio needed)

```
cd mobile
npm i -g eas-cli
eas login
eas build --platform android --profile preview
```

EAS builds in the cloud and gives a download link/QR for an `.apk`. Open it on the phone and
allow "install unknown apps". EAS does not read the local `.env`, so also run
`eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value <url> --visibility plaintext`
and the same for `EXPO_PUBLIC_SUPABASE_ANON_KEY` before building.

## Working on the Mac

`git clone`, then `cd mobile && npm install && npx expo start`. iOS Simulator needs Xcode.
A real iPhone needs an Apple Developer account for installable builds.
