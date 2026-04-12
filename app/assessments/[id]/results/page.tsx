import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getAssessmentWithQuestions, getResultsForAssessment, getAssessmentStats } from '@/lib/db'
import { notFound } from 'next/navigation'
import ResultsClient from './ResultsClient'

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const { id } = await params
  const assessment = await getAssessmentWithQuestions(session.user.id, id)
  if (!assessment) notFound()

  const results = await getResultsForAssessment(id)

  // Build question text map
  const questionMap = new Map<string, string>()
  for (const q of assessment.assessment_questions) {
    questionMap.set(q.id, q.question_text)
  }

  const stats = await getAssessmentStats(id, questionMap)

  return (
    <ResultsClient
      assessment={assessment}
      results={results}
      stats={stats}
    />
  )
}
