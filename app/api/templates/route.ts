import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { rateLimit, getRequestIdentifier } from '@/lib/rateLimit'
import { safeErrorResponse } from '@/lib/safe-error'
import { parseBody } from '@/lib/validation'
import { listTemplates, createTemplate } from '@/lib/db/templates'

const createTemplateSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().min(1).max(2000),
  grade: z.string().min(1).max(100),
  subject: z.string().min(1).max(100),
  objectives: z.string().max(10000).nullable().optional(),
  materials: z.string().max(10000).nullable().optional(),
  activities: z.string().max(10000).nullable().optional(),
  assessment: z.string().max(10000).nullable().optional(),
  differentiation: z.string().max(10000).nullable().optional(),
  duration: z.string().max(100).nullable().optional(),
  category: z.string().max(100).optional(),
  is_premium: z.boolean().optional(),
}).strict()

export async function GET(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'templates-list')
    const rl = await rateLimit(identifier, { limit: 60, windowMs: 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 })
    }

    const url = new URL(req.url)
    const filters = {
      subject: url.searchParams.get('subject') || undefined,
      grade: url.searchParams.get('grade') || undefined,
      category: url.searchParams.get('category') || undefined,
      search: url.searchParams.get('search') || undefined,
    }

    const templates = await listTemplates(filters)
    return NextResponse.json({ templates })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to load templates.')
  }
}

export async function POST(req: NextRequest) {
  try {
    const identifier = getRequestIdentifier(req, 'templates-create')
    const rl = await rateLimit(identifier, { limit: 10, windowMs: 60 * 1000 })
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      )
    }

    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 })
    }

    // Admin only
    if (session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden — admin only', code: 'FORBIDDEN' }, { status: 403 })
    }

    const parsed = await parseBody(req, createTemplateSchema)
    if (parsed.error) return parsed.error

    const template = await createTemplate({
      ...parsed.data,
      objectives: parsed.data.objectives ?? null,
      materials: parsed.data.materials ?? null,
      activities: parsed.data.activities ?? null,
      assessment: parsed.data.assessment ?? null,
      differentiation: parsed.data.differentiation ?? null,
      duration: parsed.data.duration ?? null,
      category: parsed.data.category ?? 'general',
      is_premium: parsed.data.is_premium ?? false,
      created_by: session.user.id,
    })

    if (!template) {
      return NextResponse.json(
        { error: 'Failed to create template', code: 'CREATE_FAILED' },
        { status: 500 }
      )
    }

    return NextResponse.json({ template }, { status: 201 })
  } catch (err) {
    return safeErrorResponse(err, 'Failed to create template.')
  }
}
