# Student, Payment, and Staff App Flows

## Student discovery -> activation
```mermaid
flowchart TD
 A[Landing / SEO] --> B{Account?}
 B -->|No| C[Sign up and verify email]
 B -->|Yes| D[Sign in]
 C --> E[Choose CEE Group I goal]
 D --> F[Dashboard]
 E --> F
 F --> G{Practice or mock?}
 G -->|Topic| H[Subject > Topic > Count]
 G -->|Full mock| I[Preview 200 Q / 180 min / -0.25]
 H --> J{Entitled?}
 I --> J
 J -->|Yes| K[Create immutable attempt]
 J -->|No| L[Upgrade / free sample]
 L --> M[Checkout] --> N[Verify payment server-side]
 N --> J
 K --> O[Answer / save / flag / navigate]
 O --> P{Time expired or submit?}
 P -->|No| O
 P -->|Yes| Q[Transactional final grading]
 Q --> R[Results / explanations / mistakes / repeat]
```

## Attempt state machine
created -> in_progress -> submitted; in_progress -> expired -> submitted (auto-finalized with saved answers); optional cancelled before start. Never revert submitted. Creating mock requires enough approved questions to meet every weighted topic, otherwise return NO_VALID_MOCK with no partial attempt. Duration starts at first launch (persisted server start timestamp), not page view; timer survives reload/closing browser.

## Mock UX details
Preflight explains 200 items, 180 minutes, one response, marks (+1/-0.25/0), accuracy and estimated score; show confirmation before starting. Left/main stem with legible equations/images and A-D radio choices. Sticky timer, question number, palette (unseen/unanswered/answered/flagged), previous/next, clear response, submit confirmation showing unanswered count. Save state accessible. Disconnect -> optimistic local pending state, retry with de-duplication; server expiry remains authoritative. At submit, prevent double submit, show results, reveal explanations only afterward.

## Paywall & subscription
Free user hits allowance -> comparison -> login if needed -> plan selection -> backend draft order -> provider checkout -> signed callback or verified server-to-provider verification -> entitlement -> receipt/status. If redirect returns before webhook, UI shows payment pending, not success. Handle duplicate callbacks, wrong amount, cancel, failure and refund/revoke.

## Admin
Editor login with MFA -> compose/import draft with diagram/provenance -> validators (4 unique options, one correct, explanation, tags, copyright/source, blueprint version) -> submit -> reviewer queue -> approve/reject with comments -> publish active revision -> reindex catalog. Reports from students -> triage -> corrections -> publish revised version; historical attempt snapshots unchanged.

## Other flows
Forgotten password, account deletion/export request, subscription expiry, practice pause/resume, missing media fallback, stale tab conflicts, quiz access checks, empty/question bank availability, date/time display in Asia/Kathmandu and UTC persistence.

## MVP acceptance journeys
J1 free student completes 10-question practice, gets result and correct explanations.
J2 premium student completes a blueprint-valid 200-question timed mock and receives accurate negative-mark score.
J3 expires mid-mock, finalization occurs once, correct answer visibility only after submission.
J4 payment repeats callback but entitlement granted once.
J5 editor cannot publish an unreviewed question; student report leads to moderated revision.
