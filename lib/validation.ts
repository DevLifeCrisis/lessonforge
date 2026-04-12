import { z, ZodSchema } from 'zod'
import { NextResponse } from 'next/server'

export interface ParseResult<T> {
  success: true
  data: T
}

export interface ParseError {
  success: false
  response: NextResponse
}

/**
 * Parse and validate a JSON request body against a Zod schema.
 * Returns a discriminated union: { success: true, data } or { success: false, response }.
 */
export async function parseBody<T>(
  req: Request,
  schema: ZodSchema<T>
): Promise<ParseResult<T> | ParseError> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Invalid JSON body', code: 'INVALID_JSON' },
        { status: 400 }
      ),
    }
  }

  const result = schema.safeParse(raw)
  if (!result.success) {
    const firstIssue = result.error.issues[0]
    return {
      success: false,
      response: NextResponse.json(
        {
          error: firstIssue?.message || 'Validation failed',
          code: 'VALIDATION_ERROR',
        },
        { status: 400 }
      ),
    }
  }

  return { success: true, data: result.data }
}

// Re-export z for convenience
export { z }
