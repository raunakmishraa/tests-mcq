import { z } from 'zod';
import { courses } from './courses';

export const EXAM_TARGET_OPTIONS = courses.map(c => ({
  id: c.id,
  shortName: c.shortName,
  name: c.name,
  category: c.category,
  status: c.status,
})) as ReadonlyArray<{
  id: string;
  shortName: string;
  name: string;
  category: string;
  status: string;
}>;

export const EXAM_TARGET_VALUES = EXAM_TARGET_OPTIONS.map(c => c.shortName) as [string, ...string[]];

export const LEGACY_GOAL_VALUES = [
  'MBBS',
  'BDS',
  'BSc Nursing',
  'BSc Midwifery',
  'BASLP',
  'B Perfusion Technology',
] as const;

export const ALLOWED_GOAL_VALUES = [
  ...EXAM_TARGET_OPTIONS.map(c => c.shortName),
  ...EXAM_TARGET_OPTIONS.map(c => c.name),
  ...LEGACY_GOAL_VALUES,
] as const;

export const phoneSchema = z
  .string()
  .trim()
  .max(30, 'Phone number is too long')
  .refine(
    v => v === '' || /^\+?[0-9][0-9\s\-()]{5,24}$/.test(v),
    'Enter a valid phone number (e.g. +977 9800000000)'
  );

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  phone: phoneSchema.optional().transform(v => (v ? v : null)),
  imageUrl: z.string().trim().max(2048).nullable().optional(),
  goal: z.string().trim().min(2).max(80).refine(
    v => (ALLOWED_GOAL_VALUES as readonly string[]).includes(v),
    'Select a valid target exam program'
  ),
});

export function normalizeExamGoal(goal: string | null | undefined): string {
  if (!goal) return EXAM_TARGET_OPTIONS[0].shortName;
  const match = EXAM_TARGET_OPTIONS.find(
    c => c.shortName === goal || c.name === goal || c.id === goal
  );
  if (match) return match.shortName;
  if ((LEGACY_GOAL_VALUES as readonly string[]).includes(goal)) return 'CEE-UG';
  return goal;
}

export type ToughnessLevel = 'Basic' | 'Standard' | 'Advanced';

export const LEVEL_TO_DIFFICULTY: Record<ToughnessLevel, 'easy' | 'medium' | 'hard'> = {
  Basic: 'easy',
  Standard: 'medium',
  Advanced: 'hard',
};

export const DIFFICULTY_TO_LEVEL: Record<'easy' | 'medium' | 'hard', ToughnessLevel> = {
  easy: 'Basic',
  medium: 'Standard',
  hard: 'Advanced',
};

export function normalizeLevel(raw: string | undefined | null): ToughnessLevel {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'basic' || v === 'easy') return 'Basic';
  if (v === 'advanced' || v === 'hard') return 'Advanced';
  return 'Standard';
}

export function normalizeDifficulty(raw: string | undefined | null): 'easy' | 'medium' | 'hard' {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'easy' || v === 'basic') return 'easy';
  if (v === 'hard' || v === 'advanced') return 'hard';
  return 'medium';
}

