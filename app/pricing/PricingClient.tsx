'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Zap, Sparkles, Building2, ArrowRight } from 'lucide-react'
import { PRICING_TIERS, BURST_PACK_PRICE, BURST_PACK_PLANS } from '@/lib/constants'

interface PricingClientProps {
  isAuthenticated: boolean
  currentPlan: string | null
}

const PLAN_FEATURES: Record<string, string[]> = {
  starter: [
    '15 AI-generated lesson plans per month',
    'GPT-3.5 Turbo powered',
    'All grade levels & subjects',
    'State standards alignment',
    'PDF, DOCX, and PPTX export',
    'Lesson plan library',
  ],
  professional: [
    '50 AI-generated lesson plans per month',
    'GPT-4 powered (highest quality)',
    'All grade levels & subjects',
    'State standards alignment',
    'PDF, DOCX, and PPTX export',
    'Lesson plan library',
    'Priority support',
  ],
  district: [
    'Unlimited lesson plans',
    'GPT-4 powered (highest quality)',
    'All grade levels & subjects',
    'State standards alignment',
    'PDF, DOCX, and PPTX export',
    'Admin dashboard & analytics',
    'Seat-based licensing',
    'Dedicated account manager',
    'SSO integration',
  ],
}

export default function PricingClient({ isAuthenticated, currentPlan }: PricingClientProps) {
  const [loading, setLoading] = useState<string | null>(null)

  const handleSubscribe = async (plan: 'starter' | 'professional') => {
    setLoading(plan)
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      })
      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      } else {
        console.error('No checkout URL returned:', data.error)
        setLoading(null)
      }
    } catch {
      console.error('Checkout request failed')
      setLoading(null)
    }
  }

  const handleBurstPack = async () => {
    setLoading('burst')
    try {
      const res = await fetch('/api/stripe/burst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      } else {
        console.error('No checkout URL returned:', data.error)
        setLoading(null)
      }
    } catch {
      console.error('Burst checkout request failed')
      setLoading(null)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
          Simple, transparent pricing
        </h1>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Choose the plan that fits your classroom. All plans include state standards alignment,
          multiple export formats, and a full lesson plan library.
        </p>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 mb-16">
        {/* Starter */}
        <div className="relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 sm:p-8 flex flex-col">
          {currentPlan === 'starter' && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-xs font-semibold px-3 py-1 rounded-full">
              Current Plan
            </div>
          )}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              <h3 className="text-lg font-semibold text-gray-900">{PRICING_TIERS.starter.name}</h3>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-bold text-gray-900">${PRICING_TIERS.starter.price}</span>
              <span className="text-gray-500">/month</span>
            </div>
            <p className="text-sm text-gray-500 mt-2">{PRICING_TIERS.starter.plansPerMonth} plans/month with {PRICING_TIERS.starter.model}</p>
          </div>

          <ul className="space-y-3 mb-8 flex-1">
            {PLAN_FEATURES.starter.map(feature => (
              <li key={feature} className="flex items-start gap-2 text-sm text-gray-700">
                <Check className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                {feature}
              </li>
            ))}
          </ul>

          {currentPlan === 'starter' ? (
            <div className="bg-gray-100 text-gray-500 text-center font-semibold py-3 rounded-xl">
              Current Plan
            </div>
          ) : isAuthenticated ? (
            <button
              onClick={() => handleSubscribe('starter')}
              disabled={loading !== null}
              className="w-full bg-indigo-600 text-white font-semibold py-3 rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-[48px]"
            >
              {loading === 'starter' ? 'Redirecting...' : 'Subscribe'}
            </button>
          ) : (
            <Link
              href="/auth/signup"
              className="block text-center w-full bg-indigo-600 text-white font-semibold py-3 rounded-xl hover:bg-indigo-700 transition-colors min-h-[48px] leading-[48px]"
            >
              Start Free Trial
            </Link>
          )}
        </div>

        {/* Professional */}
        <div className="relative bg-white rounded-2xl border-2 border-indigo-600 p-6 sm:p-8 flex flex-col shadow-lg">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-xs font-semibold px-3 py-1 rounded-full">
            {currentPlan === 'professional' ? 'Current Plan' : 'Most Popular'}
          </div>
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-5 h-5 text-indigo-600" />
              <h3 className="text-lg font-semibold text-gray-900">{PRICING_TIERS.professional.name}</h3>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-bold text-gray-900">${PRICING_TIERS.professional.price}</span>
              <span className="text-gray-500">/month</span>
            </div>
            <p className="text-sm text-gray-500 mt-2">{PRICING_TIERS.professional.plansPerMonth} plans/month with {PRICING_TIERS.professional.model}</p>
          </div>

          <ul className="space-y-3 mb-8 flex-1">
            {PLAN_FEATURES.professional.map(feature => (
              <li key={feature} className="flex items-start gap-2 text-sm text-gray-700">
                <Check className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                {feature}
              </li>
            ))}
          </ul>

          {currentPlan === 'professional' ? (
            <div className="bg-gray-100 text-gray-500 text-center font-semibold py-3 rounded-xl">
              Current Plan
            </div>
          ) : isAuthenticated ? (
            <button
              onClick={() => handleSubscribe('professional')}
              disabled={loading !== null}
              className="w-full bg-indigo-600 text-white font-semibold py-3 rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-[48px]"
            >
              {loading === 'professional' ? 'Redirecting...' : 'Subscribe'}
            </button>
          ) : (
            <Link
              href="/auth/signup"
              className="block text-center w-full bg-indigo-600 text-white font-semibold py-3 rounded-xl hover:bg-indigo-700 transition-colors min-h-[48px] leading-[48px]"
            >
              Start Free Trial
            </Link>
          )}
        </div>

        {/* District */}
        <div className="relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 sm:p-8 flex flex-col">
          {currentPlan === 'district' && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-xs font-semibold px-3 py-1 rounded-full">
              Current Plan
            </div>
          )}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-5 h-5 text-indigo-600" />
              <h3 className="text-lg font-semibold text-gray-900">{PRICING_TIERS.district.name}</h3>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-bold text-gray-900">Custom</span>
            </div>
            <p className="text-sm text-gray-500 mt-2">Unlimited plans with {PRICING_TIERS.district.model}</p>
          </div>

          <ul className="space-y-3 mb-8 flex-1">
            {PLAN_FEATURES.district.map(feature => (
              <li key={feature} className="flex items-start gap-2 text-sm text-gray-700">
                <Check className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                {feature}
              </li>
            ))}
          </ul>

          <a
            href="mailto:sales@lessondeck.app?subject=District Pricing Inquiry"
            className="block text-center w-full border-2 border-indigo-600 text-indigo-600 font-semibold py-3 rounded-xl hover:bg-indigo-50 transition-colors min-h-[48px] leading-[48px]"
          >
            Contact Sales
          </a>
        </div>
      </div>

      {/* Burst Pack */}
      <div className="max-w-2xl mx-auto">
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Zap className="w-5 h-5 text-amber-600" />
                <h3 className="text-lg font-semibold text-gray-900">Burst Pack</h3>
              </div>
              <p className="text-gray-600">
                Need a few extra plans? Get {BURST_PACK_PLANS} additional plans for ${BURST_PACK_PRICE}.
                Burst plans never expire and roll over month to month.
              </p>
            </div>
            {isAuthenticated ? (
              <button
                onClick={handleBurstPack}
                disabled={loading !== null}
                className="flex items-center justify-center gap-2 bg-amber-500 text-white font-semibold px-6 py-3 rounded-xl hover:bg-amber-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap min-h-[48px]"
              >
                {loading === 'burst' ? (
                  'Redirecting...'
                ) : (
                  <>
                    Buy Burst Pack — ${BURST_PACK_PRICE}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            ) : (
              <Link
                href="/auth/signup"
                className="flex items-center justify-center gap-2 bg-amber-500 text-white font-semibold px-6 py-3 rounded-xl hover:bg-amber-600 transition-colors whitespace-nowrap min-h-[48px]"
              >
                Sign Up to Purchase
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
