import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody } from '@/lib/validation'
import { listUnits, createUnit } from '@/lib/db/units'

const createUnitSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().max(5000).nullable().optional(),
  subject: z.string().min(1).max(100),
  grade: z.string().min(1).max(100),
  total_days: z.number().int().min(1).max(365),
  objectives: z.string().max(10000).nullable().optional(),
  standards_alignment: z.string().max(10000).nullable().optional(),
}).strict()

export async function GET(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'units-list')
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

    const units = await listUnits(session.user.id)
    return NextResponse.json({ units })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to load unit plans.')
  }
}

export async function POST(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'units-create')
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

    const parsed = await parseBody(req, createUnitSchema)
    if (parsed.error) return parsed.error

    const unit = await createUnit({
      ...parsed.data,
      user_id: session.user.id,
      description: parsed.data.description ?? null,
      objectives: parsed.data.objectives ?? null,
      standards_alignment: parsed.data.standards_alignment ?? null,
    })

    if (!unit) {
      return NextResponse.json(
        { error: 'Failed to create unit plan', code: 'CREATE_FAILED' },
        { status: 500 }
      )
    }

    return NextResponse.json({ unit }, { status: 201 })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to create unit plan.')
  }
}
