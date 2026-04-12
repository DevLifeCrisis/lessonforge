import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody } from '@/lib/validation'
import { getUnit, updateUnit, deleteUnit } from '@/lib/db/units'
import { getLessonById } from '@/lib/db/lessons'

const updateUnitSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().max(5000).nullable().optional(),
  subject: z.string().max(100).optional(),
  grade: z.string().max(100).optional(),
  total_days: z.number().int().min(1).max(365).optional(),
  objectives: z.string().max(10000).nullable().optional(),
  standards_alignment: z.string().max(10000).nullable().optional(),
}).strict()

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'unit-get')
    const rl = await rateLimit(identifier, { limit: 60, windowMs: 60 * 1000 })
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

    const { id } = await params
    const unit = await getUnit(session.user.id, id)
    if (!unit) {
      return NextResponse.json({ error: 'Not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    // Hydrate lesson details for each unit_plan_lesson
    const lessonDetails = await Promise.all(
      unit.lessons.map(async (ul) => {
        const lesson = await getLessonById(session.user.id, ul.lesson_plan_id)
        return {
          ...ul,
          lesson,
        }
      })
    )

    return NextResponse.json({ unit: { ...unit, lessons: lessonDetails } })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to load unit plan.')
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'unit-update')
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

    const parsed = await parseBody(req, updateUnitSchema)
    if (parsed.error) return parsed.error

    const { id } = await params
    const updated = await updateUnit(session.user.id, id, parsed.data)
    if (!updated) {
      return NextResponse.json({ error: 'Not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    return NextResponse.json({ unit: updated })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to update unit plan.')
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'unit-delete')
    const rl = await rateLimit(identifier, { limit: 20, windowMs: 60 * 1000 })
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

    const { id } = await params
    const deleted = await deleteUnit(session.user.id, id)
    if (!deleted) {
      return NextResponse.json({ error: 'Not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to delete unit plan.')
  }
}
