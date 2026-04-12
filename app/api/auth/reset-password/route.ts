import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { parseBody, z } from '@/lib/validation'

const resetSchema = z.object({
  email: z.string().email('Please provide a valid email address'),
})

export async function POST(req: NextRequest) {
  try {
    // Rate limit: 5 per 15 min per IP
    const identifier = getRequestIdentifier(req, 'password-reset')
    const rl = rateLimit(identifier, { limit: 5, windowMs: 15 * 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many reset attempts. Please try again later.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    // Validate body
    const parsed = await parseBody(req, resetSchema)
    if (!parsed.success) return parsed.response

    const { email } = parsed.data

    // Use Supabase's built-in password reset. The redirect URL points to our update-password page.
    const redirectTo = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/auth/update-password`

    const { error } = await supabaseAdmin.auth.resetPasswordForEmail(email, {
      redirectTo,
    })

    if (error) {
      // Don't leak whether the email exists — always return success
      console.error('Password reset error:', error.message)
    }

    // Always return 200 to prevent email enumeration
    return NextResponse.json({
      message: 'If an account exists with that email, a password reset link has been sent.',
    })
  } catch (err) {
    console.error('Password reset route error:', err)
    return NextResponse.json(
      { error: 'An unexpected error occurred.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}
