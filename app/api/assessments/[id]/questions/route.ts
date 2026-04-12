import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody, addQuestionSchema, updateQuestionSchema, reorderQuestionsSchema } from '@/lib/validation'
import {
  getAssessment,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  reorderQuestions,
  updateAssessment,
  getAssessmentWithQuestions,
} from '@/lib/db'

/** Recalculate total_points from all questions and persist */
async function recalcTotalPoints(userId: string, assessmentId: string) {
  const full = await getAssessmentWithQuestions(userId, assessmentId)
  if (!full) return
  const total = full.assessment_questions.reduce((sum, q) => sum + q.points, 0)
  await updateAssessment(userId, assessmentId, { total_points: total })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'question-add')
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

    const parsed = await parseBody(req, addQuestionSchema)
    if (parsed.error) return parsed.error

    const question = await addQuestion({
      assessment_id: assessmentId,
      question_type: parsed.data.question_type,
      question_text: parsed.data.question_text,
      options: parsed.data.options ?? null,
      correct_answer: parsed.data.correct_answer ?? null,
      points: parsed.data.points ?? 1,
      sequence_order: parsed.data.sequence_order ?? 0,
      explanation: parsed.data.explanation ?? null,
    })

    if (!question) {
      return NextResponse.json({ error: 'Failed to add question', code: 'CREATE_FAILED' }, { status: 500 })
    }

    // Recalc total points
    await recalcTotalPoints(session.user.id, assessmentId)

    return NextResponse.json({ question }, { status: 201 })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to add question.')
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'question-update')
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

    // Check if this is a reorder request
    let raw: unknown
    try {
      raw = await req.clone().json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    if (raw && typeof raw === 'object' && 'questionIds' in raw) {
      // Reorder flow
      const parsed = await parseBody(req, reorderQuestionsSchema)
      if (parsed.error) return parsed.error

      const success = await reorderQuestions(assessmentId, parsed.data.questionIds)
      if (!success) {
        return NextResponse.json({ error: 'Failed to reorder questions', code: 'REORDER_FAILED' }, { status: 500 })
      }
      return NextResponse.json({ success: true })
    }

    // Single question update — requires questionId in body
    const updateRaw = raw as Record<string, unknown>
    const questionId = updateRaw.questionId
    if (!questionId || typeof questionId !== 'string') {
      return NextResponse.json({ error: 'questionId is required', code: 'VALIDATION_ERROR' }, { status: 400 })
    }

    // Strip questionId before validation
    const { questionId: _qId, ...rest } = updateRaw
    void _qId

    const result = updateQuestionSchema.safeParse(rest)
    if (!result.success) {
      const messages = result.error.issues.map(e => `${e.path.join('.')}: ${e.message}`).join('; ')
      return NextResponse.json({ error: `Validation failed: ${messages}` }, { status: 400 })
    }

    const updated = await updateQuestion(questionId, result.data)
    if (!updated) {
      return NextResponse.json({ error: 'Question not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    // Recalc total points if points changed
    if (result.data.points !== undefined) {
      await recalcTotalPoints(session.user.id, assessmentId)
    }

    return NextResponse.json({ question: updated })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to update question.')
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'question-delete')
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

    const { id: assessmentId } = await params

    // Verify ownership
    const assessment = await getAssessment(session.user.id, assessmentId)
    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    const url = new URL(req.url)
    const questionId = url.searchParams.get('questionId')
    if (!questionId) {
      return NextResponse.json({ error: 'questionId query param is required', code: 'VALIDATION_ERROR' }, { status: 400 })
    }

    const deleted = await deleteQuestion(questionId)
    if (!deleted) {
      return NextResponse.json({ error: 'Question not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    // Recalc total points
    await recalcTotalPoints(session.user.id, assessmentId)

    return NextResponse.json({ success: true })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to delete question.')
  }
}
