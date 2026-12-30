# Course catalog and chapter MCQ library

## Product direction
The parent brand is exam-independent. Course discovery is now the public landing experience, rather than a CEE-only syllabus. Reference sites (ExamsNepal and Padhum) inform exam discovery and structured course navigation; the existing original visual system is retained.

Available in this release: Medical CEE Group I (demo preview). Planned only: IOE, B.Sc. CSIT, CMAT, Lok Sewa, NEC, NMC, nursing licensing, Class 11 entrance/scholarship, NEB Grade 12, law and agriculture. These do not have active blueprints, practice endpoints or enrollment yet.

## Navigation
- /courses — public, searchable catalog with category filter and clear availability.
- /courses/cee — public CEE details, exam facts and subject/chapter outline.
- /courses/[planned-course] — informational Coming soon page, no enrollment.
- /app/courses — authenticated course catalog.
- /app/courses/cee — five subjects with chapter and MCQ counts.
- /app/courses/cee/[subject] — chapters in that subject, blueprint marks and available published MCQs.
- /app/courses/cee/[subject]/[chapter] — paginated question prompts (20 per page); select a specific MCQ or launch random chapter practice. The four options appear inside the attempt. Correct answers and explanations appear after submission.

## Data architecture
```
Course registry (lib/courses.ts)
  -> active blueprint ID (versioned)
     -> subjects
        -> chapters (topic IDs + marks)
           -> published questions in Supabase/Postgres
              -> immutable attempt snapshots
```
The registry is currently code-owned and only CEE resolves to an active blueprint. The existing blueprint JSON is the authoritative subject and chapter hierarchy; question rows reference blueprint_id and topic. No duplicate chapter tables or answer copies are needed. Future active courses require an independently verified blueprint and course-aware study, content and assessment policies; adding a catalog card alone cannot activate them. The admin Google Sheets/CSV import still targets the CEE blueprint.

The authenticated chapter-list endpoint validates course, subject and chapter membership, only returns published questions, labels demo items, and never returns options, correct answers or explanations. A selected-question attempt verifies its IDs and uses the same daily limits, grading and snapshots as random practice.

## Weighted randomized sets
The existing full CEE mock engine already selects randomly from each chapter using the versioned blueprint's exact marks as quotas. It selects 200 distinct questions from the published non-demo bank and refuses to start if any chapter lacks enough reviewed content. Attempts retain frozen question/option/answer snapshots. For shorter weighted sets in a later release, scale chapter quotas to the desired total using largest-remainder rounding, with deterministic tie-breaking and a readiness check. Do not silently substitute other chapters for missing questions. Demo timed samples remain explicitly separate from the full blueprint mock.

## Verification and limitations
No live Supabase, Google Sheets or payments were configured. The first course contains only the prior original labeled sample question bank, not clinical/official CEE content. No content from the reference sites was copied. The catalog is public; questions and attempts require login. Future course labels are illustrative roadmap choices, not launch dates or promises.
