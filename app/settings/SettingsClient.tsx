'use client'

import { useState } from 'react'
import FallbackImage from '@/components/FallbackImage'
import Link from 'next/link'
import {
  User, CreditCard, Gift, Zap, CheckCircle, Copy,
  ExternalLink, AlertCircle
} from 'lucide-react'
import { PRICING_TIERS, BURST_PACK_PRICE, BURST_PACK_PLANS } from '@/lib/constants'
import type { UserProfile } from '@/lib/storage'
import type { Session } from 'next-auth'

interface SettingsClientProps {
  user: Session['user']
  profile: UserProfile | null
  memberSince: string
}

export default function SettingsClient({ user, profile, memberSince }: SettingsClientProps) {
  const [copied, setCopied] = useState(false)
  const [portalLoading, setPortalLoading] = useState(false)
  const [burstLoading, setBurstLoading] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [nameValue, setNameValue] = useState(profile?.name || user.name || '')
  const [savingName, setSavingName] = useState(false)

  const handleSaveName = async () => {
    if (!nameValue.trim() || nameValue === (profile?.name || user.name)) {
      setEditingName(false)
      return
    }
    setSavingName(true)
    try {
      await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nameValue.trim() }),
      })
    } catch {
      // Revert on error
      setNameValue(profile?.name || user.name || '')
    } finally {
      setSavingName(false)
      setEditingName(false)
    }
  }

  const formattedMemberSince = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(memberSince))

  const copyReferralCode = () => {
    if (profile?.referralCode) {
      navigator.clipboard.writeText(`${window.location.origin}/auth/signup?ref=${profile.referralCode}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleManageBilling = async () => {
    setPortalLoading(true)
    try {
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      } else {
        console.error('Portal error:', data.error)
        setPortalLoading(false)
      }
    } catch {
      console.error('Portal request failed')
      setPortalLoading(false)
    }
  }

  const handleBuyBurst = async () => {
    setBurstLoading(true)
    try {
      const res = await fetch('/api/stripe/burst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      } else {
        console.error('Burst error:', data.error)
        setBurstLoading(false)
      }
    } catch {
      console.error('Burst request failed')
      setBurstLoading(false)
    }
  }

  const isActive = profile?.subscriptionStatus === 'active'
  const isTrial = profile?.subscriptionStatus === 'trial'
  const isPastDue = profile?.subscriptionStatus === 'past_due'
  const plansUsed = profile?.plansUsedThisMonth || 0
  const tier = profile?.subscriptionPlan || 'starter'
  const tierConfig = PRICING_TIERS[tier]
  const monthlyLimit = tierConfig ? tierConfig.plansPerMonth : 15
  const displayLimit = monthlyLimit === Infinity ? 'Unlimited' : String(monthlyLimit)
  const plansLeft = monthlyLimit === Infinity ? Infinity : Math.max(0, monthlyLimit - plansUsed)
  const burstPlans = profile?.burstPlans || 0

  const statusStyles: Record<string, string> = {
    active: 'bg-green-100 text-green-700',
    trialing: 'bg-blue-100 text-blue-700',
    trial: 'bg-blue-100 text-blue-700',
    past_due: 'bg-red-100 text-red-700',
    inactive: 'bg-gray-100 text-gray-700',
    canceled: 'bg-gray-100 text-gray-700',
  }
  const statusKey = isActive ? 'active' : isTrial ? 'trial' : isPastDue ? 'past_due' : 'inactive'
  const statusStyle = statusStyles[statusKey] || statusStyles.inactive
  const statusLabel = isActive ? 'Active' : isTrial ? 'Trial' : isPastDue ? 'Past Due' : 'Inactive'

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-8">Settings</h1>

      {/* Profile */}
      <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 sm:p-6 mb-6">
        <div className="flex items-center gap-3 mb-5">
          <User className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-900 dark:text-white">Account</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Name</label>
            {editingName ? (
              <div className="flex items-center gap-2 mt-0.5">
                <input
                  type="text"
                  value={nameValue}
                  onChange={e => setNameValue(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleSaveName() }}
                  maxLength={100}
                  className="flex-1 px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                  disabled={savingName}
                />
                <button
                  onClick={handleSaveName}
                  disabled={savingName}
                  className="text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:underline disabled:opacity-50"
                >
                  {savingName ? 'Saving...' : 'Save'}
                </button>
                <button
                  onClick={() => { setEditingName(false); setNameValue(profile?.name || user.name || '') }}
                  className="text-xs text-gray-500 hover:underline"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 mt-0.5">
                <p className="text-gray-900 dark:text-gray-100 font-medium">{nameValue || '—'}</p>
                <button
                  onClick={() => setEditingName(true)}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Edit
                </button>
              </div>
            )}
          </div>
          <div>
            <label className="text-xs text-gray-500 uppercase tracking-wide">Email</label>
            <p className="text-gray-900 font-medium mt-0.5">{user.email}</p>
          </div>
          <div>
            <label className="text-xs text-gray-500 uppercase tracking-wide">Role</label>
            <p className="text-gray-900 font-medium capitalize mt-0.5">{profile?.role || 'teacher'}</p>
          </div>
          <div>
            <label className="text-xs text-gray-500 uppercase tracking-wide">Member Since</label>
            <p className="text-gray-900 dark:text-gray-100 font-medium mt-0.5">{formattedMemberSince}</p>
          </div>
        </div>
      </section>

      {/* Subscription */}
      <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 sm:p-6 mb-6">
        <div className="flex items-center gap-3 mb-5">
          <CreditCard className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-900">Subscription</h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-gray-900">
                {isActive && tierConfig ? tierConfig.name : 'No Active Plan'}
              </span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusStyle}`}>
                {statusLabel}
              </span>
            </div>
            {isActive && tierConfig && (
              <p className="text-sm text-gray-500 mt-0.5">
                ${tierConfig.price}/{tierConfig.interval} · {displayLimit} plans/month
              </p>
            )}
          </div>
          <div className="flex gap-2">
            {isActive && profile?.stripeCustomerId && (
              <button
                onClick={handleManageBilling}
                disabled={portalLoading}
                className="flex items-center gap-2 border border-gray-300 text-gray-700 font-semibold px-4 py-2.5 rounded-xl hover:bg-gray-50 transition-colors text-sm min-h-[44px] disabled:opacity-50"
              >
                {portalLoading ? 'Loading...' : 'Manage Billing'}
                <ExternalLink className="w-4 h-4" />
              </button>
            )}
            {!isActive && (
              <Link
                href="/pricing"
                className="flex items-center gap-2 bg-indigo-600 text-white font-semibold px-4 py-2.5 rounded-xl hover:bg-indigo-700 transition-colors text-sm min-h-[44px]"
              >
                {isTrial ? 'Upgrade' : 'Subscribe'}
                <ExternalLink className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>

        {isActive && monthlyLimit !== Infinity && (
          <div>
            <div className="flex justify-between text-sm text-gray-600 mb-1.5">
              <span>{plansUsed} of {monthlyLimit} plans used this month</span>
              <span>{plansLeft} remaining</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2.5">
              <div
                className={`h-2.5 rounded-full transition-all ${plansLeft === 0 ? 'bg-red-500' : plansLeft <= 3 ? 'bg-amber-500' : 'bg-indigo-500'}`}
                style={{ width: `${Math.min(100, (plansUsed / monthlyLimit) * 100)}%` }}
              />
            </div>
            <p className="text-xs text-gray-400 mt-1.5">Resets on the 1st of each month · Plans don&apos;t roll over</p>
          </div>
        )}
      </section>

      {/* Burst Packs */}
      <section id="burst" className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 sm:p-6 mb-6">
        <div className="flex items-center gap-3 mb-5">
          <Zap className="w-5 h-5 text-amber-500" />
          <h2 className="font-semibold text-gray-900">Burst Packs</h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-gray-700">
              You have <span className="font-bold text-gray-900">{burstPlans} burst plan{burstPlans !== 1 ? 's' : ''}</span> available
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Burst plans roll over month to month · ${BURST_PACK_PRICE} for {BURST_PACK_PLANS} plans
            </p>
          </div>
          <button
            onClick={handleBuyBurst}
            disabled={burstLoading}
            className="flex items-center gap-2 bg-amber-500 text-white font-semibold px-4 py-2.5 rounded-xl hover:bg-amber-600 transition-colors text-sm min-h-[44px] whitespace-nowrap disabled:opacity-50"
          >
            <Zap className="w-4 h-4" />
            {burstLoading ? 'Redirecting...' : `Buy Burst Pack — $${BURST_PACK_PRICE}`}
          </button>
        </div>

        <div className="mt-4 bg-amber-50 border border-amber-100 rounded-xl p-4 text-sm text-amber-800">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <p>Burst packs are great for unit planning season when you need extra plans. They never expire.</p>
          </div>
        </div>
      </section>

      {/* Referral Program */}
      <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 sm:p-6 mb-6">
        <div className="flex items-center gap-3 mb-5">
          <Gift className="w-5 h-5 text-green-600" />
          <h2 className="font-semibold text-gray-900">Referral Program</h2>
        </div>

        <div className="relative rounded-xl overflow-hidden mb-5">
          <FallbackImage
            src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=800&q=80"
            alt="Teachers collaborating and sharing"
            width={600}
            height={200}
            className="w-full h-36 object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-green-900/80 to-green-900/40 flex items-center px-6">
            <div className="text-white">
              <p className="font-bold text-lg">Earn 5 plans per referral</p>
              <p className="text-green-200 text-sm">Share your code with fellow teachers</p>
            </div>
          </div>
        </div>

        <p className="text-sm text-gray-600 mb-4">
          For every teacher who signs up with your referral code, you both get 5 bonus plans added to your burst pack.
          Unlimited referrals. Plans roll over indefinitely.
        </p>

        <div className="flex items-center gap-3">
          <div className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
            <p className="text-xs text-gray-500 mb-0.5">Your referral link</p>
            <p className="font-mono text-sm text-indigo-600 truncate">
              {typeof window !== 'undefined' ? `${window.location.origin}/auth/signup?ref=${profile?.referralCode}` : `/auth/signup?ref=${profile?.referralCode}`}
            </p>
          </div>
          <button
            onClick={copyReferralCode}
            className="flex items-center gap-2 px-4 py-3 border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors text-sm min-h-[48px]"
          >
            {copied ? <CheckCircle className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-gray-500" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </section>

      {/* IP Terms Notice */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-sm text-gray-600">
        <p className="font-medium text-gray-800 mb-1">Content Usage Policy</p>
        <p>
          Lesson plans generated by LessonDeck are licensed for your personal classroom use only.
          Redistribution, resale, or publishing on third-party marketplaces (including Teachers Pay Teachers) is prohibited.
          See our <a href="/terms" className="underline hover:text-gray-800 dark:hover:text-gray-200">Terms of Service</a> for details.
        </p>
      </div>
    </div>
  )
}
