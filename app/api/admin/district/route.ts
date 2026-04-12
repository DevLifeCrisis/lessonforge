import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getUserProfile } from '@/lib/storage'
import { parseBody, z } from '@/lib/validation'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import {
  getDistrictByAdmin,
  createDistrict,
  isDistrictAdmin,
} from '@/lib/db'

// GET — fetch the district for the current admin user
export async function GET(req: NextRequest) {
  try {
    // Rate limiting
    const rl = rateLimit(getRequestIdentifier(req, 'district-get'), { limit: 30, windowMs: 60_000 })
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many requests', code: 'RATE_LIMITED' }, { status: 429 })
    }

    // Auth
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized', code: 'UNAUTHORIZED' },
        { status: 401 }
      )
    }

    // Check district admin
    const isAdmin = await isDistrictAdmin(session.user.id)
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Not a district admin', code: 'FORBIDDEN' },
        { status: 403 }
      )
    }

    const district = await getDistrictByAdmin(session.user.id)
    if (!district) {
      return NextResponse.json(
        { error: 'No district found', code: 'NOT_FOUND' },
        { status: 404 }
      )
    }

    return NextResponse.json({ district })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      { error: error.message, code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}

// POST — create a new district
const CreateDistrictSchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  seat_count: z.number().int().min(1).max(10000).optional(),
})

export async function POST(req: NextRequest) {
  try {
    // Rate limiting
    const rl = rateLimit(getRequestIdentifier(req, 'district-post'), { limit: 10, windowMs: 60_000 })
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many requests', code: 'RATE_LIMITED' }, { status: 429 })
    }

    // Auth
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized', code: 'UNAUTHORIZED' },
        { status: 401 }
      )
    }

    // CRITICAL #3: Only system admins can create districts
    const profile = await getUserProfile(session.user.id)
    if (profile?.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden', code: 'FORBIDDEN' },
        { status: 403 }
      )
    }

    // Check if admin already manages a district
    const existing = await getDistrictByAdmin(session.user.id)
    if (existing) {
      return NextResponse.json(
        { error: 'You already manage a district', code: 'ALREADY_EXISTS' },
        { status: 409 }
      )
    }

    // Validate
    const parsed = await parseBody(req, CreateDistrictSchema)
    if (!parsed.success) return parsed.response

    const district = await createDistrict({
      name: parsed.data.name,
      slug: parsed.data.slug,
      admin_user_id: session.user.id,
      seat_count: parsed.data.seat_count,
    })

    return NextResponse.json({ district }, { status: 201 })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      { error: error.message, code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}
