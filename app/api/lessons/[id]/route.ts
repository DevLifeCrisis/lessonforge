import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getLessonPlan, updateLessonPlan, deleteLessonPlan } from '@/lib/storage'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody, lessonPutSchema } from '@/lib/validation'
import { sanitizeContent } from '@/lib/sanitize'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'lesson-get')
    const rl = await rateLimit(identifier, { limit: 60, windowMs: 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const plan = await getLessonPlan(session.user.id, id)
    if (!plan) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    return NextResponse.json({ plan })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to load lesson plan.')
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'lesson-put')
    const rl = await rateLimit(identifier, { limit: 30, windowMs: 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const parsed = await parseBody(req, lessonPutSchema)
    if (parsed.error) return parsed.error

    const updates = parsed.data

    // Sanitize htmlContent if present
    if (updates.htmlContent) {
      updates.htmlContent = sanitizeContent(updates.htmlContent)
    }

    const { id } = await params
    const updated = await updateLessonPlan(session.user.id, id, updates)
    return NextResponse.json({ plan: updated })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to update lesson plan.')
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'lesson-delete')
    const rl = await rateLimit(identifier, { limit: 30, windowMs: 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    await deleteLessonPlan(session.user.id, id)
    return NextResponse.json({ success: true })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to delete lesson plan.')
  }
}
