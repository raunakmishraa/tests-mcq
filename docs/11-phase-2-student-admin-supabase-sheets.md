# Phase 2 — study workspace, Supabase and Google Sheets

## Scope
The CEE Group I MVP now includes personalized daily study goals, topic recommendations, spaced review, subject/chapter accuracy, recent activity, and a redesigned admin workspace. The public landing page and existing versioned attempt, review, entitlement and editorial workflows remain intact. All current seeded questions are original labeled demo samples, not MEC papers.

### Learning logic
- Daily goal: 1–40 answered questions; optional target exam date provides a countdown. The free allowance remains 10 started practice questions per Nepal calendar day; premium entitlement removes that daily cap (40-question session maximum).
- The plan reads the user's own completed answer snapshots and available published content. It allocates up to half of today's remaining budget to due review, then ranks available chapters by blueprint weight and weakness (unpracticed topics receive a moderate baseline). It never invents questions. A recommendation links to prefilling the chapter and count. The plan recomputes from completed sessions rather than storing stale tasks.
- Each answered item is scheduled atomically at final submission: incorrect = due today, first correct = 3 days, later correct doubles the interval to a 30-day cap. Unanswered items do not change the schedule. Repeated submission cannot schedule twice. Revision-only attempts select due published questions and follow the same server-side grading, daily allowance and snapshot rules.
- Progress uses completed attempts, not browser clicks: subject/chapter accuracy = correct / answered, blank counts tracked separately; last seven days use Nepal calendar dates. Public landing streak is separate and browser-local.
- Existing Phase 1 attempts contribute to progress; revision scheduling begins with sessions finalized after Phase 2 (no automatic historical backfill). No leaderboard, claimed rank or prediction. Future enhancements: calibrated mastery, account-wide streak and notifications, smarter scheduling.

## Architecture

```
Private Google Sheet → server read-only Google Sheets API → validation/preview → Supabase Postgres drafts
                                                          ↓
                                     independent review → publication → versioned attempt snapshot
                                                          ↓
                                     server scoring → revision_items + study progress
Browser → Next.js API → Supabase Auth (verified identity) + server-only Postgres connection
```

Google Sheets is the authoring source, not a live dependency for student exams. The database stores only imported, validated snapshots. This minimizes external calls, preserves question versions, and keeps private answer keys out of the browser before submission. The question selector now filters in SQL and fetches only the requested number or per-chapter mock quotas rather than downloading the entire bank. Revision scheduling is one batch upsert per submitted attempt. Indexed per-user attempts and due dates support analytics. The admin question bank searches and filters in the database and paginates 50 results per page. At higher volumes, materialize progress aggregates and consider separate question version records.

## Setup: Supabase Auth + Supabase Postgres (recommended)

Use a **new project dedicated to Tests MCQ**. No live cloud project was selected or modified during this implementation. Do not reuse or overwrite another application's database.

1. Create a Supabase project. In the Connect dialog, obtain its PostgreSQL connection URI (session pooler mode suits the persistent Node process; use direct connection if supported). Copy project URL and publishable key from the API settings.
2. Copy .env.example to .env.local. Set DATABASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, AUTH_MODE=supabase, APP_ORIGIN and NEXT_PUBLIC_SITE_URL. In hosted HTTPS use COOKIE_SECURE=true. Keep DATABASE_URL and credentials server-only. Replace the local example URI entirely. For demo content only set DEMO_MODE=true; turn it off before real enrollment.
3. From Node 24+, run npm ci then npm run db:setup. This applies the idempotent db/schema.sql (including Phase 2 tables and RLS/revokes), seeds the versioned blueprint, and optionally seeds original demo items. It never creates password-based staff accounts in Supabase mode.
4. In Supabase Authentication enable email/password and email confirmation. Add your exact APP_ORIGIN/auth/callback to Redirect URLs. Keep the normal PKCE email confirmation redirect template; configure production SMTP and test confirmation, sign-in, sign-out, expiry and redirect. Sign up via the application, confirm from the same browser and sign in. Auth sessions are managed by Supabase SSR, verified server-side using getUser(). No service-role key needed.
5. Establish staff roles manually in the dedicated project's SQL Editor only after verifying the corresponding Auth user UUID. Staff must first sign in so their application profile exists:

