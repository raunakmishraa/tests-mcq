# Product Requirements Document — CEE MVP
Version 0.1 | 2026-12-29 | Status: proposed, pending founder review

## 1. Vision and positioning
A trustworthy, affordable, mobile-first CEE preparation product for Nepal. Independent of MEC; clearly label unofficial mock materials. Support later growth into institute and franchise products without imposing institute features on MVP.

## 2. Launch audience and scope
Primary: +2 science graduates/repeat aspirants preparing for Group I MEC bachelor-level entrance: MBBS, BDS, BSc Nursing/BSc Midwifery, BASLP, B Perfusion Technology. Assumption to test: learners prefer affordable exam-simulated practice with actionable explanations. Secondary: academic editors/admins; paid customer may be parent/guardian but student owns learning account. Do not confuse Group I and II, BPH, BNS/BMS syllabi.

## 3. Jobs to be done
- Understand exam pattern and own weaknesses.
- Practice verified questions by subject, topic and difficulty.
- Sit a 200-question, 180-minute, 4-option, -0.25 incorrect mock.
- Review reasoning and revisit mistakes.
- Decide whether a paid subscription is useful with transparent coverage.
- Publish accurate content and correct errors as an admin.

## 4. P0 launch requirements
| ID | Capability | Acceptance criteria |
|---|---|---|
| P01 | Marketing landing | Value proposition, free vs paid comparison, FAQ, terms, MEC independence, CTA |
| P02 | Signup/login | Email + password or magic-link option (choose one before build), email verification, recovery, logout; Google optional |
| P03 | Onboarding | Select exam Group I; choose goal/program, target exam date (optional); no unsupported fixed dates |
| P04 | Dashboard | Daily practice CTA, recently attempted, accuracy, subject progress, active plan |
| P05 | Topic practice | Subject/topic/chapter selection, question count, free/paid gating; no unanswered spoilers |
| P06 | Quiz player | Single-best-response A-D, next/back, marked review, save progress, timer where selected; accessible keyboard |
| P07 | Full mock | Blueprint-weighted 200 items, server-clock 180 min, negative marking; no duplicates within one exam |
| P08 | Submission/results | Immutable, idempotent finalize; correct +1, incorrect -0.25, unanswered 0; subject breakdown, review explanations |
| P09 | Mistake notebook | Revisit incorrect and bookmarked questions; deduplicate entries and reflect latest attempt |
| P10 | Admin CMS | CRUD as drafts, subject/topic tagging, 4 options, one correct, explanation, syllabus version, citations/provenance |
| P11 | Editorial workflow | Draft -> in_review -> approved -> published -> retired; cannot self-approve if reviewer separation configured |
| P12 | Plans/access | Free limits, configurable paid entitlements, server-side checks and clear expiry |
| P13 | Payments | For MVP choose Nepal provider after commercial onboarding; hosted payment flow, verified backend callbacks, ledger and manual reconciliation |
| P14 | Help/legal | FAQ, content report, privacy, terms, refunds, support contact |
| P15 | Events | Collect minimal funnel events without personal or answer content leakage |

## 5. P1 soon after launch
Topic-level accuracy history, mastery suggestions, weak-area study plans, scheduled mock events, rankings only among consented participants, discount coupons, bulk import CSV with validation, bilingual explanations, mobile push/email reminders with opt-in.

## 6. Explicitly out of scope for first release
Native Android/iOS apps, AI-generated questions published without expert review, full video LMS, teacher live classes, institute SaaS, other exams, offline high-stakes test, public national-percentile claims without a real cohort, official MEC portal integration.

## 7. Pricing hypothesis (not a confirmed price)
Free: daily limited practice and sample mocks. Premium: unlimited topic drills, full mocks, explanations, mistakes, analytics. Test NPR 299 / 499 / 999 season passes as experiments; prices, free limits and renewals are admin configurable. Do not initiate auto-renewal without explicit consent.

## 8. Product analytics and targets (hypotheses)
Event taxonomy: landing_view, signup_start, signup_complete, onboarding_complete, practice_started/completed, mock_started/completed, result_viewed, paywall_viewed, checkout_started, payment_verified, subscription_activated, question_reported. KPIs: first practice completion, D1/D7 active retention, mock completion, paid conversion, payment failure, content defect rate. Validate baseline before setting promises.

## 9. Definition of launch-ready
At least one expert-verified complete Group I 200-item mock matching all blueprint weights; 500+ editorially approved practice questions as proposed opening inventory (target, not available content); all safety/payment checks passing; support and policy pages published; real-device UX tested. Content thresholds can be revised at kickoff.
