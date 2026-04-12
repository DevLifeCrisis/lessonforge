import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { getAssessmentWithQuestions } from '@/lib/db'
import type { DbAssessmentQuestion } from '@/lib/db'
import React from 'react'
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from '@react-pdf/renderer'

const VIOLET = '#7c3aed'
const WHITE = '#ffffff'
const DARK = '#1e1b4b'
const GRAY = '#64748b'
const BORDER = '#e2e8f0'

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 11,
    color: DARK,
    paddingTop: 40,
    paddingBottom: 50,
    paddingHorizontal: 40,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Helvetica-Bold',
    color: VIOLET,
    marginBottom: 6,
  },
  meta: {
    fontSize: 10,
    color: GRAY,
    marginBottom: 4,
  },
  separator: {
    borderBottomWidth: 2,
    borderBottomColor: VIOLET,
    marginBottom: 16,
  },
  questionBlock: {
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  questionNum: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: DARK,
  },
  questionPoints: {
    fontSize: 10,
    color: GRAY,
  },
  questionText: {
    fontSize: 11,
    color: '#334155',
    lineHeight: 1.5,
    marginBottom: 6,
  },
  optionRow: {
    flexDirection: 'row',
    marginBottom: 3,
    paddingLeft: 12,
  },
  optionLabel: {
    width: 18,
    fontSize: 10,
    color: GRAY,
  },
  optionText: {
    fontSize: 10,
    color: '#334155',
    flex: 1,
  },
  answerLine: {
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    height: 20,
    marginTop: 4,
    marginLeft: 12,
  },
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 40,
    right: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 8,
  },
  footerText: {
    fontSize: 9,
    color: GRAY,
  },
  footerBrand: {
    fontSize: 9,
    color: VIOLET,
    fontFamily: 'Helvetica-Bold',
  },
})

function renderQuestion(q: DbAssessmentQuestion, index: number) {
  const label = String.fromCharCode(65) // A
  const children = [
    React.createElement(View, { key: 'hdr', style: styles.questionHeader }, [
      React.createElement(Text, { key: 'num', style: styles.questionNum }, `${index + 1}.`),
      React.createElement(Text, { key: 'pts', style: styles.questionPoints }, `${q.points} pt${q.points !== 1 ? 's' : ''}`),
    ]),
    React.createElement(Text, { key: 'text', style: styles.questionText }, q.question_text),
  ]

  if (q.question_type === 'multiple_choice' && Array.isArray(q.options)) {
    q.options.forEach((opt, oi) => {
      children.push(
        React.createElement(View, { key: `opt-${oi}`, style: styles.optionRow }, [
          React.createElement(Text, { key: 'l', style: styles.optionLabel }, `${String.fromCharCode(label.charCodeAt(0) + oi)}.`),
          React.createElement(Text, { key: 't', style: styles.optionText }, opt.text),
        ])
      )
    })
  } else if (q.question_type === 'true_false') {
    children.push(
      React.createElement(View, { key: 'tf-t', style: styles.optionRow }, [
        React.createElement(Text, { key: 'l', style: styles.optionLabel }, 'A.'),
        React.createElement(Text, { key: 't', style: styles.optionText }, 'True'),
      ]),
      React.createElement(View, { key: 'tf-f', style: styles.optionRow }, [
        React.createElement(Text, { key: 'l', style: styles.optionLabel }, 'B.'),
        React.createElement(Text, { key: 't', style: styles.optionText }, 'False'),
      ])
    )
  } else if (q.question_type === 'short_answer') {
    children.push(
      React.createElement(View, { key: 'line', style: styles.answerLine })
    )
  }

  return React.createElement(View, { key: `q-${index}`, style: styles.questionBlock }, children)
}

function buildAssessmentPdf(
  title: string,
  subject: string,
  grade: string,
  totalPoints: number,
  timeLimitMinutes: number | null,
  questions: DbAssessmentQuestion[]
) {
  const metaParts = [subject, grade, `${totalPoints} points`]
  if (timeLimitMinutes) metaParts.push(`${timeLimitMinutes} min`)
  const metaStr = metaParts.join(' | ')

  const questionElements = questions.map((q, i) => renderQuestion(q, i))

  const page = React.createElement(
    Page,
    { size: 'A4', style: styles.page, wrap: true },
    [
      React.createElement(View, { key: 'hdr', style: styles.header }, [
        React.createElement(Text, { key: 'title', style: styles.title }, title),
        React.createElement(Text, { key: 'meta', style: styles.meta }, metaStr),
      ]),
      React.createElement(View, { key: 'sep', style: styles.separator }),
      ...questionElements,
      React.createElement(View, { key: 'footer', style: styles.footer }, [
        React.createElement(Text, { key: 'brand', style: styles.footerBrand }, 'LessonDeck'),
        React.createElement(Text, { key: 'page', style: styles.footerText }, 'Assessment'),
      ]),
    ]
  )

  return React.createElement(Document, null, page)
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const identifier = getRequestIdentifier(req, 'assessment-export')
    const rl = await rateLimit(identifier, { limit: 20, windowMs: 60 * 1000 })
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
    const assessment = await getAssessmentWithQuestions(session.user.id, id)
    if (!assessment) {
      return NextResponse.json({ error: 'Not found', code: 'NOT_FOUND' }, { status: 404 })
    }

    const doc = buildAssessmentPdf(
      assessment.title,
      assessment.subject,
      assessment.grade,
      assessment.total_points,
      assessment.time_limit_minutes,
      assessment.assessment_questions
    )

    const nodeBuffer = await renderToBuffer(doc)
    const buffer = new Uint8Array(nodeBuffer).buffer
    const filename = `Assessment-${assessment.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': nodeBuffer.length.toString(),
      },
    })
  } catch (err) {
    return safeErrorResponse(err, 'Assessment PDF export failed. Please try again.')
  }
}
