import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import CreateAssessmentClient from './CreateAssessmentClient'

export default async function CreateAssessmentPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  return <CreateAssessmentClient />
}
