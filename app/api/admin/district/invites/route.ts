import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { parseBody, z } from '@/lib/validation'
import {
  getDistrictByAdmin,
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
export async function GET() {
  try {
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
    const auth = await requireDistrictAdmin()
    if ('error' in auth) {
      return NextResponse.json(
        { error: auth.error, code: 'AUTH_ERROR' },
        { status: auth.status }
      )
    }

    const parsed = await parseBody(req, ResendInviteSchema)
    if (!parsed.success) return parsed.response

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
    const auth = await requireDistrictAdmin()
    if ('error' in auth) {
      return NextResponse.json(
        { error: auth.error, code: 'AUTH_ERROR' },
        { status: auth.status }
      )
    }

    const parsed = await parseBody(req, CancelInviteSchema)
    if (!parsed.success) return parsed.response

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
