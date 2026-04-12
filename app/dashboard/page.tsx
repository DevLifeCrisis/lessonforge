import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getUserProfile, listLessonPlans } from '@/lib/storage'
import { getLessonsByDateRange } from '@/lib/db/lessons'
import { supabaseAdmin } from '@/lib/supabase'
import DashboardClient from './DashboardClient'

function getWeekRange(): { start: string; end: string } {
  const now = new Date()
  const dayOfWeek = now.getDay()
  const start = new Date(now)
  start.setDate(now.getDate() - dayOfWeek)
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  const fmt = (d: Date) => d.toISOString().split('T')[0]
  return { start: fmt(start), end: fmt(end) }
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const weekRange = getWeekRange()

  const [profile, recentPlans, supaUser, thisWeekLessons] = await Promise.all([
    getUserProfile(session.user.id),
    listLessonPlans(session.user.id),
    supabaseAdmin.auth.admin.getUserById(session.user.id),
    getLessonsByDateRange(session.user.id, weekRange.start, weekRange.end),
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
      thisWeekLessons={thisWeekLessons}
    />
  )
}
