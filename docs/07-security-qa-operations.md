# Security, Privacy, Testing & Operations

## Threat model
Actors: legitimate students, answer scrapers, credential attackers, abusive admin accounts, payment callback forgers, insiders; assets: student PII, question keys, paid access, revenue ledger, audit evidence. Biggest risks: leaked answer key before submission, client-forged scores/payments, mass content extraction, account takeover, leaked sensitive student history.

## Control checklist
- Auth session: secure httpOnly cookies, short-lived sessions, rotate tokens, verification and recovery token expiry, password hashing Argon2id or managed provider.
- Roles: student/editor/reviewer/admin/superadmin; deny by default; server-side RBAC; resource ownership; staff MFA.
- Exam: never send answer key in active attempt response; per-user and per-IP throttling; only show solutions post-finalization; snapshot immutable content; protect media keys.
- Payment: webhook authenticity per chosen provider docs, authoritative transaction check, strict order amount/reference match, idempotency; protect reconciliation tools.
- Inputs: schema validation, SQL parameterization, rich-text HTML sanitization, CSP, size and MIME limits, antivirus/media scanning.
- Privacy: collect minimal personal info; avoid school and phone unless necessary; clear consent, age-related safeguards (some students may be minors), privacy requests, access logging and documented deletion/financial record retention.
- Observability: logs with correlation IDs and redaction; no raw tokens, payment credentials, keys, answers or detailed PII. Role restricted audit/event logs.
- Dependencies: lockfiles, automated vulnerability alerts, secret scanning, protected main, signed deployment approval, encrypted managed backups.

## Test matrix
Unit: weight sums=200, marks (-0.25), omissions, expiry edges, random selection, no duplicated question, plan limits.
Integration: concurrent answer save and submit, stale tab, expired timed mock, rollback on insufficient bank, duplicate webhook, cancellation/refund, role enforcement.
E2E: signup -> practice -> review; full mock -> submit; payment pending -> verified; editor -> reviewer -> publish; report correction.
Security: IDOR attempts, key-exposure audit, CSRF, XSS via content, brute force, payment forgery, privilege escalation, leakage across accounts.
Accessibility: keyboard navigation, screen-reader question controls, contrast, focus, zoom, timer announcements.
Performance: 500 active mock sessions initial benchmark, peak writes and submission storm, narrowband realistic Nepal mobile; capacity based on results.

## Release engineering
Separate dev/staging/prod; migration scripts backward compatible; feature flags; automated CI lint/typecheck/unit/e2e security smoke; manual release checklist; rollback; daily verified DB backups and restore drill; incident severity/on-call rota, support inbox and content incident SLA.

## Launch checklist
Legal terms and refunds approved; support channel staffed; verified payment contract; sample real-device sessions; mock science editorial signoff; rate limits and backups tested; analytics privacy review; private beta feedback addressed.
