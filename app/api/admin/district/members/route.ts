import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { parseBody, z } from '@/lib/validation'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import {
  getDistrictByAdmin,
  listDistrictMembers,
  createDistrictInvite,
  removeDistrictMember,
} from '@/lib/db'

async function requireDistrictAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return { error: 'Unauthorized', status: 401 }

  const district = await getDistrictByAdmin(session.user.id)
  if (!district) return { error: 'Not a district admin', status: 403 }

  return { district, userId: session.user.id }
}

// GET — list all members of the admin's district
export async function GET(req: NextRequest) {
  try {
    // Rate limiting
    const rl = rateLimit(getRequestIdentifier(req, 'district-members-get'), { limit: 30, windowMs: 60_000 })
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

    const members = await listDistrictMembers(auth.district.id)
    return NextResponse.json({ members })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      { error: error.message, code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}

// POST — invite a new member by email
const InviteMemberSchema = z.object({
  email: z.string().email(),
})

export async function POST(req: NextRequest) {
  try {
    // Rate limiting
    const rl = rateLimit(getRequestIdentifier(req, 'district-members-post'), { limit: 30, windowMs: 60_000 })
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

    const parsed = await parseBody(req, InviteMemberSchema)
    if (!parsed.success) return parsed.response

    // Check seat capacity
    const members = await listDistrictMembers(auth.district.id)
    if (members.length >= auth.district.seat_count) {
      return NextResponse.json(
        { error: 'Seat limit reached', code: 'SEAT_LIMIT' },
        { status: 400 }
      )
    }

    const invite = await createDistrictInvite(
      auth.district.id,
      parsed.data.email,
      auth.userId
    )

    return NextResponse.json({ invite }, { status: 201 })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      { error: error.message, code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}

// DELETE — remove a member
const RemoveMemberSchema = z.object({
  user_id: z.string().uuid(),
})

export async function DELETE(req: NextRequest) {
  try {
    // Rate limiting
    const rl = rateLimit(getRequestIdentifier(req, 'district-members-delete'), { limit: 30, windowMs: 60_000 })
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

    const parsed = await parseBody(req, RemoveMemberSchema)
    if (!parsed.success) return parsed.response

    // Prevent removing yourself
    if (parsed.data.user_id === auth.userId) {
      return NextResponse.json(
        { error: 'Cannot remove yourself', code: 'SELF_REMOVE' },
        { status: 400 }
      )
    }

    // CRITICAL #2: Prevent removing the primary district administrator
    if (parsed.data.user_id === auth.district.admin_user_id) {
      return NextResponse.json(
        { error: 'Cannot remove the district administrator', code: 'ADMIN_PROTECTED' },
        { status: 403 }
      )
    }

    await removeDistrictMember(auth.district.id, parsed.data.user_id)
    return NextResponse.json({ success: true })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      { error: error.message, code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}
