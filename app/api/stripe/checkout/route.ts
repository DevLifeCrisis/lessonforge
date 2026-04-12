import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { stripe, getPriceId } from '@/lib/stripe'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'

const checkoutSchema = z.object({
  plan: z.enum(['starter', 'professional']),
})

export async function POST(req: NextRequest) {
  try {
    // Rate limit: 10 checkout attempts per 15 minutes per IP
    const identifier = getRequestIdentifier(req, 'stripe-checkout')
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

    const body = await req.json()
    const parsed = checkoutSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid plan type. Must be "starter" or "professional".', code: 'VALIDATION_ERROR' },
        { status: 400 }
      )
    }

    const { plan } = parsed.data
    const priceId = getPriceId(plan)
    const origin = req.headers.get('origin') || process.env.NEXTAUTH_URL || ''

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      customer_email: session.user.email,
      metadata: {
        userId: session.user.id,
        plan,
      },
      success_url: `${origin}/stripe/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/stripe/cancel`,
    })

    return NextResponse.json({ url: checkoutSession.url })
  } catch (err) {
    console.error('Stripe checkout error:', err)
    return NextResponse.json(
      { error: 'Failed to create checkout session', code: 'CHECKOUT_ERROR' },
      { status: 500 }
    )
  }
}
