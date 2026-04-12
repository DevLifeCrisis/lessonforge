import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { getUserProfile } from '@/lib/storage'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody, adminActivateSchema } from '@/lib/validation'

export async function POST(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'admin-activate')
    const rl = await rateLimit(identifier, { limit: 30, windowMs: 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const profile = await getUserProfile(session.user.id)
    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const parsed = await parseBody(req, adminActivateSchema)
    if (parsed.error) return parsed.error

    const { userId, status } = parsed.data

    const { data: { user } } = await supabaseAdmin.auth.admin.getUserById(userId)
    const meta = user?.user_metadata as Record<string, unknown>

    await supabaseAdmin.auth.admin.updateUserById(userId, {
      user_metadata: {
        ...meta,
        subscriptionStatus: status,
      }
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to update user status.')
  }
}
