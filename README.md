# Tests MCQ — CEE-first exam preparation platform

**Status:** Phase 4 development MVP (local preview; not production-ready)  
**Project:** Independent CEE preparation platform (working brand: Tests MCQ; final consumer-facing name pending)  
**Launch scope:** Nepal Medical Education Commission (MEC) bachelor-level CEE, **Group I first** (MBBS/BDS/BSc Nursing/BSc Midwifery/BASLP/B Perfusion Technology). Other MEC groups are prepared as extensible exam profiles but require validated separate question banks before release.

## Run locally

See [Phase 1 implementation and setup](docs/09-phase-1-implementation.md) for Node 24+, PostgreSQL, development staff accounts, sample data, content import, tests and outstanding launch requirements. No live payment gateway is included. The connected dedicated Supabase schema and test identities have been initialized; use the private restricted runtime connection for this existing instance, not local demo setup. The CEE question bank is fetched server-side from the configured Google Sheet; no bundled dataset or bank import is required.
See [Landing page redesign and verification](docs/10-landing-redesign.md) for the marketing interface and daily demo challenge.
See [Phase 2 — student/admin workspace and integrations](docs/11-phase-2-student-admin-supabase-sheets.md) for Supabase Auth/Postgres and private Google Sheets setup.
See [Course catalog and chapter library](docs/12-course-catalog-and-chapter-library.md) for the exam-independent course discovery and weighted question-bank structure.
See [Deployment and Supabase integration](docs/14-connected-supabase-deployment.md) for the migration, private environment configuration, four-role test accounts, OAuth setup, and optimization roadmap.
See [Admin-managed courses and chapter Sheets](docs/13-admin-course-management.md) for no-code course configuration, chapter weightage and live Sheet inspection.

## Design-first planning pack
1. [Product requirements](docs/01-product-requirements.md)
2. [Technical requirements](docs/02-technical-requirements.md)
3. [User/admin app flows](docs/03-app-flows.md)
4. [System architecture and data model](docs/04-system-architecture.md)
5. [UI/UX blueprint](docs/05-ui-ux-blueprint.md)
6. [CEE blueprint and authoritative sources](docs/06-cee-content-and-exam-blueprint.md)
7. [Security, privacy, QA and operations](docs/07-security-qa-operations.md)
8. [Development milestones, backlog and decisions](docs/08-delivery-plan.md)

## Initial product promise
Practice realistic CEE questions with chapterwise drills, configurable exam-style timed mocks, explanations, score breakdown, mistake review and progress tracking. Free entry tier and manually configurable paid entitlement; reliable Nepali checkout once the selected payment provider is integrated.

## Rules for implementation
- **Never** hard-code MEC formats globally; exam blueprints are versioned and program-group-specific.
- Freeze assessment question/answer snapshots at attempt start; grade only on the server.
- First release is a responsive web app/PWA (no native app dependency).
- Treat the connected Sheet as the reviewed source for CEE; editors must validate revisions before changing the live sheet. Existing attempts retain their snapshots.
- Official syllabus reference is the MEC **2026 third-revised** bachelor-level CEE PDF; verify before changing exam rules.
- This is an independent preparation product, not MEC's official site or a claim of endorsement.

## Definition of Phase 0 complete
All eight documents reviewed, external choices recorded, data/privacy policy approved, CEE content sample validated by subject expert, API and database design accepted, and first sprint scoped. Until then **no development code** should be treated as production ready.

