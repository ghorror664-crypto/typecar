# TypeRace authentication audit — 2026-12-03

Scope: `C:\Users\User\type\TypeRaceApp` (the Supabase-backed app). A separate demo-only
project at `C:\Users\User\type-race` has no Supabase dependency and was not modified.

## What is live (verified through Supabase public endpoints, no secrets printed)

| Item | Finding |
| --- | --- |
| Project | `flzuulfzhjndpgvazczo.supabase.co`, GoTrue v2.199.0 |
| Email sign-ups | enabled (`disable_signup: false`) |
| Email confirmation | required (`mailer_autoconfirm: false`) — OTP verification is mandatory |
| Google provider | **disabled** (`external.google: false`) — dashboard configuration required |
| Anonymous sign-ins | disabled — guest routes cannot work until enabled |
| `public.profiles` columns | `id, username, display_name, avatar_url, created_at, updated_at, xp, level, best_wpm, accuracy, wins, losses, rating, bio` exist |
| Columns that do NOT exist | `game_data`, `email`, `onboarding_completed`, `username_normalized`, `wpm` |
| `username_available(p_username)` RPC | **exists and works** (returns boolean, anon-executable) |
| `join_room(p_code)` RPC | does **not** exist (PGRST202) |
| Anon access to profiles | denied (`42501`) — RLS/grants are in place for anon |
| Authenticated access to profiles | could not be verified without a real signed-in test user |

## Root causes

1. **Magic link / OTP mismatch.** The frontend already calls
   `signInWithOtp({ email, options: { shouldCreateUser: true } })` and
   `verifyOtp({ type: 'email' })`, which is the correct API flow. What the user
   receives is decided **only by the Supabase email template**, not by the client.
   The project's "Magic link" template still contains `{{ .ConfirmationURL }}`
   (subject "Your sign-in link", `type=magiclink`), so users get a link instead of
   `{{ .Token }}`. Changing frontend code cannot fix this; the template must be
   edited in Dashboard → Authentication → Email Templates (or via Management API).
2. **Incomplete migrations.** Migration `20261130190000` (game_data column,
   owner-only RLS policies, `username_available`) was never applied: `game_data`
   is absent and `is_username_available` does not exist. Only
   `username_available` is present. Existing `getAuthGameProfile` /
   `saveAuthGameProfile` therefore fail against the live schema.
3. **Duplicate/incorrect profile creation.** `AuthProvider` auto-created a profile
   with a random `racer_<uuid>` username for *any* authenticated user without a
   row, and registration then upserted again. This can create a username the user
   never chose, and conflicts with the "choose username" step. Profile writes were
   not idempotent and could overwrite existing columns on upsert.
4. **Fragile onboarding state.** Onboarding was inferred from
   `user_metadata.registration_pending`. If that metadata was absent or stale,
   users were sent to `/race` with no username, or stuck on registration after a
   refresh. Google users with no username were auto-assigned a random one instead
   of being sent to username setup.
5. **UX mismatch with the required flow.** Step 3 asked for a password, OTP was a
   single text field rather than six boxes, step indicator had no labels, and the
   success step was missing.
6. **OAuth fragility.** Google is disabled on the project; the callback assumed
   every authenticated user was ready for `/race` and could loop for users who
   still needed a username. A manual preflight fetch gave inconsistent errors.

## Decisions

- Keep the existing Supabase client, router, pages, race code, and styling.
- Register passwordlessly with email OTP (as requested); keep password login for
  existing accounts and add an email-code option on the login page so OTP-created
  accounts can always sign in.
- Use `profiles.username` presence + `user_metadata.onboarding_completed` as the
  reliable onboarding state; no new database column is required for that.
- Use the verified `username_available` RPC with `p_username`, case-insensitive
  uniqueness is enforced by the database index, never by frontend checks alone.
- Add one small, idempotent migration for the missing `game_data` column and
  owner-scoped grants/policies. Do not touch existing users or drop working objects.
