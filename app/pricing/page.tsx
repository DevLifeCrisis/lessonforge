import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getUserProfile } from '@/lib/storage'
import PricingClient from './PricingClient'

export const metadata = {
  title: 'Pricing — LessonDeck',
  description: 'Choose the plan that fits your classroom needs.',
}

export default async function PricingPage() {
  const session = await getServerSession(authOptions)
  let currentPlan: string | null = null

  if (session?.user?.id) {
    const profile = await getUserProfile(session.user.id)
    if (profile?.subscriptionStatus === 'active' && profile.subscriptionPlan) {
      currentPlan = profile.subscriptionPlan
    }
  }

  return (
    <PricingClient
      isAuthenticated={!!session}
      currentPlan={currentPlan}
    />
  )
}
