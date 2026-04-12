import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { stripe, getPriceId } from '@/lib/stripe'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'

export async function POST(req: NextRequest) {
  try {
    // No request body expected for burst pack purchase — reject non-empty bodies
    const bodyText = await req.text()
    if (bodyText) {
      return NextResponse.json(
        { error: 'Unexpected request body', code: 'VALIDATION_FAILED' },
        { status: 400 }
      )
    }

    // Rate limit: 10 burst purchases per 15 minutes per IP
    const identifier = getRequestIdentifier(req, 'stripe-burst')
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

    const priceId = getPriceId('burst')
    const origin = req.headers.get('origin') || process.env.NEXTAUTH_URL || ''

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      customer_email: session.user.email,
      metadata: {
        userId: session.user.id,
        type: 'burst_pack',
      },
      success_url: `${origin}/stripe/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/stripe/cancel`,
    })

    return NextResponse.json({ url: checkoutSession.url })
  } catch (err) {
    console.error('Stripe burst checkout error:', err)
    return NextResponse.json(
      { error: 'Failed to create checkout session', code: 'CHECKOUT_ERROR' },
      { status: 500 }
    )
  }
}
