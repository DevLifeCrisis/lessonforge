import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getUserProfile, updateUserProfile } from '@/lib/storage'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'

export async function GET(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'profile-get')
    const rl = await rateLimit(identifier, { limit: 60, windowMs: 60 * 1000 })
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
    return NextResponse.json({ profile })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to load profile.')
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'profile-patch')
    const rl = await rateLimit(identifier, { limit: 20, windowMs: 60 * 1000 })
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

    const updates = await req.json() as Record<string, string | number | boolean>

    // Only allow safe updates — subscriptionStatus and burstPlans must ONLY be set server-side via admin/webhook
    const safeUpdates: Record<string, string | number | boolean> = {}

    // Validate name
    if ('name' in updates) {
      if (typeof updates.name !== 'string') {
        return NextResponse.json({ error: 'Invalid name', code: 'VALIDATION_FAILED' }, { status: 400 })
      }
      const trimmedName = updates.name.trim()
      if (trimmedName.length === 0 || trimmedName.length > 100) {
        return NextResponse.json({ error: 'Name must be 1-100 characters', code: 'VALIDATION_FAILED' }, { status: 400 })
      }
      safeUpdates.name = trimmedName
    }

    // Validate onboardingCompleted
    if ('onboardingCompleted' in updates) {
      if (typeof updates.onboardingCompleted !== 'boolean') {
        return NextResponse.json({ error: 'Invalid onboardingCompleted value', code: 'VALIDATION_FAILED' }, { status: 400 })
      }
      safeUpdates.onboardingCompleted = updates.onboardingCompleted
    }

    await updateUserProfile(session.user.id, safeUpdates)
    const profile = await getUserProfile(session.user.id)
    return NextResponse.json({ profile })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to update profile.')
  }
}
