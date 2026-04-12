import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { listAssessments } from '@/lib/db'
import AssessmentsClient from './AssessmentsClient'

export default async function AssessmentsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const assessments = await listAssessments(session.user.id)

  return <AssessmentsClient assessments={assessments} />
}
