# Deployment and Supabase integration

## Deployment recovery
The prior GitHub Actions failure was an out-of-sync npm lockfile (Three.js and its type dependencies were listed in package.json but absent from package-lock.json). Use Node 24 and npm from packageManager, run `npm ci`, `npm run typecheck`, `npm test`, and `npm run build`. The CI job uses a disposable local PostgreSQL database and explicit local-demo auth; neither fixture secrets nor local-demo mode may be used in a hosted app. Runtime health (`/api/v1/health`) is 503 when the authentication/DB environment or initial schema is missing; the public landing remains a preview until the backend is configured.

## Configure the dedicated Supabase project
1. **Existing initialized project:** confirm expected schema and migrations are present, use the private runtime login, and apply only new owner migrations. Do not rerun `db:setup` against it. **New empty project:** apply the checked-in migrations in order using a privileged owner connection (do not apply them to another application's database). **Disposable local demo:** use `npm run db:setup` with explicit local-demo settings only. It creates the server-owned schema, eight catalogue entries and the CEE published blueprint revision. It contains no secret values and no question-answer seed; real question content is fetched from the configured Google Sheet.
2. The migration provisions a non-login `tests_mcq_runtime` group with RLS policies scoped to that group and DML plus the audit sequence on application tables. Browser roles and PUBLIC have no table access. For the app create a distinct login role with a private randomly generated password, grant group membership, and use the project's Supavisor **session pooler** URL; never use a service key or database-owner credential for routine app traffic. Use a separate owner connection for migrations. Do not put passwords into migrations or shell history.
3. Configure the site's private hosting environment from .env.example (or ignored .env.local for development):

   - `AUTH_MODE=supabase`, `DEMO_MODE=false`
   - `DATABASE_URL`: private TLS-enabled session pooler URI
   - `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`: obtained from the project's API settings; used **only on the server**.
   - `APP_ORIGIN`: exact public HTTPS origin; `NEXT_PUBLIC_SITE_URL`: public canonical website URL; `COOKIE_SECURE=true`.
   - `GOOGLE_AUTH_ENABLED=false` until Google is configured. No Supabase secret key required by the runtime.
   - `QUESTION_SOURCE=sheet`, `GOOGLE_SHEET_ID` and `GOOGLE_SHEET_RANGE` plus `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` for a private read-only Sheet. Alternatively configure `GOOGLE_SHEET_CSV_URL` for an intentionally link-readable sheet; do not publish the URL in client or repo. For isolated CI/demo use `QUESTION_SOURCE=db`.

   Never prefix secret credentials with NEXT_PUBLIC_, put them in GitHub, or upload them to static assets. Only the public site URL uses NEXT_PUBLIC_. Never set a public auth return origin from arbitrary request headers in production.
4. In Supabase Authentication enable Email provider and email confirmation; set the Site URL to the production HTTPS origin and allow precisely `https://<your-site>/auth/callback` (plus explicit localhost callback in dev if desired). Configure SMTP and test signup, confirmation and sign-in. Production mail delivery, password recovery and staff MFA remain release checks.
5. For Google, create a Web OAuth client in Google Cloud Console with redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`. In Supabase Authentication → Sign In / Providers → Google, configure client ID/secret. Enable the provider, ensure the app's exact callback is allowlisted, then set GOOGLE_AUTH_ENABLED=true in the application's **server** environment. The app starts OAuth on the server, uses PKCE and verified Supabase identity, and routes based on the database's role. New users default to student. Do not enable Google with placeholder credentials.

## Four testing roles
On an isolated testing project, run `npm run db:test-fixtures` with `ALLOW_TEST_FIXTURES=true`, a temporary private Supabase secret key and the dedicated database connection in .env.local. The script creates confirmed email accounts via Auth admin API, links their UUIDs to application profiles, and writes freshly generated credentials to a private ignored `.env.fixtures.local.json` (no credentials are printed or committed). Remove the secret from runtime configuration and delete test accounts before real enrollment. CI independently exercises student, editor, reviewer and admin in its disposable local database.

| Role | Allowed | Must deny |
|---|---|---|
| Student | Own attempts, settings, bookmarks, results after submit | Staff endpoints, other students' records, answer keys before submit |
| Editor | Author drafts, import/preview Sheets or CSV, submit drafts for review | Approval of questions, publishing, course launch, entitlement grant |
| Reviewer | Review/return or approve independent drafts | Import, course changes, publishing, entitlement grant, self-approval |
| Admin | Course management, publishing, manual entitlement, editorial workflows | Approval of own authored question; private data via browser Data API |

Role authority comes from `public.users.role` tied to verified Auth UUID, never editable OAuth metadata or email. Keep independent reviewers.

## Optimization roadmap
- Keep the existing modular Next.js and Postgres design. The Sheet is the CEE question source. Fetch and validate server-side with a bounded in-memory cache; do not copy the bank into the repository or database. Store only immutable attempt snapshots for stable grading, revision and retakes, so active tests survive Sheet outages. A link-readable Sheet is not private; restrict sharing and use service-account access for a protected answer bank.
- Cache published catalogue data with explicit invalidation; keep private browser data in session-scoped memory, do not persist answers or authenticated response bodies to shared storage. The server uses a conservative five-connection pool per instance; evaluate transaction pooler/connection caps for serverless deployment.
- Preserve retry IDs and exact quarter-point scoring; avoid double-consuming daily allowance. For larger banks, benchmark indexed precomputed sampling instead of full random sorts, batch imports and add materialized progress aggregates. Study recommendations are CEE-specific in this phase; do not market them as exam-independent.
- The 3D mascot now lazy-loads near the viewport. Canvas pauses when off-screen or hidden, with reduced motion and skeleton loading. Appearance uses the current orange and neutral palette with persisted system/light/dark modes.
- Keep planning and design references out of `public/`. Review deployment logs and bundle for secret literals, periodically rotate server credentials, and use Supabase security advisors before pilot. Add staff MFA, rate limits/monitoring, reviewed content, legal and payment checks before public enrollment.

## Verification
`npm run typecheck`, `npm test`, `npm run build`; GitHub Actions tests integrated roles and real browser flows using local demo auth. Hosted smoke testing requires a configured site and private environment. Google OAuth, real email delivery and the configured live question source must be verified with the owner's later credentials before launch.
