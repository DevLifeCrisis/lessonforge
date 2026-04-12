import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { parseBody, z } from '@/lib/validation'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import {
  getDistrictByAdmin,
  getDistrictInviteById,
  listDistrictInvites,
  resendDistrictInvite,
  cancelDistrictInvite,
} from '@/lib/db'

async function requireDistrictAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return { error: 'Unauthorized', status: 401 }

  const district = await getDistrictByAdmin(session.user.id)
  if (!district) return { error: 'Not a district admin', status: 403 }

  return { district, userId: session.user.id }
}

// GET — list all invites for the district
export async function GET(req: NextRequest) {
  try {
    // Rate limiting
    const rl = rateLimit(getRequestIdentifier(req, 'district-invites-get'), { limit: 30, windowMs: 60_000 })
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many requests', code: 'RATE_LIMITED' }, { status: 429 })
    }

    const auth = await requireDistrictAdmin()
    if ('error' in auth) {
      return NextResponse.json(
        { error: auth.error, code: 'AUTH_ERROR' },
        { status: auth.status }
      )
    }

    const invites = await listDistrictInvites(auth.district.id)
    return NextResponse.json({ invites })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      { error: error.message, code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}

// POST — resend an invite
const ResendInviteSchema = z.object({
  invite_id: z.string().uuid(),
})

export async function POST(req: NextRequest) {
  try {
    // Rate limiting
    const rl = rateLimit(getRequestIdentifier(req, 'district-invites-post'), { limit: 30, windowMs: 60_000 })
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many requests', code: 'RATE_LIMITED' }, { status: 429 })
    }

    const auth = await requireDistrictAdmin()
    if ('error' in auth) {
      return NextResponse.json(
        { error: auth.error, code: 'AUTH_ERROR' },
        { status: auth.status }
      )
    }

    const parsed = await parseBody(req, ResendInviteSchema)
    if (!parsed.success) return parsed.response

    // CRITICAL #1: Verify invite belongs to this admin's district
    const existingInvite = await getDistrictInviteById(parsed.data.invite_id)
    if (!existingInvite || existingInvite.district_id !== auth.district.id) {
      return NextResponse.json(
        { error: 'Invite not found or does not belong to your district', code: 'FORBIDDEN' },
        { status: 403 }
      )
    }

    const invite = await resendDistrictInvite(parsed.data.invite_id)
    return NextResponse.json({ invite })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      { error: error.message, code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}

// DELETE — cancel an invite
const CancelInviteSchema = z.object({
  invite_id: z.string().uuid(),
})

export async function DELETE(req: NextRequest) {
  try {
    // Rate limiting
    const rl = rateLimit(getRequestIdentifier(req, 'district-invites-delete'), { limit: 30, windowMs: 60_000 })
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many requests', code: 'RATE_LIMITED' }, { status: 429 })
    }

    const auth = await requireDistrictAdmin()
    if ('error' in auth) {
      return NextResponse.json(
        { error: auth.error, code: 'AUTH_ERROR' },
        { status: auth.status }
      )
    }

    const parsed = await parseBody(req, CancelInviteSchema)
    if (!parsed.success) return parsed.response

    // CRITICAL #1: Verify invite belongs to this admin's district
    const existingInvite = await getDistrictInviteById(parsed.data.invite_id)
    if (!existingInvite || existingInvite.district_id !== auth.district.id) {
      return NextResponse.json(
        { error: 'Invite not found or does not belong to your district', code: 'FORBIDDEN' },
        { status: 403 }
      )
    }

    await cancelDistrictInvite(parsed.data.invite_id)
    return NextResponse.json({ success: true })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      { error: error.message, code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}
