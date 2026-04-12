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
