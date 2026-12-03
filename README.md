# TypeRace App

TypeRace is a React and TypeScript app built with Vite, React Router, Tailwind CSS, Lucide icons, and Three.js for the race track. Supabase provides authentication and, after the included profile migration is applied, account-scoped profile persistence.

## Run locally

```powershell
cd C:\Users\User\type\TypeRaceApp
npm install
npm run dev
```

Open the local URL printed by Vite. Create a room or start a quick race to race against practice bots.

## Supabase development connection

1. Copy `.env.example` to `.env` in this folder.
2. Keep the provided project URL and set `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's publishable key from Supabase Project Settings → API Keys.
3. Restart `npm run dev`, then open Settings and select **Test connection** in the development-only Supabase check.

Only a publishable key belongs in this browser app. Never use a `service_role`, `sb_secret_`, or other secret key. The check performs a read-only `profiles` query; access may be denied until the existing table's RLS policy allows it. No schema or policy changes are made by this app.

## Authentication setup

1. In Supabase Authentication → URL Configuration, set the Site URL to your local app origin (for example `http://localhost:5173`) and allow these Redirect URLs:
   - `http://localhost:5173/auth/callback`, `http://localhost:5173/register`, `http://localhost:5173/login`, and `http://localhost:5173/reset-password`
   - `http://127.0.0.1:5173/auth/callback`, `http://127.0.0.1:5173/register`, `http://127.0.0.1:5173/login`, and `http://127.0.0.1:5173/reset-password` if Vite opens on `127.0.0.1`.
2. Set the Supabase Authentication **Confirm signup** and **Magic link** email templates to display `{{ .Token }}` so new and existing email addresses receive a six-digit code that can be entered in the app. Configure the project's email provider and rate limits for your expected traffic.
3. Registration sends the OTP before asking for a username. After successful OTP verification, users choose a unique username and password; their profile is saved with an upsert keyed by the auth user ID, and the authenticated session is retained as the app routes to Race.
4. Apply the migrations in `supabase/migrations` to the connected Supabase project. The profile migration adds owner-only profile select/insert/update policies, grants the required authenticated permissions, adds a case-insensitive unique username index, the `username_available(p_username)` RPC, and a `game_data` JSONB column. Existing duplicate usernames must be resolved before the unique index can be created.
5. To support guest room invites, enable anonymous sign-ins in Supabase Authentication → Providers → Anonymous Sign-Ins and deploy the `join_room(p_code)` RPC. Invites use `/join/ABCDE`; the RPC must validate room availability and allow authenticated anonymous users to join. The current room creator still creates local practice rooms, so real invite links require rooms to exist in the Supabase backend. Configure the web host to serve the SPA entry point for `/join/*`. Set the **Email change** template to include `{{ .Token }}` so guests can verify an email when upgrading and keep their profile and game data.
4. Signed-in game progress is stored in each authenticated user's `profiles.game_data` and cached separately per account in the browser. Guest progress remains browser-local. The current Supabase project returns `42501 permission denied for table profiles`; profile loading and cloud sync will remain unavailable until the migration is applied.
5. To enable Google, open Authentication → Providers → Google, enable it, and enter the OAuth Client ID and Client Secret from Google Cloud. Add `https://flzuulfzhjndpgvazczo.supabase.co/auth/v1/callback` to the Google OAuth client's Authorized redirect URIs. The app returns to `/auth/callback`; add each local/deployed callback URL to the Supabase redirect allow list as well. The configured project currently rejects Google authorization with HTTP 400; enabling and configuring the provider is required for real Google sign-in.

Auth sessions use Supabase's normal persistent browser session storage. Passwords are never stored by the app. Migrations are not applied automatically; apply them to the intended Supabase project before expecting profile permissions and cloud game-data sync to work.

## Migrated features

- Timed and word-count typing tests in English, Uzbek, and Russian, with easy, normal, and hard word generation.
- The shared typing engine supports correct/error highlighting, backspace correction, WPM, accuracy, elapsed time, and progress.
- Local race lobbies, configurable player count/text/language/difficulty/mode, countdown, animated Three.js cars and track, practice bots, race results, XP, streaks, and local rating changes.
- Leaderboard tabs and sorting, local friend search/requests/removal/invites, profile history and charts, avatar uploads, unlockable frames, achievements, levels, and settings.
- Guest profile state, test results, and match history persist in browser local storage; signed-in data is synchronized to the user's Supabase profile and cached per account.
- Responsive desktop and mobile layouts with the original charcoal/lime racing theme.
- Typed Supabase client setup and a development-only read-only connectivity check for the existing `profiles` table.
- Supabase email/password registration and login, session restoration, profile lookup/creation, protected account routes, logout, and password recovery.

## Current boundaries

Online multiplayer synchronization, global leaderboard data, real user search/presence, and server-verified results are not connected. Friend entries remain local practice data. Other existing database tables use generic JSON row types because this project does not define their columns.
