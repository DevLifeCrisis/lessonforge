import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { getUserProfile } from '@/lib/storage'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'

export async function GET(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'admin-users')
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

    // Check admin
    const profile = await getUserProfile(session.user.id)
    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { data: { users }, error } = await supabaseAdmin.auth.admin.listUsers({
      perPage: 100,
    })

    if (error) throw error

    const enrichedUsers = users.map(u => ({
      id: u.id,
      email: u.email,
      name: u.user_metadata?.name || u.email?.split('@')[0],
      role: u.user_metadata?.role || 'teacher',
      subscriptionStatus: u.user_metadata?.subscriptionStatus || 'inactive',
      plansUsedThisMonth: u.user_metadata?.plansUsedThisMonth || 0,
      burstPlans: u.user_metadata?.burstPlans || 0,
      createdAt: u.created_at,
    }))

    return NextResponse.json({ users: enrichedUsers })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to load users.')
  }
}
