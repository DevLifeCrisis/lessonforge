import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getUserProfile, updateUserProfile } from '@/lib/storage'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const profile = await getUserProfile(session.user.id)
    return NextResponse.json({ profile })
  } catch (err) {
    const error = err as Error
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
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
    const error = err as Error
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
