CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL, name text NOT NULL,
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'student' CHECK(role IN ('student','editor','reviewer','admin')),
 goal text, created_at timestamptz DEFAULT now(), disabled boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS sessions (token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS auth_limits (key text PRIMARY KEY, attempts integer NOT NULL, window_start timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS blueprints (id text PRIMARY KEY, config jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS questions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), blueprint_id text NOT NULL REFERENCES blueprints(id),
 topic text NOT NULL, stem text NOT NULL, options jsonb NOT NULL CHECK(jsonb_array_length(options)=4),
 correct smallint NOT NULL CHECK(correct BETWEEN 0 AND 3), explanation text NOT NULL, source text NOT NULL,
 license text NOT NULL, difficulty text NOT NULL CHECK(difficulty IN ('easy','medium','hard')),
 demo boolean NOT NULL DEFAULT false, status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','in_review','approved','published','retired')),
 author_id uuid REFERENCES users(id), reviewer_id uuid REFERENCES users(id), created_at timestamptz DEFAULT now(),
 fingerprint text UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), blueprint_id text REFERENCES blueprints(id),
 mode text NOT NULL CHECK(mode IN ('practice','mock','sample')), request_key uuid NOT NULL,
 started_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz, submitted_at timestamptz,
 items jsonb NOT NULL, rule jsonb NOT NULL, answers jsonb NOT NULL DEFAULT '{}', result jsonb,
 UNIQUE(user_id,request_key)
);
CREATE INDEX IF NOT EXISTS attempts_user_idx ON attempts(user_id,started_at DESC);
CREATE INDEX IF NOT EXISTS question_bank_idx ON questions(blueprint_id,status,topic,demo);
CREATE TABLE IF NOT EXISTS bookmarks(user_id uuid REFERENCES users(id),question_id uuid REFERENCES questions(id),PRIMARY KEY(user_id,question_id));
CREATE TABLE IF NOT EXISTS entitlements(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id),starts_at timestamptz NOT NULL DEFAULT now(),ends_at timestamptz NOT NULL,revoked boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS reports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id),question_id uuid NOT NULL REFERENCES questions(id),reason text NOT NULL,created_at timestamptz DEFAULT now(),status text NOT NULL DEFAULT 'open');
CREATE TABLE IF NOT EXISTS audit_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor_id uuid REFERENCES users(id),action text NOT NULL,entity_id text,created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS plans(code text PRIMARY KEY, price_paisa int CHECK(price_paisa>=0), duration_days int CHECK(duration_days>0), active boolean DEFAULT false);
CREATE TABLE IF NOT EXISTS orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES users(id),plan_code text REFERENCES plans(code),amount_paisa int NOT NULL CHECK(amount_paisa>=0),currency text NOT NULL DEFAULT 'NPR',status text NOT NULL DEFAULT 'pending',provider_ref text UNIQUE,created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS payment_events(provider text,event_id text,order_id uuid REFERENCES orders(id),received_at timestamptz DEFAULT now(),PRIMARY KEY(provider,event_id));

-- Phase 2: Supabase identity link (local demo legacy passwords remain isolated).
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_user_id uuid UNIQUE;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
CREATE TABLE IF NOT EXISTS study_settings (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 daily_target integer NOT NULL DEFAULT 10 CHECK(daily_target BETWEEN 1 AND 40),
 exam_date date
);
CREATE TABLE IF NOT EXISTS revision_items (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
 due_date date NOT NULL, interval_days int NOT NULL DEFAULT 0 CHECK(interval_days BETWEEN 0 AND 30),
 last_attempt_id uuid NOT NULL REFERENCES attempts(id), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,question_id)
);
CREATE INDEX IF NOT EXISTS revision_due_idx ON revision_items(user_id,due_date);
ALTER TABLE questions ADD COLUMN IF NOT EXISTS sheet_source_key text;
CREATE TABLE IF NOT EXISTS sheet_imports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL REFERENCES users(id),
 range_name text NOT NULL, imported int NOT NULL, skipped int NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attempts_submitted_idx ON attempts(user_id,submitted_at DESC) WHERE submitted_at IS NOT NULL;
