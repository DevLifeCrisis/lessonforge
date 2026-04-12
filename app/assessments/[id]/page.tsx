import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getAssessmentWithQuestions } from '@/lib/db'
import { notFound } from 'next/navigation'
import AssessmentDetailClient from './AssessmentDetailClient'

export default async function AssessmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const { id } = await params
  const assessment = await getAssessmentWithQuestions(session.user.id, id)
  if (!assessment) notFound()

  return <AssessmentDetailClient assessment={assessment} />
}
