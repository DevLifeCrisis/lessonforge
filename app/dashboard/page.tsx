import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getUserProfile, listLessonPlans } from '@/lib/storage'
import { supabaseAdmin } from '@/lib/supabase'
import DashboardClient from './DashboardClient'

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const [profile, recentPlans, supaUser] = await Promise.all([
    getUserProfile(session.user.id),
    listLessonPlans(session.user.id),
    supabaseAdmin.auth.admin.getUserById(session.user.id),
  ])

  const emailVerified = Boolean(supaUser.data?.user?.email_confirmed_at)

  // Check onboarding status from user metadata
  const userMeta = supaUser.data?.user?.user_metadata as Record<string, unknown> | undefined
  const onboardingCompleted = Boolean(userMeta?.onboardingCompleted)

  return (
    <DashboardClient
      user={session.user}
      profile={profile}
      recentPlans={recentPlans.slice(0, 6)}
      totalPlans={recentPlans.length}
      emailVerified={emailVerified}
      onboardingCompleted={onboardingCompleted}
    />
  )
}
