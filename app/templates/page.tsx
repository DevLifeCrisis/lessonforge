import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { listTemplates } from '@/lib/db/templates'
import TemplatesClient from './TemplatesClient'

export default async function TemplatesPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const templates = await listTemplates()

  return (
    <TemplatesClient
      templates={templates}
      userSubscriptionStatus={session.user.subscriptionStatus}
    />
  )
}