-- All data travels through the authenticated server API, never directly through PostgREST.
-- Do not grant anon/authenticated policies: attempts and question rows contain answer keys.
DO $$ DECLARE t text; r text; BEGIN
 FOREACH t IN ARRAY ARRAY['users','sessions','auth_limits','blueprints','questions','attempts','bookmarks','entitlements','reports','audit_events','plans','orders','payment_events','study_settings','revision_items','sheet_imports'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
   IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I',t,r); END IF;
  END LOOP;
 END LOOP;
END $$;

-- Ordered chapter library pagination on the published question bank.
CREATE INDEX IF NOT EXISTS published_chapter_library_idx ON questions(blueprint_id,topic,created_at,id) WHERE status='published';

-- Phase 4: database-managed course catalog and immutable published blueprint revisions.
CREATE TABLE IF NOT EXISTS course_catalog(
 id text PRIMARY KEY CHECK(id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 name text NOT NULL, short_name text NOT NULL, category text NOT NULL, description text NOT NULL,
 status text NOT NULL DEFAULT 'coming-soon' CHECK(status IN ('coming-soon','available')),
 blueprint_id text NOT NULL UNIQUE REFERENCES blueprints(id),
 draft_config jsonb NOT NULL, revision int NOT NULL DEFAULT 0 CHECK(revision>=0),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS blueprint_revisions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id text NOT NULL REFERENCES course_catalog(id),
 revision int NOT NULL CHECK(revision>0), config jsonb NOT NULL, actor_id uuid REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(course_id,revision)
);
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS blueprint_revision_id uuid REFERENCES blueprint_revisions(id);
CREATE TABLE IF NOT EXISTS chapter_sheet_sources(
 course_id text NOT NULL REFERENCES course_catalog(id), topic text NOT NULL,
 spreadsheet_id text NOT NULL, range_name text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(course_id,topic)
);
ALTER TABLE sheet_imports ADD COLUMN IF NOT EXISTS course_id text REFERENCES course_catalog(id);
ALTER TABLE sheet_imports ADD COLUMN IF NOT EXISTS topic text;
-- Allow identical prompts in separate course banks while retaining deduplication within each bank.
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_fingerprint_key;
CREATE UNIQUE INDEX IF NOT EXISTS question_blueprint_fingerprint_unique ON questions(blueprint_id,fingerprint);
DROP INDEX IF EXISTS sheet_source_unique;
CREATE UNIQUE INDEX IF NOT EXISTS question_blueprint_sheet_source_unique ON questions(blueprint_id,sheet_source_key) WHERE sheet_source_key IS NOT NULL;
DO $$ DECLARE t text; r text; BEGIN
 FOREACH t IN ARRAY ARRAY['course_catalog','blueprint_revisions','chapter_sheet_sources'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC',t);
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
   IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I',t,r); END IF;
  END LOOP;
 END LOOP;
END $$;

-- Phase 5: structured exam metadata and full browsable syllabus outlines for the 8 core exams.
ALTER TABLE course_catalog ADD COLUMN IF NOT EXISTS exam_type text;
ALTER TABLE course_catalog ADD COLUMN IF NOT EXISTS authority text;
ALTER TABLE course_catalog ADD COLUMN IF NOT EXISTS format_summary text;
ALTER TABLE course_catalog ADD COLUMN IF NOT EXISTS marking_rule text;
ALTER TABLE course_catalog ADD COLUMN IF NOT EXISTS question_count integer;
ALTER TABLE course_catalog ADD COLUMN IF NOT EXISTS duration_minutes integer;
ALTER TABLE course_catalog ADD COLUMN IF NOT EXISTS syllabus jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Phase 6: profile phone number and rich CEE 1000-question dataset fields.
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS question_code text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS subject text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS subtopic text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS question_type text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS source_item text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS level text;
CREATE UNIQUE INDEX IF NOT EXISTS question_blueprint_code_unique ON questions(blueprint_id,question_code) WHERE question_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS question_subject_level_idx ON questions(blueprint_id,subject,level) WHERE subject IS NOT NULL;


-- Server-owned application model: browser roles never read questions or scores.
-- Hosted Supabase: dedicated runtime role is granted narrow DML, never auth schema
-- privileges or database-owner credentials. The role is provisioned separately.
DO $$ DECLARE t text; r text; BEGIN
 FOREACH t IN ARRAY ARRAY['users','sessions','auth_limits','blueprints','questions','attempts','bookmarks','entitlements','reports','audit_events','plans','orders','payment_events','study_settings','revision_items','sheet_imports','course_catalog','blueprint_revisions','chapter_sheet_sources'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC',t);
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
   IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I',t,r); END IF;
  END LOOP;
 END LOOP;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN REVOKE ALL ON SEQUENCE public.audit_events_id_seq FROM anon; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN REVOKE ALL ON SEQUENCE public.audit_events_id_seq FROM authenticated; END IF;
 REVOKE ALL ON SEQUENCE public.audit_events_id_seq FROM PUBLIC;
 IF to_regclass('auth.users') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='users_auth_user_id_fkey' AND conrelid='public.users'::regclass) THEN
  ALTER TABLE public.users ADD CONSTRAINT users_auth_user_id_fkey FOREIGN KEY(auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
 END IF;
END $$;
CREATE INDEX IF NOT EXISTS entitlement_user_expiry_idx ON entitlements(user_id,ends_at) WHERE NOT revoked;
CREATE INDEX IF NOT EXISTS attempts_user_mode_started_idx ON attempts(user_id,mode,started_at DESC);

-- The hosted app runs through this restricted group, not a database owner.
-- Plain local PostgreSQL CI can continue to use its disposable owner.
DO $$ DECLARE t text; BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='tests_mcq_runtime') THEN
  GRANT USAGE ON SCHEMA public TO tests_mcq_runtime;
  FOREACH t IN ARRAY ARRAY['users','sessions','auth_limits','blueprints','questions','attempts','bookmarks','entitlements','reports','audit_events','plans','orders','payment_events','study_settings','revision_items','sheet_imports','course_catalog','blueprint_revisions','chapter_sheet_sources'] LOOP
   EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.%I TO tests_mcq_runtime',t);
   IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=t AND policyname='server_runtime_only') THEN
    EXECUTE format('CREATE POLICY server_runtime_only ON public.%I TO tests_mcq_runtime USING (true) WITH CHECK (true)',t);
   END IF;
  END LOOP;
  GRANT USAGE,SELECT ON SEQUENCE public.audit_events_id_seq TO tests_mcq_runtime;
 END IF;
END $$;

-- Optional externally hosted profile image (validated by server API).
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS image_url text;
-- Preserve historical question references; live Sheet questions use deterministic UUIDs,
-- stored only on immutable owned attempt snapshots, not as cloned bank rows.
ALTER TABLE public.attempts ADD COLUMN IF NOT EXISTS original_attempt_id uuid REFERENCES public.attempts(id);
ALTER TABLE public.bookmarks DROP CONSTRAINT IF EXISTS bookmarks_question_id_fkey;
ALTER TABLE public.revision_items DROP CONSTRAINT IF EXISTS revision_items_question_id_fkey;
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_question_id_fkey;
CREATE TABLE IF NOT EXISTS public.mistake_dismissals (
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 question_id uuid NOT NULL,
 dismissed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,question_id)
);
CREATE TABLE IF NOT EXISTS public.daily_mcq_history (
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 day date NOT NULL,
 selected int NOT NULL CHECK(selected BETWEEN 0 AND 3),
 PRIMARY KEY(user_id,day)
);
ALTER TABLE public.mistake_dismissals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_mcq_history ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='tests_mcq_runtime') THEN
  EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.mistake_dismissals,public.daily_mcq_history TO tests_mcq_runtime';
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='mistake_dismissals' AND policyname='runtime_access') THEN
  EXECUTE 'CREATE POLICY runtime_access ON public.mistake_dismissals FOR ALL TO tests_mcq_runtime USING (true) WITH CHECK (true)'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='daily_mcq_history' AND policyname='runtime_access') THEN
  EXECUTE 'CREATE POLICY runtime_access ON public.daily_mcq_history FOR ALL TO tests_mcq_runtime USING (true) WITH CHECK (true)'; END IF;
 END IF;
END $$;
REVOKE ALL ON public.mistake_dismissals,public.daily_mcq_history FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
  EXECUTE 'REVOKE ALL ON public.mistake_dismissals,public.daily_mcq_history FROM anon';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
  EXECUTE 'REVOKE ALL ON public.mistake_dismissals,public.daily_mcq_history FROM authenticated';
 END IF;
END $$;