```sql
-- Substitute the verified Auth UUID; use a separate person as reviewer.
UPDATE public.users SET role='admin' WHERE auth_user_id='00000000-0000-0000-0000-000000000000';
-- Similarly: role='reviewer' or role='editor' for other verified profiles.
```

6. npm run dev, or npm run build followed by npm run start.

Application profile IDs remain separate from Auth IDs to preserve existing foreign keys. Auth UUID, not email or editable metadata, determines identity; all new accounts default to student. Legacy Phase 1 demo user emails are not implicitly linked to Supabase accounts. On a nonempty production database, migrate identities with verified UUID mappings and backups first. Password recovery flow, production SMTP, backup/retention rules, session monitoring and live provider verification remain pending. Email changes require operational reconciliation of the application profile email.

**Data API safety:** RLS is enabled on each app table and anon/authenticated grants are revoked. There are no public table policies. This server-owned model uses the private database connection, ownership predicates and staff checks in the API; do not expose the DB URI or add browser SELECT policies to questions/attempts (they contain answers). Review Supabase advisors after setup; run access tests against the actual project's roles. Admin/editor import only; independent reviewer approval still enforced.

### Isolated local demo without Supabase
For local disposable PostgreSQL tests only, set AUTH_MODE=local-demo and DEMO_MODE=true plus ADMIN_EMAIL, ADMIN_PASSWORD, REVIEWER_EMAIL, REVIEWER_PASSWORD. This retains Phase 1 local password auth and fixture accounts for tests. Never use this mode for hosted users.

## Setup: private Google Sheets
1. In a Google Cloud project enable Google Sheets API. Create a service account, obtain its JSON private key securely, and share the spreadsheet with its service account email as **Viewer**. Keep the sheet private. Do not publish it to the web or embed a CSV link containing answers.
2. Configure GOOGLE_SHEET_ID (the ID between /d/ and /edit), GOOGLE_SHEET_RANGE (e.g. Questions!A1:N501), GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY in the server environment. The key may contain literal newlines or escaped \\n. Never commit the key. Scope is spreadsheets.readonly. The configured tab and bounded range are server-controlled; one import handles up to 500 rows.
3. Fill the header row using the provided public/google-sheets-template.csv. Required columns: question, option_a, option_b, option_c, option_d, correct_option. Answer A/B/C/D or 1/2/3/4 (one-based) or exact option text; use letters for numeric-option questions to avoid ambiguity. Headers also support stem, A–D, correct/answer. Optional columns: id (stable per row), topic (blueprint topic code), explanation, source, license, difficulty. No live sheet credentials are necessary to use CSV import.
4. Sign in as admin/editor, go to Google Sheets, select default chapter and record actual permission/license basis. Fetch and preview, then import as drafts. If sheet contents or import defaults change between preview and import, it requires another preview. Stable IDs (per spreadsheet/tab) or stem fingerprints skip existing rows; conflicting edits never silently overwrite approved questions. Edit existing drafts in the question bank or retire/review replacement versions. Missing explanations remain marked pending and cannot be submitted for independent review.
5. Review, approve and publish using distinct staff accounts. Student-facing exam or practice requests read the published database only.

## Verification and limitations
Unit tests cover policy, scheduling math, content validation and existing engine logic. HTTP integration exercises profile isolation, settings, revision schedule, due-only selection, answers hidden before submit, role restriction, draft workflow, entitlement and full mock allocation; browser smoke covers public and authenticated paths. CI uses a disposable PostgreSQL service and explicit local demo mode. Real Supabase email flow, Google OAuth/service account read and cloud deployment require user-owned credentials; no payment integration or deployment claimed. Do not enter production student data until authentication, email, security and legal launch checks pass.
