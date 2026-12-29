# System Architecture & Logical Data Model
Decision: modular monolith now, extract services only on evidence.

## Context
```mermaid
flowchart LR
 S[Student browser/PWA] --> W[Next.js UI + Server API]
 A[Admin browser] --> W
 W --> AUTH[Auth/session module]
 W --> CONTENT[Content and blueprint module]
 W --> EXAM[Attempt + grading module]
 W --> BILL[Orders + entitlement module]
 AUTH --> PG[(PostgreSQL)]
 CONTENT --> PG
 EXAM --> PG
 BILL --> PG
 CONTENT --> OBJ[Object storage / CDN]
 BILL <-->|Verified server communication| PAY[Nepal payment provider]
 W --> OBS[Logs / tracing / error monitoring]
```
Use same-origin calls for MVP, SSR only for public SEO pages, isolated server modules for scoring and sensitive reads. No public database access from client.

## Data entities and constraints
- users(id, email unique, password_hash or auth_provider_id, email_verified_at, status, created_at)
- user_profiles(user_id PK/FK, display_name, intended_program, consent_versions)
- roles, user_roles(user_id,role)
- exams(id, code, name), blueprint_versions(id,exam_id,version,effective_date,status,question_count,duration_sec,correct_points,incorrect_points,unanswered_points)
- subjects(id,code,name), topics(id,subject_id,parent_id,code,name), blueprint_weights(blueprint_version_id,topic_id,required_count); weights sum to 200; allow subject aggregate and topic-level requirements.
- questions(id,canonical_code,created_by,status), question_revisions(id,question_id,version,stem,correct_option,explanation,source_ref,license_basis,difficulty,cognitive_level,syllabus_version,created_by,approved_by,published_at), question_options(revision_id,code,text,media_id), question_tags(revision_id,topic_id)
- media_assets(id,object_key,mime_type,alt_text,license_basis,scan_status)
- mock_templates(id,blueprint_version_id,title,status,access_tier)
- attempts(id,user_id,mode,blueprint_version_id,template_id,status,started_at,expires_at,submitted_at,score,question_count,scoring_snapshot,request_idempotency_key)
- attempt_items(id,attempt_id,position,question_revision_id,stem_snapshot,options_snapshot,correct_option_snapshot,explanation_snapshot,subject_topic_snapshot)
- answers(attempt_item_id PK,user_id,selected_option,answered_at,revision_number)
- results(attempt_id PK,correct_count,incorrect_count,unanswered_count,score,details_json)
- bookmarks(user_id,question_id unique), content_reports(id,user_id,question_revision_id,reason,status)
- plans(id,code,price_npr_paisa,term_days,benefits_json,status)
- orders(id,user_id,plan_id,amount_npr_paisa,currency,status,provider,provider_ref,created_at)
- payment_events(id,provider,event_id unique,order_id,verified_amount,status,raw_ref,received_at)
- entitlements(id,user_id,plan_id,start_at,end_at,source_order_id,status)
- audit_events(id,actor_id,action,entity_type,entity_id,metadata,created_at)

Keys: UUID/ULID; timestamps timestamptz UTC; currency minor units integer. Unique (attempt_id,position), unique event IDs per provider, ownership indexes (user_id,status). No cascade-delete on financial ledger; privacy deletion by controlled anonymization/retention policy.

## Transaction boundaries
1. Start mock: validate entitlement and content sufficiency; select published question revisions by version/weights with exclusion; insert attempt + frozen items in one transaction. Versioned question content and order become immutable.
2. Answer: check user, active state, expiresAt; atomic upsert with conflict detection and optional monotonic version. Never return answer key.
3. Submit: lock attempt row, check status; compute from frozen correct keys and stored answers, persist score/result, mark submitted once; retry returns same result.
4. Payment: validate provider signature and authoritative transaction verification, order amount/currency/ref; unique event id + order lock; activate entitlement once; audit.

## Reliability & scaling
DB connection pooling and indexed reads; schedule server-side sweep for expired attempts but lazily finalize when opened; cache only published catalog; avoid caching personal results. Add queue later for media processing, emails and analytics. Daily encrypted backups + tested restore; staging isolated from production, least privilege secrets, logging without answer keys/PII.

## ADR candidates
ADR-001 identity provider, ADR-002 ORM, ADR-003 hosting/region, ADR-004 payment provider, ADR-005 blueprint generation algorithm and item exposure, ADR-006 questions licensing, ADR-007 retention and deletion. Document each before relevant sprint.
