import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody } from '@/lib/validation'
import { updateLesson } from '@/lib/db/lessons'

const scheduleSchema = z.object({
  lessonId: z.string().uuid(),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD format').nullable(),
}).strict()

export async function PATCH(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'lesson-schedule')
    const rl = await rateLimit(identifier, { limit: 30, windowMs: 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 })
    }

    const parsed = await parseBody(req, scheduleSchema)
    if (parsed.error) return parsed.error

    const { lessonId, scheduledDate } = parsed.data

    const updated = await updateLesson(session.user.id, lessonId, {
      scheduled_date: scheduledDate,
    })

    if (!updated) {
      return NextResponse.json(
        { error: 'Lesson not found or not owned by user', code: 'NOT_FOUND' },
        { status: 404 }
      )
    }

    return NextResponse.json({ lesson: updated })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to schedule lesson.')
  }
}
