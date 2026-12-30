# Phase 4 — Admin-managed courses and chapter Sheets

## Workflow
1. Sign in as an administrator. Open **Courses → New course**. Supply course name, short name, category, description and an optional URL-safe ID. New courses are **Coming soon**.
2. Open the course. Set question count (also total marks), duration and incorrect-answer penalty. Add subjects and chapters, and assign integer marks to each chapter. A correct answer is +1, blank is 0; penalties are 0 to −1 in quarter-point increments.
3. Save the draft. The sum of chapter marks must equal the exam question count and every subject must have a chapter before publishing. **Publish & launch** exposes the syllabus and practice routes; **Publish revision** updates active courses. A course can launch before questions are ready; empty chapters show no published MCQs and full mocks stay disabled until the reviewed non-demo bank meets every weight.
4. Click **Import MCQs** beside a saved chapter. Choose or paste a Google Sheet URL/ID and an A1 range such as `'Chapter One'!A1:N501`. Save the source once, then preview and import. Administrators/editors may change sheet sources without code changes.
5. Open the chapter question bank; supply any missing explanation, submit drafts for independent review, approve with a different staff account, then publish as admin. A reviewer cannot approve their own authored content. Retired questions remain in historical attempt snapshots.
6. Students navigate Courses → subject → chapter → MCQs. Practice and mock selectors use the published configuration. The public and sidebar Courses dropdowns use database catalog entries. CEE is the only initially available course; existing placeholders remain coming soon until an admin launches them.

## One-time infrastructure
Use a separate Supabase project or disposable local PostgreSQL. Back up any existing database, configure the project's local `.env.local`, run `npm run db:setup` and restart the application. The setup migration seeds existing courses without overwriting admin edits. No connected Supabase project is changed by this repository update.

Enable Google Sheets API in a Google Cloud project, create a service account, set `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` server-side, and share each source spreadsheet with that service account as Viewer. No per-course environment changes are needed. Optional legacy `GOOGLE_SHEET_ID` and `GOOGLE_SHEET_RANGE` are fallback defaults only; per-chapter source settings override them. No credentials belong in GitHub or client-side code.

Required headers: `question,option_a,option_b,option_c,option_d,correct_option`. Accept A–D, 1–4 or matching option text. Optional: `id,explanation,source,license,difficulty,topic`. If provided, topic must match selected chapter. Missing explanations block review. Specify rights/provenance and label demo imports. Maximum 500 data rows per import, bounded A1 range starting at A1 (single-letter final column, up to row 501). Example template: `public/google-sheets-template.csv`. Stable row IDs are strongly recommended. Import is manually triggered, previewed, and append-only: duplicate stems/source IDs are skipped within the course bank, not silently updated. Edit existing drafts in the bank.

## Storage and safety
- `course_catalog`: metadata, status, stable bank ID, draft configuration, revision counter.
- `blueprints`: current released configuration for a stable bank.
- `blueprint_revisions`: immutable per-course release snapshots; new attempts reference their revision and retain questions/rules independently.
- `chapter_sheet_sources`: source spreadsheet ID and range per course and chapter. Google secrets stay in server environment, not database.
- `questions`: scoped to stable bank, chapter and editorial state; duplicate protection scoped to bank.
- Existing course/chapter IDs are stable, and cannot be deleted or moved once saved; renames and mark changes are supported. New unpublished chapters can be populated and reviewed, but appear only after syllabus publication.
- RLS is enabled for new tables and direct browser roles are revoked; all changes use authenticated server API.
- Mock generation draws reviewed, published, non-demo questions randomly, exactly matching per-chapter allocations. Snapshot scoring is independent of later changes.
- The personalized daily plan and revision dashboard continue to target CEE in this release; other published courses support browsing, chapter practice and full mocks.

## Verification
`npm run typecheck`, `npm test`, `npm run build`; isolated demo database `npm run test:integration` and `npm run test:browser`. Integration fixtures are synthetic and must never be inserted in a real database. Live Google credentials and a dedicated Supabase instance are outstanding; no live integration, deployment or payments are claimed.
