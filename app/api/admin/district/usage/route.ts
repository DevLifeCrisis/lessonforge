import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { getDistrictByAdmin, getDistrictUsageStats } from '@/lib/db'

// GET — usage analytics for the district
export async function GET(req: NextRequest) {
  try {
    // Rate limiting
    const rl = rateLimit(getRequestIdentifier(req, 'district-usage-get'), { limit: 30, windowMs: 60_000 })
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

    const district = await getDistrictByAdmin(session.user.id)
    if (!district) {
      return NextResponse.json(
        { error: 'Not a district admin', code: 'FORBIDDEN' },
        { status: 403 }
      )
    }

    const stats = await getDistrictUsageStats(district.id)
    return NextResponse.json({ stats })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      { error: error.message, code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}
