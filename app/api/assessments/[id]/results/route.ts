import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody, recordResultSchema } from '@/lib/validation'
import {
  getAssessment,
  getAssessmentWithQuestions,
  getResultsForAssessment,
  getAssessmentStats,
  recordResult,
} from '@/lib/db'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'results-get')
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

    const { id: assessmentId } = await params

    // Verify ownership
    const assessment = await getAssessmentWithQuestions(session.user.id, assessmentId)
    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    const results = await getResultsForAssessment(assessmentId)

    // Build question text map for stats
    const questionMap = new Map<string, string>()
    for (const q of assessment.assessment_questions) {
      questionMap.set(q.id, q.question_text)
    }

    const stats = await getAssessmentStats(assessmentId, questionMap)

    return NextResponse.json({ results, stats })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to load results.')
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'results-record')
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

    const { id: assessmentId } = await params

    // Verify ownership
    const assessment = await getAssessment(session.user.id, assessmentId)
    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    const parsed = await parseBody(req, recordResultSchema)
    if (parsed.error) return parsed.error

    const result = await recordResult({
      assessment_id: assessmentId,
      student_name: parsed.data.student_name,
      score: parsed.data.score,
      total_points: parsed.data.total_points,
      time_taken_minutes: parsed.data.time_taken_minutes ?? null,
      answers: parsed.data.answers ?? null,
    })

    if (!result) {
      return NextResponse.json({ error: 'Failed to record result', code: 'CREATE_FAILED' }, { status: 500 })
    }

    return NextResponse.json({ result }, { status: 201 })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to record result.')
  }
}
