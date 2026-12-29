# Development Plan, Prioritization, Backlog & Decisions
This document is a planning proposal, not a claim that code or designs are implemented.

## Stages and gates
| Stage | Deliverables | Exit gate |
|---|---|---|
| 0 Discovery/blueprint | PRD, user journeys, 2026 MEC syllabus, architecture, data model, experience blueprint, policies | Founder + academic lead approve scope and content rights |
| 1 Design | Design tokens, responsive Figma layouts, interactive critical-flow prototype, usability testing | Validate with 5 target users; address major failures |
| 2 Foundations | Repo scaffold, CI, auth, DB schema/migrations, permissions, telemetry | Automated tests + staging deployments |
| 3 Content operations | Syllabus hierarchy, question editor, review, publish, import, reporting | Expert approves sample content and licensing |
| 4 Learner core | Onboarding, topic practice, attempt autosave, marking, results, mistakes, history | Reliable low-bandwidth mobile e2e |
| 5 Paid product | Plans, order lifecycle, Nepal checkout integration, entitlement/receipts | Reconcile payment failure/refund/webhook cases |
| 6 Full mocks and launch | Weighted 200-item mocks, timers, analytics, content supply, load/security/QA | Reviewable launch checklist fully green |

## Prioritized epics
E1 Identity and RBAC (P0): sign up/sign in, session/logout/reset, reviewer MFA.
E2 Syllabus/content taxonomy (P0): Group I blueprint version, exact weights, topic hierarchy, canonical questions.
E3 Editorial CMS (P0): author draft, validation, review, publish, report/revise, provenance.
E4 Exam engine (P0): practice session, 200-question mock allocator, answer saves, lock/expire, transactional grading.
E5 Student UX (P0): landing, onboarding, dashboard, player, results, mistakes, account.
E6 Entitlement and Nepal payments (P0 for monetization): pricing, ledger, provider verified callbacks, expiry and refunds.
E7 Observability/QA/legal (P0): policies, audit, support, test automation and recovery.
E8 Cohort leaderboards, recommendations, study plans (P1).
E9 Other exam groups/institute SaaS/publications/live classes (future).

## Sprint-ready first slice
Ticket A: architecture/hosting/identity/payment ADRs, threat model and environments.
Ticket B: responsive visual system + design review for landing/dashboard/quiz/results.
Ticket C: normalized Group I syllabus records, weight validation tests, question review schema.
Ticket D: anonymous demo 10-question practice prototype using **original non-MEC** licensed questions (after rights check); no payment/real account assumed.
Ticket E: editorial sample review of 200 items to check feasibility of full-mock coverage.

## Dependencies and open founder decisions
D1 Final consumer brand (Aimers / alternative), domains and trademark due diligence.
D2 Which 2026/2027 MEC program subsets launch first (default Group I), content bank and reviewer ownership.
D3 Auth (magic link vs password), notification provider, user language (default English UI with Nepali support).
D4 Local PSP and merchant KYC (eSewa/Khalti/etc); refunds and tax invoice rules with Nepal advisors.
D5 Initial price/free limits and actual licensed inventory.
D6 Hosting vendor, data region, retention and privacy counsel.
D7 Whether free mock can be publicly shared vs account required.

## Suggested development issues to create after design acceptance
[ ] FE public landing + auth; [ ] design system; [ ] schema/migrations; [ ] syllabus seed/validation; [ ] editorial CMS; [ ] practice session API; [ ] timed mock server; [ ] grading/result screens; [ ] billing; [ ] payment reconciliation; [ ] QA/security; [ ] staged beta.

## Change control
Store approved ADRs in docs/adr/; each blueprint rule cites MEC revision date; change to exam format requires content/editor signoff and regression tests; no silent migrations of in-progress attempts.
