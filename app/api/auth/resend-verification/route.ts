import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'

export async function POST(req: NextRequest) {
  try {
    // Rate limit: 3 per 15 min per IP
    const identifier = getRequestIdentifier(req, 'resend-verify')
    const rl = rateLimit(identifier, { limit: 3, windowMs: 15 * 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    // Auth check — user must be signed in
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Not authenticated.', code: 'UNAUTHORIZED' },
        { status: 401 }
      )
    }

    // Get user email from Supabase
    const { data: { user }, error: userError } = await supabaseAdmin.auth.admin.getUserById(session.user.id)
    if (userError || !user?.email) {
      return NextResponse.json(
        { error: 'User not found.', code: 'NOT_FOUND' },
        { status: 404 }
      )
    }

    // Already verified
    if (user.email_confirmed_at) {
      return NextResponse.json({ message: 'Email is already verified.' })
    }

    // Resend the verification email via Supabase's built-in OTP
    const { error } = await supabaseAdmin.auth.resend({
      type: 'signup',
      email: user.email,
    })

    if (error) {
      console.error('Resend verification error:', error.message)
    }

    // Always 200 to prevent enumeration
    return NextResponse.json({ message: 'Verification email sent.' })
  } catch (err) {
    console.error('Resend verification route error:', err)
    return NextResponse.json(
      { error: 'An unexpected error occurred.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}
