import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody, createAssessmentSchema } from '@/lib/validation'
import { listAssessments, createAssessment } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'assessments-list')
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

    const assessments = await listAssessments(session.user.id)
    return NextResponse.json({ assessments })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to load assessments.')
  }
}

export async function POST(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'assessments-create')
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

    const parsed = await parseBody(req, createAssessmentSchema)
    if (parsed.error) return parsed.error

    const assessment = await createAssessment({
      user_id: session.user.id,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      subject: parsed.data.subject,
      grade: parsed.data.grade,
      total_points: 0,
      time_limit_minutes: parsed.data.time_limit_minutes ?? null,
      lesson_plan_id: parsed.data.lesson_plan_id ?? null,
      is_published: parsed.data.is_published ?? false,
    })

    if (!assessment) {
      return NextResponse.json({ error: 'Failed to create assessment', code: 'CREATE_FAILED' }, { status: 500 })
    }

    return NextResponse.json({ assessment }, { status: 201 })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to create assessment.')
  }
}
