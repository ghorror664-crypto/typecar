# TypeRace App

TypeRace is a React and TypeScript app built with Vite, React Router, Tailwind CSS, Lucide icons, and Three.js for the race track. Supabase provides authentication and, after the included profile migration is applied, account-scoped profile persistence.

## Run locally

```powershell
cd C:\Users\User\type\TypeRaceApp
npm install
npm run dev
```

Open the local URL printed by Vite. Online rooms require a signed-in, non-anonymous account and the race migration below.

## Supabase development connection

1. Copy `.env.example` to `.env` in this folder.
2. Keep the provided project URL and set `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's publishable key from Supabase Project Settings → API Keys.
3. Restart `npm run dev`, then open Settings and select **Test connection** in the development-only Supabase check.

Only a publishable key belongs in this browser app. Never use a `service_role`, `sb_secret_`, or other secret key. The check performs a read-only `profiles` query; access may be denied until the existing table's RLS policy allows it. No schema or policy changes are made by this app.

## Authentication setup

### 1. Redirect URLs

In Supabase Authentication → URL Configuration, set the Site URL to your app origin and allow:

- `http://localhost:5173/auth/callback`, `/register`, `/login`, `/reset-password`
- `http://127.0.0.1:5173/auth/callback` (and the same paths) if Vite opens on `127.0.0.1`
- the equivalent production origin and `/auth/callback`

### 2. Email OTP template (required for the numeric code)

The frontend already uses the correct API calls:

```ts
supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
supabase.auth.verifyOtp({ email, token: code, type: 'email' })
```

**Which email is sent is decided entirely by the Supabase email template, not by the frontend.** `signInWithOtp` sends a magic link by default. In Dashboard → Authentication → Email Templates, edit the **Magic link / OTP** template:

- Subject: `Your TypeRace verification code`
- Body:

```text
Your TypeRace verification code is:

{{ .Token }}

Enter this code in TypeRace to verify your email and continue creating your account.

If you did not request this code, you can ignore this email.

— TypeRace Team
```

Also put `{{ .Token }}` in the **Confirm signup**, **Change email address**, and **Reset password** templates so those flows work with codes too. In Authentication → Providers → Email, set the OTP length to **6 digits** (some newer projects default to 8) and review the OTP expiry and rate limits.

This is a manual dashboard (or Management API) change. It cannot be done from frontend code, and the public Supabase API does not expose the current templates, so it has not been applied by this work. Until it is applied, the email remains the default "Your sign-in link" with `type=magiclink`, and the numeric-code UI cannot succeed. Supabase's built-in email service has a low hourly limit; custom SMTP is optional for template editing on hosted projects but useful for deliverability. No paid SMTP provider was added here.

### 3. Database migration

Apply `supabase/migrations/20261203120000_auth_onboarding_support.sql` to the project (SQL Editor or linked Supabase CLI). It adds the missing `game_data` column, owner-only RLS grants/policies, and a case-insensitive unique username index. It does **not** recreate `username_available(p_username)`, which is already deployed and verified, and it does not delete or modify existing users. The earlier `20261130190000` migration was never applied; this new one is additive and safe to re-run.

If `profiles.game_data` is still missing, apply `supabase/migrations/20261203164400_fix_game_data_and_friend_request_rpc.sql` after `20261203162000_username_friend_search.sql`. It safely adds the JSONB column if absent and updates `send_player_friend_request(uuid)` to return its request UUID; reciprocal requests create a friendship and return `NULL`. It does not overwrite profile data or recreate friend tables.

Apply `supabase/migrations/20261204174100_sync_earned_profile_frames.sql` to reconcile earned frames from each signed-in player's saved `game_data.bench` into `user_frame_unlocks`. The app runs this sync after qualifying progress is saved and when the owner opens their frame collection, so public profiles can read the same earned-frame rows. The RPC is restricted to the authenticated user and only adds catalog frames with at least three saved qualifying runs; it does not unlock frames from client-supplied IDs.

### 4. Google OAuth

The live project currently reports `external.google: false`; Google sign-in is disabled. In Authentication → Providers → Google, enable it with your Google OAuth Client ID and secret, add `https://flzuulfzhjndpgvazczo.supabase.co/auth/v1/callback` to the client's Authorized redirect URIs, and allow your app's `/auth/callback` URL in the Supabase redirect list. No client secret is used in this browser app. First-time Google users are sent to username setup; returning users go straight to Race.

