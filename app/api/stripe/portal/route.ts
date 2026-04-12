import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { stripe } from '@/lib/stripe'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { supabaseAdmin } from '@/lib/supabase'

export async function POST(req: NextRequest) {
  try {
    // Rate limit: 10 portal requests per 15 minutes per IP
    const identifier = getRequestIdentifier(req, 'stripe-portal')
    const rl = rateLimit(identifier, { limit: 10, windowMs: 15 * 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Authentication required', code: 'UNAUTHORIZED' },
        { status: 401 }
      )
    }

    // Look up stripe_customer_id from user metadata
    const { data: { user } } = await supabaseAdmin.auth.admin.getUserById(session.user.id)
    const stripeCustomerId = user?.user_metadata?.stripeCustomerId as string | undefined

    if (!stripeCustomerId) {
      return NextResponse.json(
        { error: 'No billing account found. Please subscribe first.', code: 'NO_CUSTOMER' },
        { status: 404 }
      )
    }

    const origin = req.headers.get('origin') || process.env.NEXTAUTH_URL || ''

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: `${origin}/settings`,
    })

    return NextResponse.json({ url: portalSession.url })
  } catch (err) {
    console.error('Stripe portal error:', err)
    return NextResponse.json(
      { error: 'Failed to create billing portal session', code: 'PORTAL_ERROR' },
      { status: 500 }
    )
  }
}
