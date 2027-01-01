# Google OAuth local setup and troubleshooting

The application uses server-side Supabase Auth with PKCE, not a browser-exposed
Supabase secret. Google login starts at `/auth/google/start`, which returns a
302 response with the verifier cookies, and completes at `/auth/callback`,
which exchanges the auth code and persists the session cookies on its 302.

## 1. App environment

Create ignored `.env.local`:

```dotenv
AUTH_MODE=supabase
DEMO_MODE=false
APP_ORIGIN=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
COOKIE_SECURE=false
SUPABASE_URL=https://vsczovbrrnhkmbyuybtj.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable key from Supabase Settings / API Keys>
GOOGLE_AUTH_ENABLED=true
DATABASE_URL=<private PostgreSQL session pooler URI with runtime role and sslmode=require>
```

Do not commit `.env.local`; `SUPABASE_SECRET_KEY` is not required for
normal login. Do not prefix service keys, database passwords, or Google OAuth
client secrets with `NEXT_PUBLIC_`. The application needs a working database
connection: successful Supabase authentication alone cannot create a linked
user profile without the application database.

## 2. Supabase dashboard

Project: `vsczovbrrnhkmbyuybtj`

- Authentication > Providers > Google: enable it and enter the Google Web
  application OAuth client ID and secret from the Google Cloud project.
- Authentication > URL Configuration: set Site URL to
  `http://localhost:3000` while testing locally (or keep production as
  Site URL if production is live). Add
  `http://localhost:3000/auth/callback` to allowed Redirect URLs.
  Also retain the exact production `https://<production-host>/auth/callback`
  in the list for production use.
- The project's Supabase Google callback is
  `https://vsczovbrrnhkmbyuybtj.supabase.co/auth/v1/callback`.
  This is **not** the Next.js application's `/auth/callback`.

## 3. Google Cloud Console

In Google Auth Platform > Clients, configure a **Web application** OAuth
client:

- Authorized JavaScript origins: `http://localhost:3000` and the
  actual production HTTPS origin when relevant.
- Authorized redirect URI:
  `https://vsczovbrrnhkmbyuybtj.supabase.co/auth/v1/callback`
- Configure the consent screen's audience and add your test Google account
  as a test user if the app is in Testing mode.
- Configure `openid`, `userinfo.email` and `userinfo.profile` scopes.
- Put the Google client ID and secret in **Supabase provider settings**,
  not in the Next.js application's `.env.local`.

An `OAuth state parameter missing` error at the **Supabase**
`/auth/v1/callback` means Google or the browser arrived there without the
state expected from the initial authorization. Do not navigate directly to
that callback URL or paste it into the browser; start at your app's
`/sign-in` button. Inspect that the Google Cloud redirect URI is exact and
that the sign-in was not interrupted by stale browser tabs or altered URLs.

## 4. Verify

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run dev
```

Open `http://localhost:3000/sign-in`. In browser DevTools Network,
click Continue with Google and confirm that:

1. `GET /auth/google/start` returns 302 with a Supabase
   `*-code-verifier` cookie and Location at Supabase `/auth/v1/authorize`.
2. Google returns to the **Supabase** `/auth/v1/callback` with state,
   then Supabase redirects to `http://localhost:3000/auth/callback?code=...`.
3. `GET /auth/callback` persists Supabase session cookies on its 302
   and redirects to `/app` (students) or `/admin` (staff).
4. `GET /api/v1/health` returns 200 when the database and auth are ready.
5. A fresh sign-in in a private browser window works, and `/api/v1/auth/me`
   (if available in the current API) resolves the expected account.

If step 1 fails, check `GOOGLE_AUTH_ENABLED`, `SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY` and Auth provider settings. If step 2 fails,
check the Google Cloud callback URI and Supabase logs. If step 3 fails, check
PKCE/session cookies, `APP_ORIGIN`, browser cookie blocking, and server logs.
If step 4 fails, check the runtime `DATABASE_URL` and schema.
