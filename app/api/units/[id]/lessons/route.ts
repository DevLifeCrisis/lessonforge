import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody } from '@/lib/validation'
import { getUnit, addLessonToUnit, removeLessonFromUnit, reorderLessons } from '@/lib/db/units'

const addLessonSchema = z.object({
  lesson_plan_id: z.string().uuid(),
  day_number: z.number().int().min(1),
  sequence_order: z.number().int().min(0),
}).strict()

const removeLessonSchema = z.object({
  unit_plan_lesson_id: z.string().uuid(),
}).strict()

const reorderSchema = z.object({
  updates: z.array(z.object({
    id: z.string().uuid(),
    day_number: z.number().int().min(1),
    sequence_order: z.number().int().min(0),
  })),
}).strict()

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'unit-add-lesson')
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

    const { id } = await params

    // Verify unit belongs to user
    const unit = await getUnit(session.user.id, id)
    if (!unit) {
      return NextResponse.json({ error: 'Unit not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    const parsed = await parseBody(req, addLessonSchema)
    if (parsed.error) return parsed.error

    const result = await addLessonToUnit(
      id,
      parsed.data.lesson_plan_id,
      parsed.data.day_number,
      parsed.data.sequence_order
    )

    if (!result) {
      return NextResponse.json(
        { error: 'Failed to add lesson to unit', code: 'ADD_FAILED' },
        { status: 500 }
      )
    }

    return NextResponse.json({ lesson: result }, { status: 201 })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to add lesson to unit.')
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'unit-remove-lesson')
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

    const { id } = await params

    // Verify unit belongs to user
    const unit = await getUnit(session.user.id, id)
    if (!unit) {
      return NextResponse.json({ error: 'Unit not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    const parsed = await parseBody(req, removeLessonSchema)
    if (parsed.error) return parsed.error

    const removed = await removeLessonFromUnit(parsed.data.unit_plan_lesson_id)
    if (!removed) {
      return NextResponse.json(
        { error: 'Failed to remove lesson from unit', code: 'REMOVE_FAILED' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to remove lesson from unit.')
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'unit-reorder-lessons')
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

    const { id } = await params

    // Verify unit belongs to user
    const unit = await getUnit(session.user.id, id)
    if (!unit) {
      return NextResponse.json({ error: 'Unit not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    const parsed = await parseBody(req, reorderSchema)
    if (parsed.error) return parsed.error

    const reordered = await reorderLessons(id, parsed.data.updates)
    if (!reordered) {
      return NextResponse.json(
        { error: 'Failed to reorder lessons', code: 'REORDER_FAILED' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to reorder lessons.')
  }
}