const SUBJECT_TOPIC_MAP: Record<string, string> = {
  // Physics
  'physics::electricity': 'current',
  'physics::electromagnetism': 'current',
  'physics::induction': 'current',
  'physics::magnetism': 'current',
  'physics::superconductivity': 'current',
  'physics::electrostatics': 'electrostatics',
  'physics::heat and gases': 'heat',
  'physics::thermodynamics': 'heat',
  'physics::radiation': 'heat',
  'physics::work and rotation': 'mechanics',
  'physics::kinematics': 'mechanics',
  'physics::dynamics': 'mechanics',
  'physics::gravity and fluids': 'mechanics',
  'physics::oscillations and waves': 'waves',
  'physics::waves': 'waves',
  'physics::optics': 'waves',
  'physics::optical instruments': 'waves',
  'physics::electronics': 'modern',
  'physics::modern physics': 'modern',
  'physics::nuclear physics': 'modern',
  'physics::semiconductors': 'modern',

  // Chemistry
  'chemistry::solutions': 'physical-chemistry',
  'chemistry::acids and equilibria': 'physical-chemistry',
  'chemistry::energetics': 'physical-chemistry',
  'chemistry::atomic calculations': 'physical-chemistry',
  'chemistry::electrochemistry': 'physical-chemistry',
  'chemistry::atomic structure': 'physical-chemistry',
  'chemistry::mole concept': 'physical-chemistry',
  'chemistry::gases and kinetics': 'physical-chemistry',
  'chemistry::physical chemistry': 'physical-chemistry',
  'chemistry::kinetics': 'physical-chemistry',
  'chemistry::bonding and shape': 'inorganic',
  'chemistry::periodic properties': 'inorganic',
  'chemistry::common compounds': 'inorganic',
  'chemistry::industrial inorganic chemistry': 'inorganic',
  'chemistry::inorganic chemistry': 'inorganic',
  'chemistry::organic reactions': 'organic',
  'chemistry::organic structure': 'organic',
  'chemistry::organic chemistry': 'organic',
  'chemistry::biomolecules': 'organic',
  'chemistry::polymers': 'applied-chemistry',
  'chemistry::organic identification': 'analytic',

  // Botany
  'botany::plant water relations': 'plant-physiology',
  'botany::carbon metabolism': 'plant-physiology',
  'botany::mineral nutrition': 'plant-physiology',
  'botany::growth regulators': 'plant-physiology',
  'botany::plant diversity': 'biodiversity',
  'botany::algae and fungi': 'biodiversity',
  'botany::viruses': 'biodiversity',
  'botany::microbial growth': 'biodiversity',
  'botany::flowering plants': 'biodiversity',
  'botany::morphology': 'biodiversity',
  'botany::fruits': 'biodiversity',
  'botany::ecology': 'ecology',
  'botany::nitrogen cycle': 'ecology',
  'botany::cell biology': 'cell',
  'botany::cell division': 'cell',
  'botany::chromosome structure': 'cell',
  'botany::molecular genetics': 'genetics',
  'botany::inheritance': 'genetics',
  'botany::plant anatomy': 'plant-anatomy',
  'botany::reproduction': 'development',
  'botany::plant biotechnology': 'applied-botany',

  // Zoology
  'zoology::evolution': 'evolution',
  'zoology::animal classification': 'animal-diversity',
  'zoology::vertebrates': 'animal-diversity',
  'zoology::tissues': 'tissues',
  'zoology::earthworm anatomy': 'selected-animals',
  'zoology::malaria life cycle': 'selected-animals',
  'zoology::sensory organs': 'human-physiology',
  'zoology::reproductive physiology': 'human-physiology',
  'zoology::renal physiology': 'human-physiology',
  'zoology::cardiac conduction': 'human-physiology',
  'zoology::breathing': 'human-physiology',
  'zoology::muscle physiology': 'human-physiology',
  'zoology::embryology': 'human-physiology',
  'zoology::digestion': 'human-physiology',
  'zoology::endocrinology': 'human-physiology',
  'zoology::nervous system': 'human-physiology',
  'zoology::blood and immunity': 'immunity',
  'zoology::inheritance': 'human-physiology',

  // MAT
  'mat::verbal reasoning': 'verbal',
  'mat::numerical reasoning': 'numerical',
  'mat::logical reasoning': 'logical',
  'mat::spatial reasoning': 'spatial',
};

const SUBJECT_DEFAULT_TOPIC: Record<string, string> = {
  physics: 'mechanics',
  chemistry: 'physical-chemistry',
  botany: 'cell',
  zoology: 'human-physiology',
  mat: 'verbal',
};

export function mapCeeSubjectTopic(subject?: string | null, subtopic?: string | null): string {
  const s = String(subject ?? '').trim().toLowerCase();
  const t = String(subtopic ?? '').trim().toLowerCase();
  const exact = SUBJECT_TOPIC_MAP[`${s}::${t}`];
  if (exact) return exact;
  if (t && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(t)) return t;
  return SUBJECT_DEFAULT_TOPIC[s] ?? 'mechanics';
}

export function isCeeHeaderSet(headers: string[]): boolean {
  const normalized = headers.map(h => h.trim().toLowerCase().replace(/[ -]+/g, '_'));
  return (
    normalized.includes('subject') &&
    (normalized.includes('question') || normalized.includes('stem')) &&
    normalized.includes('option_a') &&
    (normalized.includes('key') || normalized.includes('correct_option'))
  );
}
