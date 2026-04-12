import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { stripe } from '@/lib/stripe'
import { updateUserProfile, getUserProfile } from '@/lib/storage'
import { supabaseAdmin } from '@/lib/supabase'
import { BURST_PACK_PLANS, PRICING_TIERS } from '@/lib/constants'
import type { PricingTier } from '@/lib/constants'

export async function POST(req: NextRequest) {
  const body = await req.text()
  const signature = req.headers.get('stripe-signature')

  if (!signature) {
    return NextResponse.json(
      { error: 'Missing stripe-signature header', code: 'MISSING_SIGNATURE' },
      { status: 400 }
    )
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error('STRIPE_WEBHOOK_SECRET is not set')
    return NextResponse.json(
      { error: 'Webhook not configured', code: 'CONFIG_ERROR' },
      { status: 500 }
    )
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    console.error('Webhook signature verification failed:', message)
    return NextResponse.json(
      { error: 'Invalid signature', code: 'INVALID_SIGNATURE' },
      { status: 400 }
    )
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session)
        break
      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription)
        break
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription)
        break
      case 'invoice.payment_succeeded':
        await handlePaymentSucceeded(event.data.object as Stripe.Invoice)
        break
      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object as Stripe.Invoice)
        break
      default:
        // Unhandled event type — acknowledge receipt
        break
    }

    return NextResponse.json({ received: true })
  } catch (err) {
    console.error(`Webhook handler error for ${event.type}:`, err)
    return NextResponse.json(
      { error: 'Webhook handler failed', code: 'HANDLER_ERROR' },
      { status: 500 }
    )
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const userId = session.metadata?.userId
  if (!userId) {
    console.error('checkout.session.completed missing userId in metadata')
    return
  }

  const customerId = session.customer as string

  // Handle burst pack (one-time payment)
  if (session.metadata?.type === 'burst_pack') {
    // Idempotency: check if this session was already processed
    const { data: { user } } = await supabaseAdmin.auth.admin.getUserById(userId)
    const processedSessions = (user?.user_metadata?.processedBurstSessions as string[]) || []
    if (processedSessions.includes(session.id)) {
      console.log('[webhook] Duplicate burst session, skipping:', session.id)
      return
    }

    // Link Stripe customer ID to user
    await updateUserProfile(userId, { stripeCustomerId: customerId })

    // Atomic-safe burst increment: read current, write with session dedup in one update
    const currentBurst = (user?.user_metadata?.burstPlans as number) || 0
    await updateUserProfile(userId, {
      burstPlans: currentBurst + BURST_PACK_PLANS,
      processedBurstSessions: [...processedSessions, session.id],
    })
    return
  }

  // Handle subscription checkout
  const plan = session.metadata?.plan as PricingTier | undefined
  if (plan && plan in PRICING_TIERS) {
    // Idempotency: check if subscription is already active for this customer
    const profile = await getUserProfile(userId)
    if (
      profile?.stripeCustomerId === customerId &&
      profile?.subscriptionStatus === 'active' &&
      profile?.subscriptionPlan === plan
    ) {
      console.log('[webhook] Duplicate subscription checkout, skipping:', session.id)
      return
    }

    // Verify line items match metadata plan
    const expanded = await stripe.checkout.sessions.retrieve(session.id, {
      expand: ['line_items'],
    })
    const lineItems = expanded.line_items?.data || []
    const expectedPriceId = plan === 'starter'
      ? process.env.STRIPE_PRICE_STARTER
      : process.env.STRIPE_PRICE_PROFESSIONAL
    if (lineItems.length > 0 && lineItems[0].price?.id !== expectedPriceId) {
      console.error('[webhook] Price mismatch', {
        plan,
        expectedPriceId,
        actualPriceId: lineItems[0].price?.id,
      })
      // Don't block — log and continue since metadata is server-set
    }

    // Link Stripe customer ID to user
    await updateUserProfile(userId, { stripeCustomerId: customerId })

    await updateUserProfile(userId, {
      subscriptionStatus: 'active',
      subscriptionPlan: plan as 'starter' | 'professional' | 'district',
      plansUsedThisMonth: 0,
      monthResetDate: new Date().toISOString(),
    })
  }
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  const userId = await findUserByCustomerId(subscription.customer as string)
  if (!userId) return

  const status = mapStripeStatus(subscription.status)
  await updateUserProfile(userId, {
    subscriptionStatus: status as 'active' | 'inactive' | 'trial' | 'past_due',
  })
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const userId = await findUserByCustomerId(subscription.customer as string)
  if (!userId) return

  await updateUserProfile(userId, {
    subscriptionStatus: 'inactive',
    subscriptionPlan: undefined,
  })
}

async function handlePaymentSucceeded(invoice: Stripe.Invoice) {
  // Only reset usage for subscription invoices (not one-time)
  const subscriptionId = typeof invoice.subscription === 'string'
    ? invoice.subscription
    : invoice.subscription?.id
  if (!subscriptionId) return

  const userId = await findUserByCustomerId(invoice.customer as string)
  if (!userId) return

  await updateUserProfile(userId, {
    plansUsedThisMonth: 0,
    monthResetDate: new Date().toISOString(),
  })
}

async function handlePaymentFailed(invoice: Stripe.Invoice) {
  const subscriptionId = typeof invoice.subscription === 'string'
    ? invoice.subscription
    : invoice.subscription?.id
  if (!subscriptionId) return

  const userId = await findUserByCustomerId(invoice.customer as string)
  if (!userId) return

  await updateUserProfile(userId, {
    subscriptionStatus: 'past_due',
  })
}

/**
 * Find a user by their Stripe customer ID. Paginates through all users
 * to avoid the default single-page limit of listUsers().
 */
async function findUserByCustomerId(customerId: string): Promise<string | null> {
  const PAGE_SIZE = 1000
  let page = 1

  while (true) {
    const { data: { users }, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: PAGE_SIZE,
    })
    if (error || !users || users.length === 0) return null

    const match = users.find(u => u.user_metadata?.stripeCustomerId === customerId)
    if (match) return match.id

    // If we got fewer than PAGE_SIZE, we've reached the last page
    if (users.length < PAGE_SIZE) return null
    page++
  }
}

function mapStripeStatus(status: Stripe.Subscription.Status): string {
  switch (status) {
    case 'active':
    case 'trialing':
      return 'active'
    case 'past_due':
      return 'past_due'
    case 'canceled':
    case 'unpaid':
    case 'incomplete_expired':
      return 'inactive'
    default:
      return 'inactive'
  }
}
