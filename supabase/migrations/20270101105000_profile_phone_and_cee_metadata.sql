-- Additive Phase 6 migration: profile phone number and CEE 1000-question metadata columns.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS question_code text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS subject text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS subtopic text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS question_type text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS source_item text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS level text;
CREATE UNIQUE INDEX IF NOT EXISTS question_blueprint_code_unique
  ON public.questions(blueprint_id, question_code)
  WHERE question_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS question_subject_level_idx
  ON public.questions(blueprint_id, subject, level)
  WHERE subject IS NOT NULL;
