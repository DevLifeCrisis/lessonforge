import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { v4 as uuidv4 } from 'uuid'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { getPendingInviteByEmail, acceptDistrictInvite } from '@/lib/db'
import { parseBody, signupSchema } from '@/lib/validation'
import { safeErrorResponse } from '@/lib/safe-error'

export async function POST(req: NextRequest) {
  try {
    // Rate limiting: 5 signup attempts per 15 minutes per IP
    const identifier = getRequestIdentifier(req, 'signup')
    const rl = await rateLimit(identifier, { limit: 5, windowMs: 15 * 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many signup attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    const parsed = await parseBody(req, signupSchema)
    if (parsed.error) return parsed.error

    const { email, password, name, referralCode } = parsed.data

    // Check if referral code is valid — paginated with 10-page cap
    let referrerId: string | undefined
    if (referralCode) {
      const MAX_PAGES = 10
      const PER_PAGE = 100
      for (let page = 1; page <= MAX_PAGES; page++) {
        const { data: { users } } = await supabaseAdmin.auth.admin.listUsers({
          page,
          perPage: PER_PAGE,
        })
        if (!users || users.length === 0) break
        const referrer = users.find(u =>
          u.user_metadata?.referralCode === referralCode
        )
        if (referrer) {
          referrerId = referrer.id
          break
        }
      }
    }

    const myReferralCode = 'REF' + uuidv4().substring(0, 6).toUpperCase()
    const now = new Date().toISOString()

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: false,
      user_metadata: {
        name,
        role: 'teacher',
        subscriptionStatus: 'trial',
        plansUsedThisMonth: 0,
        burstPlans: 0,
        referralCode: myReferralCode,
        referredBy: referrerId,
        monthResetDate: now,
      },
    })

    if (error) {
      return NextResponse.json({ error: 'Signup failed. Please try again.' }, { status: 400 })
    }

    // Check for pending district invite and auto-join
    try {
      const pendingInvite = await getPendingInviteByEmail(email)
      if (pendingInvite) {
        await acceptDistrictInvite(pendingInvite.id, data.user.id)
      }
    } catch {
      // Non-fatal: invite join failure shouldn't block signup
    }

    // If referred, give referrer bonus plans
    if (referrerId) {
      const { data: { user: referrer } } = await supabaseAdmin.auth.admin.getUserById(referrerId)
      if (referrer) {
        const meta = referrer.user_metadata as Record<string, unknown>
        await supabaseAdmin.auth.admin.updateUserById(referrerId, {
          user_metadata: {
            ...meta,
            burstPlans: ((meta.burstPlans as number) || 0) + 5,
          }
        })
      }
    }

    return NextResponse.json({
      success: true,
      userId: data.user.id,
      message: 'Account created successfully'
    })
  } catch (err) {
    return safeErrorResponse(err, 'Signup failed. Please try again later.')
  }
}
