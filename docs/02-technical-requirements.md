# Technical Requirements & API Contract
Status: design proposal, no code implemented.

## Stack decision proposal
Next.js (App Router) + TypeScript, Tailwind CSS + accessible component primitives; PostgreSQL with Prisma or Drizzle ORM (pick one at kickoff), managed DB, object storage for licensed diagrams, Redis optional only when real load requires, Vitest + Playwright, Sentry-compatible error monitoring. Avoid premature microservices. Hosting candidate: Vercel/Node server environment and managed Postgres in a supported region. Record data residency/provider agreement before purchase. No Supabase dependency assumed.

## Functional modules
auth, profiles, syllabus/exam blueprints, content editorial, quiz generation, attempts/answers, grading/results, bookmarks/mistakes, plans/entitlements, orders/payments, analytics, admin/support.

## Route map (proposed)
Public: /, /pricing, /exam-pattern, /faq, /legal/privacy, /legal/terms, /legal/refunds
Auth: /sign-in, /sign-up, /forgot-password, /verify-email
Student: /app, /app/practice, /app/practice/[attemptId], /app/mocks, /app/mocks/[attemptId], /app/results/[attemptId], /app/review/[attemptId], /app/mistakes, /app/progress, /app/billing, /app/settings
Admin: /admin, /admin/questions, /admin/questions/new, /admin/review, /admin/blueprints, /admin/mocks, /admin/users, /admin/orders, /admin/reports, /admin/audit

## API (versioned /api/v1)
| Verb | Endpoint | Purpose / controls |
|---|---|---|
| GET | /catalog/subjects | Published hierarchy + blueprint version |
| GET | /catalog/topics | Filter by subject |
| POST | /attempts | Create from practice filters or mock template; entitlement enforced; server freezes question IDs/order/option order |
| GET | /attempts/:id | Resume owned attempt, expiresAt and navigation summary |
| PUT | /attempts/:id/answers/:itemId | Upsert answer or clear; idempotent, active-only, one of A-D |
| POST | /attempts/:id/submit | Transactional, idempotent grading; no client correct answers |
| GET | /attempts/:id/results | Owner-only final score, subject breakdown |
| GET | /attempts/:id/review | Owner-only post-submission explanations |
| GET | /progress | Aggregates from finalized attempts |
| POST/DELETE | /bookmarks/:questionId | Owner-only |
| GET | /plans | Public purchasable plans |
| POST | /orders | Create draft order with server price snapshot |
| POST | /payments/:provider/callback | Verify signature/server provider status, reconcile, idempotent activate |
| GET | /me/entitlements | Server truth, expiry |
| POST | /reports | Question quality report |
| POST/PATCH | /admin/questions | Editor permissions, schema validation |
| POST | /admin/questions/:id/submit-review | Submit immutable revision to review queue |
| POST | /admin/question-revisions/:id/approve | Reviewer role, separate from author as policy |
| POST | /admin/question-revisions/:id/publish | Admin action + audit |
| GET | /admin/audit | Restrict to authorized staff |

Use JSON schema or Zod for request validation; respond with RFC7807-style errors, stable error codes, pagination cursor, UTC timestamps. Reconcile timed attempts using server now, never browser clock. Client can display a countdown as an approximation.

## Quality and non-functional targets
Mobile-first: usable at 360px, WCAG 2.2 AA target, low-bandwidth resilient loading, answer autosave with visible sync state. Initial goals (measure in staging): p95 read API <500 ms under representative load; first interaction <3 s on tested midrange 4G; error rate <1%; 99.5% monthly availability target after launch. Exact targets subject to load test and hosting selection. Test concurrency starting at 500 active candidates and increase based on actual traffic. Do not promise offline exam integrity.

## Security constraints
Auth httpOnly secure sameSite cookies; session rotation, rate limiting; RBAC + resource ownership in every handler, CSRF-safe mutations, CSP and escaping for explanations/Math, signed media access as needed, no exposed correct choice until submit, server prices/grades, payment webhook verification, immutable audit trail. Database unique constraints for callback event ids and submitted attempts.

## Delivery conventions
Monorepo initially single app: app/, components/, features/, lib/, db/, tests/, scripts/, docs/. Strict TS, formatting/lint, typecheck, unit/integration/e2e CI, migration review, feature flags, environment validation. Keep secrets out of Git.
