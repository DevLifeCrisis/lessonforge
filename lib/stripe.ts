import Stripe from 'stripe'

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('STRIPE_SECRET_KEY is not set')
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2026-03-25.dahlia',
  typescript: true,
})

export type PlanType = 'starter' | 'professional'

export const STRIPE_PRICE_IDS: Record<PlanType | 'burst', string> = {
  starter: process.env.STRIPE_PRICE_STARTER || '',
  professional: process.env.STRIPE_PRICE_PROFESSIONAL || '',
  burst: process.env.STRIPE_PRICE_BURST || '',
}

export function getPriceId(plan: PlanType | 'burst'): string {
  const priceId = STRIPE_PRICE_IDS[plan]
  if (!priceId) {
    throw new Error(`Stripe price ID not configured for plan: ${plan}`)
  }
  return priceId
}
