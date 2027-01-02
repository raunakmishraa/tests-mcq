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
