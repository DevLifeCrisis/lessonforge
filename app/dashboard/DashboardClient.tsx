'use client'

import FallbackImage from '@/components/FallbackImage'
import Link from 'next/link'
import { Plus, BookOpen, TrendingUp, Clock, Sparkles, Library, Gift, Calendar } from 'lucide-react'
import UsageMeter from '@/components/UsageMeter'
import OnboardingModal from '@/components/OnboardingModal'
import LessonPlanCard from '@/components/LessonPlanCard'
import EmailVerificationBanner from '@/components/EmailVerificationBanner'
import type { LessonPlan, UserProfile } from '@/lib/storage'
import type { DbLessonPlan } from '@/lib/db/lessons'
import type { Session } from 'next-auth'
import { PRICING_TIERS, FREE_TRIAL_PLANS } from '@/lib/constants'

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  return 'Good evening'
}

interface DashboardClientProps {
  user: Session['user']
  profile: UserProfile | null
  recentPlans: LessonPlan[]
  totalPlans: number
  emailVerified: boolean
  onboardingCompleted: boolean
  thisWeekLessons: DbLessonPlan[]
}

export default function DashboardClient({ user, profile, recentPlans, totalPlans, emailVerified, onboardingCompleted, thisWeekLessons }: DashboardClientProps) {
  const isActive = profile?.subscriptionStatus === 'active'
  const isTrial = profile?.subscriptionStatus === 'trial'
  const canCreate = isActive || isTrial
  const firstName = (user.name || user.email || 'Teacher').split(' ')[0]

  // Calculate plan-specific limits
  const tier = profile?.subscriptionPlan || 'starter'
  const tierConfig = PRICING_TIERS[tier]
  const monthlyLimit = tierConfig ? tierConfig.plansPerMonth : 15
  const plansRemaining = isActive
    ? Math.max(0, monthlyLimit - (profile?.plansUsedThisMonth || 0))
    : 0
  const trialPlansLeft = isTrial
    ? Math.max(0, FREE_TRIAL_PLANS - (profile?.totalPlansCreated || 0))
    : 0

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Onboarding Modal — shown once for new users */}
      {!onboardingCompleted && (
        <OnboardingModal userName={firstName} />
      )}

      {/* Email Verification Banner */}
      <EmailVerificationBanner emailVerified={emailVerified} />

      {/* Header */}
      <div className="mb-8 sm:mb-12">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
              {getGreeting()}, {firstName}! 👋
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1">
              {isActive
                ? `You have ${plansRemaining} plans left this month`
                : isTrial
                  ? `You have ${trialPlansLeft} free trial plan${trialPlansLeft !== 1 ? 's' : ''} remaining`
                  : 'Subscribe to start generating lesson plans'}
            </p>
          </div>
          {canCreate && (
            <Link
              href="/create"
              className="flex items-center justify-center gap-2 bg-indigo-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors min-h-[48px]"
            >
              <Plus className="w-5 h-5" />
              New Lesson Plan
            </Link>
          )}
        </div>
      </div>

      {/* Trial Banner */}
      {isTrial && trialPlansLeft > 0 && (
        <div className="mb-8 bg-amber-50 border border-amber-200 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex-1">
              <h3 className="font-bold text-amber-900">Free Trial</h3>
              <p className="text-amber-700 text-sm mt-1">
                You have {trialPlansLeft} of {FREE_TRIAL_PLANS} free trial plans remaining. Subscribe for unlimited monthly plans.
              </p>
            </div>
            <Link
              href="/pricing"
              className="bg-indigo-600 text-white font-semibold px-5 py-2.5 rounded-xl hover:bg-indigo-700 transition-colors text-sm whitespace-nowrap min-h-[44px] flex items-center"
            >
              View Plans
            </Link>
          </div>
        </div>
      )}

      {/* Trial Exhausted Banner */}
      {isTrial && trialPlansLeft === 0 && (
        <div className="mb-8 relative rounded-2xl overflow-hidden">
          <div className="absolute inset-0">
            <FallbackImage
              src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1200&q=80"
              alt="Teachers collaborating"
              fill
              className="object-cover"
            />
            <div className="absolute inset-0 bg-indigo-900/80" />
          </div>
          <div className="relative p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 text-white">
                <h3 className="font-bold text-lg">Your free trial is complete</h3>
                <p className="text-indigo-200 text-sm mt-1">Subscribe to continue creating AI-powered lesson plans</p>
              </div>
              <Link
                href="/pricing"
                className="bg-white text-indigo-700 font-semibold px-6 py-3 rounded-xl hover:bg-indigo-50 transition-colors text-sm whitespace-nowrap min-h-[48px] flex items-center"
              >
                Choose a Plan
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Subscription Banner (inactive, non-trial) */}
      {!isActive && !isTrial && (
        <div className="mb-8 relative rounded-2xl overflow-hidden">
          <div className="absolute inset-0">
            <FallbackImage
              src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1200&q=80"
              alt="Teachers collaborating"
              fill
              className="object-cover"
            />
            <div className="absolute inset-0 bg-indigo-900/80" />
          </div>
          <div className="relative p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 text-white">
                <h3 className="font-bold text-lg">Start Your Subscription</h3>
                <p className="text-indigo-200 text-sm mt-1">Get up to 50 AI-generated lesson plans per month starting at $9.99/mo</p>
              </div>
              <Link
                href="/pricing"
                className="bg-white text-indigo-700 font-semibold px-6 py-3 rounded-xl hover:bg-indigo-50 transition-colors text-sm whitespace-nowrap min-h-[48px] flex items-center"
              >
                View Plans
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5">
          <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center mb-3">
            <BookOpen className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">{totalPlans}</div>
          <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Total Plans</div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5">
          <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center mb-3">
            <TrendingUp className="w-5 h-5 text-green-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">{profile?.plansUsedThisMonth || 0}</div>
          <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Used This Month</div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center mb-3">
            <Clock className="w-5 h-5 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {isTrial ? trialPlansLeft : plansRemaining}
          </div>
          <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Plans Remaining</div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5">
          <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center mb-3">
            <Sparkles className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">{profile?.burstPlans || 0}</div>
          <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Burst Plans</div>
        </div>
      </div>

      {/* This Week Section */}
      {thisWeekLessons.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-indigo-600" />
              <h2 className="font-bold text-gray-900 dark:text-white text-lg">This Week</h2>
            </div>
            <Link href="/calendar" className="text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300">
              View Calendar
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {thisWeekLessons.slice(0, 4).map(lesson => (
              <Link
                key={lesson.id}
                href={`/lesson/${lesson.id}`}
                className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 hover:shadow-md transition-shadow"
              >
                <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium mb-1">
                  {lesson.scheduled_date
                    ? new Date(lesson.scheduled_date + 'T12:00:00').toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })
                    : 'Unscheduled'}
                </div>
                <div className="text-sm font-semibold text-gray-900 dark:text-white truncate mb-1">
                  {lesson.title}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {lesson.subject} - {lesson.grade}
                </div>
              </Link>
            ))}
          </div>
          {thisWeekLessons.length > 4 && (
            <Link
              href="/calendar"
              className="block text-center py-2 text-sm text-indigo-600 hover:text-indigo-700 font-medium mt-2"
            >
              +{thisWeekLessons.length - 4} more this week
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Plans */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900 dark:text-white text-lg">Recent Lesson Plans</h2>
            <Link href="/library" className="text-sm text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
              View all
              <Library className="w-4 h-4" />
            </Link>
          </div>

          {recentPlans.length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-gray-300 p-8 sm:p-12 text-center">
              <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <BookOpen className="w-8 h-8 text-indigo-600" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">No lesson plans yet</h3>
              <p className="text-gray-500 text-sm mb-6">Generate your first AI-powered lesson plan in seconds</p>
              {canCreate ? (
                <Link
                  href="/create"
                  className="inline-flex items-center gap-2 bg-indigo-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors min-h-[48px]"
                >
                  <Plus className="w-4 h-4" />
                  Create First Plan
                </Link>
              ) : (
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 bg-indigo-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors min-h-[48px]"
                >
                  Subscribe to Get Started
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {recentPlans.map(plan => (
                <LessonPlanCard key={plan.id} plan={plan} />
              ))}
              {totalPlans > 6 && (
                <Link
                  href="/library"
                  className="block text-center py-3 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                >
                  View {totalPlans - 6} more plans →
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Usage Meter */}
          {isActive && (
            <UsageMeter
              plansUsed={profile?.plansUsedThisMonth || 0}
              monthlyLimit={monthlyLimit === Infinity ? 999 : monthlyLimit}
              burstPlans={profile?.burstPlans || 0}
              planName={tierConfig?.name}
            />
          )}

          {/* Referral Card */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                <Gift className="w-5 h-5 text-green-600" />
              </div>
              <h3 className="font-semibold text-gray-800">Refer & Earn</h3>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              Share your referral code and earn 5 bonus plans for every teacher who signs up.
            </p>
            {profile?.referralCode && (
              <div className="bg-gray-50 rounded-lg px-4 py-3 flex items-center justify-between">
                <span className="font-mono font-bold text-indigo-600 text-lg tracking-wider">
                  {profile.referralCode}
                </span>
                <button
                  onClick={() => navigator.clipboard.writeText(profile.referralCode)}
                  className="text-xs text-gray-500 hover:text-indigo-600 transition-colors min-h-[36px] px-2"
                >
                  Copy
                </button>
              </div>
            )}
          </div>

          {/* Quick Create */}
          {canCreate && (
            <div className="relative rounded-xl overflow-hidden">
              <FallbackImage
                src="https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=600&q=80"
                alt="Books and education"
                width={400}
                height={200}
                className="w-full h-32 object-cover"
              />
              <div className="absolute inset-0 bg-indigo-900/70 flex items-center justify-center">
                <Link
                  href="/create"
                  className="flex items-center gap-2 bg-white text-indigo-700 font-semibold px-5 py-2.5 rounded-xl hover:bg-indigo-50 transition-colors text-sm min-h-[44px]"
                >
                  <Plus className="w-4 h-4" />
                  Generate New Plan
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