### 5. Online races

Apply `supabase/migrations/20261204190000_online_race_rooms.sql` after the profile and `game_data` migrations, then apply `supabase/migrations/20261207130000_flexible_online_races.sql`. The first migration creates or additively extends the room, member, match, and participant tables; installs member-scoped RLS using `private.is_race_room_member(uuid)`; adds authenticated RPCs for room creation/joining, ready state, shared start time, progress, and results; and adds the room and member tables to `supabase_realtime` when that publication exists. The room read policy uses `host_id` as the local schema's room-owner column. `create_race_room(p_settings jsonb)` returns the created `race_rooms` row; the client reads its `id` and `room_code`. `get_race_room_state(p_room_id uuid)` and `join_race_room(p_room_code text)` return `{ room, members }`; the client maps `room` and `members` into the lobby state. The follow-up adds the configurable solo/bot/time-trial settings and their RPCs without redefining room creation or room-state loading. These migrations do not drop tables or delete existing rows. Room operations reject anonymous sessions; registered accounts are required.

If the app reports `Could not find the function public.create_race_room(p_settings) in the schema cache`, the online race migrations have not been applied to the Supabase project used by the app (or its API schema cache has not refreshed). Apply both migrations in order in Supabase SQL Editor, then reload the API schema cache from Project Settings → API (or wait for its automatic refresh), and reload the app.

The host chooses and stores the shared text; Supabase supplies the common start timestamp, synchronizes lobby/progress changes, and calculates placements, WPM, XP, and ratings from submitted typing state. The browser reconnects by room code, restores typing state, and polls as a Realtime recovery fallback. The backend does not independently verify each physical keystroke, so this is not cheat-proof competitive anti-cheat. The migration is not applied automatically; live two-account testing must be performed against the target Supabase project.

### Implemented flow

EMAIL → email OTP → VERIFY → CHOOSE USERNAME → SAVE PROFILE → RACE/HOME

New accounts are created without a password; the Login page offers both password sign-in (for existing accounts) and email-code sign-in. Onboarding completion is stored in `auth.users.user_metadata.onboarding_completed` plus the `profiles.username` row. Profile writes are idempotent: an existing row is updated in place, a missing row is inserted once with `ignoreDuplicates`, and no random username is assigned.

Auth sessions use Supabase's persistent browser session storage. Passwords are never stored by the app. Migrations are not applied automatically.

## Testing

```powershell
npm run lint
npm run build
```

Browser smoke tests (`smoke-auth.cjs`) mock all Supabase responses, so they never send email or change live data. Start the dev server on port 4173, then run `node smoke-auth.cjs`. They cover registration, OTP validation/expiry/resend, username availability, session persistence, login, OAuth callback routing, logout, mobile layout, and redirect loops.

## Migrated features

- Timed and word-count typing tests in English, Uzbek, and Russian, with easy, normal, and hard word generation.
- The shared typing engine supports correct/error highlighting, backspace correction, WPM, accuracy, elapsed time, and progress.
- Supabase-backed online race rooms with invite codes, member-only reads, ready state, synchronized countdown/text, live progress, reconnect recovery, and persisted match results. Animated Three.js cars and track are retained; simulated opponents are removed from Race.
- Leaderboard tabs and sorting, friend search/requests/removal/invites, profile history and charts, shared Supabase Storage avatars, unlockable frames, achievements, levels, and settings.
- Apply `supabase/migrations/20261204172000_profile_avatar_storage.sql` before using avatar uploads. It configures the public `avatars` bucket (JPEG, PNG, WebP; 5 MB maximum) and owner-scoped Storage policies.
- Guest profile state, test results, and match history persist in browser local storage; signed-in data is synchronized to the user's Supabase profile and cached per account.
- Responsive desktop and mobile layouts with the original charcoal/lime racing theme.
- Typed Supabase client setup and a development-only read-only connectivity check for the existing `profiles` table.
- Supabase email-OTP registration with guided username setup, password and email-code login, session restoration, idempotent profile creation, protected account routes, logout, and password recovery.

## Current boundaries

Global leaderboard data and broad online presence remain outside this integration. Race completion and profile updates have not been tested with two live accounts. Match statistics are server-recorded from authenticated member submissions, but keystroke truth cannot be independently verified by the SQL backend. Other existing database tables use generic JSON row types because this project does not define their original deployed columns.
