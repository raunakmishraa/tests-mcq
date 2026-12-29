# Phase 1 implementation and local setup

**Status:** Development MVP; not production-ready or deployed. Working brand: Tests MCQ (independent project).

## Decisions
- Next.js 15 App Router, React 19, TypeScript, custom responsive CSS, Lucide icons, PostgreSQL (direct parameterized pg SQL; intentionally no ORM, to make transaction/row-lock behavior explicit), Zod, CSV Parse, Vitest. CSS tokens implement the documented navy/teal palette. No hosting commitment.
- Email/password with scrypt and opaque random session tokens hashed in PostgreSQL. All self-registration limited to explicit DEMO_MODE. Staff created through setup script with operator-supplied passwords; reviewer must be separate from author. Email verification, recovery, MFA, distributed abuse controls and legal consent are still mandatory production gates.
- PostgreSQL stores append-only attempt snapshots and scoring rules. Full mock allocations use the exact 2026 topic counts. Server checks deadline and ownership, locks row for answers/submission, guards stale updates, and grades once; quarter-point arithmetic avoids floating rounding errors. Expired attempts finalize when accessed. Background sweep, stronger question revision history, option shuffling, and cognitive mix enforcement are future work.
- Real question content remains empty; ten original demo items seeded only in DEMO_MODE. Full mocks exclude demo questions and reject insufficient per-topic inventory. Test fixtures are synthetic, only inserted by the integration script on an isolated database.
- Manual entitlement is a development-only grant; plans/orders/payment-events schema is foundation only. No payment gateway, purchase, refund, or production subscription enabled.
- Text-only question content for Phase 1. Diagrams, equations formatted with KaTeX, XLSX binary import, translations, PWA/install/offline, and content storage integration remain future items. Excel users export UTF-8 CSV.
- The existing eight planning docs are scope references; this file records implementation decisions and gaps.

## Run locally (Windows PowerShell)
Prerequisites: Node.js 24+, npm, PostgreSQL 17+ database (local or managed). No Docker required.

```powershell
git clone https://github.com/raunakmishraa/tests-mcq.git
cd tests-mcq
npm ci
Copy-Item .env.example .env.local
notepad .env.local
```

Set DATABASE_URL to your empty development database (create it first in PostgreSQL). Choose distinct ADMIN_EMAIL and REVIEWER_EMAIL and strong passwords of at least 12 characters. Never commit .env.local. Use DEMO_MODE=true only for local/private testing. Set APP_ORIGIN to the exact URL used in your browser (default request origin, e.g. http://localhost:3000). For HTTPS deployment set COOKIE_SECURE=true and configure APP_ORIGIN; do not deploy publicly without the gates below. Avoid switching between localhost and 127.0.0.1 within a session.

```powershell
npm run db:setup
npm run dev
```

Open http://localhost:3000. Register a test student, or sign in as the configured admin/reviewer; staff route is /admin. Use test email addresses. Setup is idempotent for this initial schema and does not overwrite existing staff passwords or blueprint versions. For a new schema version use explicit reviewed migrations.

## Learner workflow
1. Create test account; choose target program under Settings.
2. Practice -> subject/all subjects -> chapter -> question count. Demo has only 10 total sample questions, so choose 1–2 for narrow filters.
3. Navigate, clear, flag, save, submit; result includes subject breakdown and explanations. Review mistakes and bookmark questions.
4. Mock tests -> 10-question timed demo (free daily allowance applies). Full mock needs entitlement and all 200 non-demo chapter slots.
5. Dashboard and progress reflect completed sessions. Free daily allowance is 10 allocated questions per Nepal calendar day (starting a session consumes the allocation).

## Upload content when available
1. Sign in as admin or editor. Open Bulk import (/admin/import).
2. Download public/question-template.csv, use the topic codes shown in the form, and fill one row per question. CSV header: topic,stem,A,B,C,D,correct,explanation,source,license,difficulty,demo. Correct is A/B/C/D; difficulty easy/medium/hard; demo true/false. Real content requires explicit provenance and permission basis.
3. Validate and preview; import up to 500 rows/1MB per batch. Import is atomic and duplicate normalized stems are rejected. All new content starts draft.
4. Submit each draft to review. Sign in as independent reviewer to approve. Admin publishes approved question only. Real items count toward mock readiness. Never use unlicensed or unverified questions.
5. Admin can retire published questions without altering historic attempts. A retired item can be replaced by a newly authored draft; normalized duplicate stems remain restricted until explicit revision support is added.

## Tests and commands
```powershell
npm run typecheck
npm test
npm run build
```

Integration suite: use a **disposable empty test database** (not development or production), DEMO_MODE=true, APP_ORIGIN=http://127.0.0.1:3000, and the configured staff credentials. Run db:setup and npm run start -- --hostname 127.0.0.1 in one terminal, then npm run test:integration in another. The suite intentionally inserts non-student-facing synthetic weighted fixtures and test accounts; discard database after testing. CI has a dedicated PostgreSQL service. Unit tests cover blueprint sums, duplicates, grading, redaction, expiry, validation, session/password hashing. Integration tests exercise authentication, origin checks, per-account isolation, answer versions, idempotency, bookmarks, free limits, entitlement, import, reviewer independence, timed expiry and full mock allocation.

## Production release blockers / backlog
- Trademark and final consumer brand, official next-exam notice and subject-expert review; actual rights-cleared content, target >=500 practice items and complete weighted bank.
- Managed auth/email verification/recovery/MFA and account lifecycle; single account/IP rate limiting, privacy/age review, account deletion/export, password changes, content extraction prevention, security review, secret management and server-side audit controls.
- Confirm hosting, DB region, migrations, staging, monitoring, backups and restore, CSP and secure cookie deployment validation; independent penetration test and load test for 500 concurrent sessions.
- Payment provider commercial onboarding, verified callbacks and ledger reconciliation, refunds, policies, entitlements expiry/revoke workflows and tax details; no payments accepted today.
- Graphical design review and tests with five Nepal-based students. Improve mobile navigator, retry/offline queue, accessibility audit, keyboard/palette flows, topic mastery, rich diagrams and mathematical notation, student report triage, pagination and full revision history.
- P1 analytics and scheduled mocks, official-style cognitive distribution, native/PWA features, localization, other CEE programs, institutes/franchises.

Do not represent this repository as MEC itself, or promise exam success, rankings or official past papers.

### Local verification record
- Next production build and strict TypeScript check passed.
- 12 Vitest unit tests passed.
- Disposable PostgreSQL integration passed 44 HTTP assertions plus full-weight mock allocation and scoring/expiry assertions.
- Chromium browser smoke passed with the equivalent automated flow on desktop (1440px) and mobile quiz player (360px), including registration, practice, answer save, result review, admin login, question bank and CSV preview. Visual screenshots inspected. Not an exhaustive accessibility or browser audit.

To reproduce browser smoke: on a fresh demo database with the app running, run `npx playwright install chromium` and `npm run test:browser`. This script uses the standard Playwright runtime. Run before the HTTP integration suite adds synthetic fixtures.
