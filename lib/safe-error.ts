import { NextResponse } from 'next/server'

/**
 * Return a generic error response that never leaks internal details.
 * The real error is logged server-side for debugging.
 */
export function safeErrorResponse(
  err: unknown,
  fallbackMessage = 'An internal error occurred. Please try again later.',
  status = 500,
) {
  const error = err instanceof Error ? err : new Error(String(err))
  console.error(`[safe-error] ${error.message}`, error.stack)
  return NextResponse.json({ error: fallbackMessage }, { status })
}
