import { z, type ZodSchema } from 'zod'
import { NextResponse } from 'next/server'

/**
 * Parse and validate a JSON request body against a Zod schema.
 * Returns either { data } on success or { error: NextResponse } on failure.
 */
export async function parseBody<T>(
  req: Request,
  schema: ZodSchema<T>,
): Promise<{ data: T; error?: never } | { data?: never; error: NextResponse }> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    return {
      error: NextResponse.json(
        { error: 'Invalid JSON body' },
        { status: 400 },
      ),
    }
  }

  const result = schema.safeParse(raw)
  if (!result.success) {
    const messages = result.error.issues.map((e: z.ZodIssue) => `${e.path.join('.')}: ${e.message}`).join('; ')
    return {
      error: NextResponse.json(
        { error: `Validation failed: ${messages}` },
        { status: 400 },
      ),
    }
  }

  return { data: result.data }
}

// ── Shared schemas ──────────────────────────────────────

export const signupSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(100),
  referralCode: z.string().max(20).optional(),
})

export const adminActivateSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(['active', 'inactive', 'trial']),
}).strict()

// ── Assessment schemas ─────────────────────────────────

const mcOptionSchema = z.object({
  text: z.string().min(1).max(1000),
  isCorrect: z.boolean(),
})

export const createAssessmentSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().max(5000).optional(),
  subject: z.string().min(1).max(100),
  grade: z.string().min(1).max(100),
  time_limit_minutes: z.number().int().min(1).max(600).nullable().optional(),
  lesson_plan_id: z.string().uuid().nullable().optional(),
  is_published: z.boolean().optional(),
}).strict()

export const updateAssessmentSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().max(5000).optional(),
  subject: z.string().min(1).max(100).optional(),
  grade: z.string().min(1).max(100).optional(),
  total_points: z.number().int().min(0).optional(),
  time_limit_minutes: z.number().int().min(1).max(600).nullable().optional(),
  is_published: z.boolean().optional(),
  lesson_plan_id: z.string().uuid().nullable().optional(),
}).strict()

export const questionTypeSchema = z.enum(['multiple_choice', 'true_false', 'short_answer', 'matching'])

export const addQuestionSchema = z.object({
  question_type: questionTypeSchema,
  question_text: z.string().min(1).max(5000),
  options: z.array(mcOptionSchema).max(10).nullable().optional(),
  correct_answer: z.string().max(5000).nullable().optional(),
  points: z.number().int().min(0).max(1000).optional(),
  sequence_order: z.number().int().min(0).optional(),
  explanation: z.string().max(5000).nullable().optional(),
}).strict()

export const updateQuestionSchema = z.object({
  question_type: questionTypeSchema.optional(),
  question_text: z.string().min(1).max(5000).optional(),
  options: z.array(mcOptionSchema).max(10).nullable().optional(),
  correct_answer: z.string().max(5000).nullable().optional(),
  points: z.number().int().min(0).max(1000).optional(),
  sequence_order: z.number().int().min(0).optional(),
  explanation: z.string().max(5000).nullable().optional(),
}).strict()

export const reorderQuestionsSchema = z.object({
  questionIds: z.array(z.string().uuid()).min(1).max(200),
}).strict()

export const recordResultSchema = z.object({
  student_name: z.string().min(1).max(200),
  score: z.number().int().min(0),
  total_points: z.number().int().min(0),
  time_taken_minutes: z.number().int().min(0).nullable().optional(),
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    answer: z.string().max(5000),
    isCorrect: z.boolean(),
    points: z.number().int().min(0),
  })).nullable().optional(),
}).strict()

export const lessonPutSchema = z.object({
  title: z.string().max(500).optional(),
  grade: z.string().max(100).optional(),
  subject: z.string().max(100).optional(),
  standardsState: z.string().max(100).optional(),
  topic: z.string().max(500).optional(),
  objectives: z.string().max(10000).optional(),
  materials: z.string().max(10000).optional(),
  activities: z.string().max(10000).optional(),
  assessment: z.string().max(10000).optional(),
  differentiation: z.string().max(10000).optional(),
  duration: z.string().max(100).optional(),
  htmlContent: z.string().max(100000).optional(),
}).strict()
