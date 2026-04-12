# LessonDeck Build Specification
**Date:** 2026-04-12
**Author:** Cortana
**Applies to:** All development on LessonDeck from this date forward

---

## 1. Shared Patterns

### 1.1 Auth Middleware

Every API route MUST use the shared auth middleware. No inline `getServerSession` calls.

```typescript
// lib/auth-middleware.ts

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

const ADMIN_EMAILS = [
  'mrnorthbound@gmail.com',
  'mludwiko@gmail.com',
  'james@harristechpartners.com',
]

export interface AuthContext {
  userId: string
  email: string
  role: 'teacher' | 'admin' | 'district_admin'
}

export async function requireAuth(req: NextRequest): Promise<AuthContext | NextResponse> {
  const supabase = createServerClient(/* ... */)
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  return {
    userId: user.id,
    email: user.email!,
    role: profile?.role || 'teacher',
  }
}

export async function requireAdmin(req: NextRequest): Promise<AuthContext | NextResponse> {
  const result = await requireAuth(req)
  if (result instanceof NextResponse) return result

  if (result.role !== 'admin' || !ADMIN_EMAILS.includes(result.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  return result
}
```

**Usage in every API route:**
```typescript
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req)
  if (auth instanceof NextResponse) return auth
  // auth.userId, auth.email, auth.role are now available
}
```

### 1.2 Input Validation

All API routes MUST validate input with Zod. No raw `await req.json()` casting.

```typescript
// lib/validation.ts
import { z } from 'zod'
import { NextResponse } from 'next/server'

export function parseBody<T>(schema: z.ZodSchema<T>, body: unknown):
  { success: true; data: T } | { success: false; response: NextResponse } {
  const result = schema.safeParse(body)
  if (!result.success) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Validation failed', details: result.error.flatten().fieldErrors },
        { status: 400 }
      ),
    }
  }
  return { success: true, data: result.data }
}
```

**Example:**
```typescript
const GenerateSchema = z.object({
  grade: z.string().min(1).max(100),
  subject: z.string().min(1).max(100),
  standardsState: z.string().min(1).max(100),
  topic: z.string().min(1).max(500),
  duration: z.string().max(100).optional(),
})

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req)
  if (auth instanceof NextResponse) return auth

  const parsed = parseBody(GenerateSchema, await req.json())
  if (!parsed.success) return parsed.response

  const { grade, subject, standardsState, topic, duration } = parsed.data
  // ...
}
```

### 1.3 Error Responses

All API errors MUST use consistent format:

```typescript
// Success
{ success: true, data: { ... } }

// Error
{ error: 'Human-readable message', code: 'MACHINE_CODE', details?: { ... } }
```

Error codes:
- `UNAUTHORIZED` (401)
- `FORBIDDEN` (403)
- `NOT_FOUND` (404)
- `VALIDATION_FAILED` (400)
- `RATE_LIMITED` (429)
- `PAYMENT_REQUIRED` (402)
- `INTERNAL_ERROR` (500)

### 1.4 Rate Limiting

```typescript
// lib/rate-limit.ts
// Use Upstash Redis (@upstash/ratelimit) for distributed rate limiting
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

const redis = Redis.fromEnv()

export const rateLimiters = {
  signup: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(5, '15 m') }),
  generate: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(20, '1 h') }),
  export: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(30, '1 h') }),
  auth: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10, '5 m') }),
}
```

### 1.5 Database Queries

All database access MUST go through typed query functions in `lib/db/`.

```
lib/db/
  index.ts          <- re-exports
  profiles.ts       <- getProfile, updateProfile, etc.
  lessons.ts        <- getLessons, createLesson, updateLesson, deleteLesson
  subscriptions.ts  <- getSubscription, updateSubscription
  usage.ts          <- getUsage, incrementUsage, resetMonthlyUsage
  referrals.ts      <- createReferral, redeemReferral
```

No raw Supabase queries in API routes or components. All queries go through `lib/db/`.

---

## 2. File Naming Conventions

### 2.1 Directory Structure

```
app/
  (marketing)/          <- Route group for public pages
    page.tsx            <- Landing page
    pricing/page.tsx
  (auth)/               <- Route group for auth pages
    auth/signin/page.tsx
    auth/signup/page.tsx
    auth/forgot-password/page.tsx
    auth/reset-password/page.tsx
  (app)/                <- Route group for authenticated pages
    dashboard/
      page.tsx          <- Server component (data fetch)
      DashboardClient.tsx  <- Client component (interactivity)
      loading.tsx       <- Skeleton loader
      error.tsx         <- Error boundary
    create/
    library/
    lesson/[id]/
    settings/
    admin/
  api/
    generate/route.ts
    lessons/route.ts
    lessons/[id]/route.ts
    profile/route.ts
    admin/users/route.ts
    admin/users/[id]/route.ts
    admin/analytics/route.ts
    stripe/checkout/route.ts
    stripe/webhook/route.ts
    stripe/portal/route.ts
    export/pdf/route.ts
    export/pptx/route.ts
    export/docx/route.ts
  layout.tsx
  globals.css
components/
  ui/                   <- Generic UI components (Button, Input, Card, etc.)
  lesson/               <- Lesson-specific components (LessonPlanCard, LessonEditor)
  admin/                <- Admin-specific components
  layout/               <- Layout components (Navbar, Footer, Sidebar)
  Navbar.tsx
  SessionProvider.tsx   <- Remove after Supabase Auth migration
lib/
  auth-middleware.ts    <- Shared auth helpers
  validation.ts         <- Zod validation helpers
  rate-limit.ts         <- Upstash rate limiting
  ai.ts                 <- OpenAI integration
  stripe.ts             <- Stripe integration
  constants.ts          <- App constants (grades, subjects, states, pricing)
  db/                   <- Database query functions
    index.ts
    profiles.ts
    lessons.ts
    subscriptions.ts
    usage.ts
    referrals.ts
  supabase/
    server.ts           <- Server-side Supabase client
    client.ts           <- Client-side Supabase client
    middleware.ts        <- Supabase auth middleware for Next.js
types/
  database.ts           <- Generated Supabase types
  lesson.ts             <- Lesson plan types
  subscription.ts       <- Subscription/payment types
```

### 2.2 Naming Rules

- **Files:** kebab-case for utilities (`auth-middleware.ts`), PascalCase for components (`DashboardClient.tsx`)
- **Server page components:** `page.tsx` (Next.js convention)
- **Client components:** `*Client.tsx` pattern (already established, keep it)
- **API routes:** `route.ts` (Next.js convention)
- **Types:** PascalCase interfaces, camelCase for type aliases
- **Database columns:** snake_case
- **API request/response fields:** camelCase
- **CSS classes:** Tailwind utility-first, no custom class names except for TipTap overrides
- **Environment variables:** SCREAMING_SNAKE_CASE with prefix: `NEXT_PUBLIC_` for client, plain for server

---

## 3. API Route Structure

Every API route follows this template:

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth-middleware'
import { parseBody } from '@/lib/validation'
import { rateLimiters } from '@/lib/rate-limit'
import { z } from 'zod'

const RequestSchema = z.object({
  // ...
})

export async function POST(req: NextRequest) {
  try {
    // 1. Rate limiting
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown'
    const { success } = await rateLimiters.generate.limit(ip)
    if (!success) {
      return NextResponse.json({ error: 'Rate limited', code: 'RATE_LIMITED' }, { status: 429 })
    }

    // 2. Auth
    const auth = await requireAuth(req)
    if (auth instanceof NextResponse) return auth

    // 3. Validation
    const parsed = parseBody(RequestSchema, await req.json())
    if (!parsed.success) return parsed.response

    // 4. Business logic
    const result = await doTheThing(auth.userId, parsed.data)

    // 5. Response
    return NextResponse.json({ success: true, data: result })
  } catch (err) {
    console.error('[POST /api/route-name]', err)
    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}
```

Order is always: Rate Limit -> Auth -> Validate -> Execute -> Respond.

---

## 4. Component Organization

### 4.1 Server/Client Split

The existing pattern is correct and MUST be maintained:
- `page.tsx` = Server Component (fetches data, checks auth, redirects)
- `*Client.tsx` = Client Component (receives data as props, handles interactivity)

**Rules:**
- Server components MUST NOT import `'use client'` modules directly
- Client components MUST NOT make database queries
- Data flows ONE direction: server -> client (via props)
- Mutations go through API routes or Server Actions

### 4.2 Component Props

All component props MUST be typed with explicit interfaces:

```typescript
interface DashboardClientProps {
  user: { id: string; name: string; email: string }
  profile: Profile
  recentPlans: LessonPlan[]
  totalPlans: number
}
```

No `any`, no `Record<string, unknown>` in component props.

### 4.3 Tailwind Dynamic Classes

**NEVER use template literals for Tailwind class names.** Tailwind JIT cannot detect them.

BAD:
```typescript
<div className={`bg-${color}-100 text-${color}-600`}>
```

GOOD:
```typescript
const colorMap = {
  indigo: 'bg-indigo-100 text-indigo-600',
  green: 'bg-green-100 text-green-600',
  amber: 'bg-amber-100 text-amber-600',
  purple: 'bg-purple-100 text-purple-600',
}
<div className={colorMap[color]}>
```

---

## 5. Testing Requirements

### 5.1 Minimum Coverage

| Category | Tool | Minimum Coverage |
|----------|------|-----------------|
| API routes | Vitest + Supertest | 80% |
| Database queries | Vitest + Supabase test helpers | 90% |
| Auth middleware | Vitest | 100% |
| Validation schemas | Vitest | 100% |
| React components | Vitest + React Testing Library | 60% |
| E2E critical paths | Playwright | Signup, login, generate, export |

### 5.2 Test File Location

Tests live next to the code they test:
```
lib/db/lessons.ts
lib/db/lessons.test.ts

app/api/generate/route.ts
app/api/generate/route.test.ts

components/LessonPlanCard.tsx
components/LessonPlanCard.test.tsx
```

### 5.3 Required Tests Before Merge

Every PR MUST include tests for:
- New API routes (happy path + error cases)
- New database queries
- New validation schemas
- Bug fixes (regression test proving the fix)

---

## 6. PR/Review Workflow

### 6.1 Branch Naming

```
epic/<epic-name>           <- Long-lived epic branch
epic/<epic-name>/issue-42  <- Feature branch off epic
fix/<description>          <- Hotfix directly to main
```

### 6.2 PR Requirements

Every PR MUST have:
1. **Title:** `[EPIC-NAME] Brief description` (e.g., `[stripe-integration] Add checkout session API`)
2. **Description:** What changed, why, how to test
3. **Tests:** Pass CI (lint + type-check + tests)
4. **Review:** At least one approval before merge
5. **No secrets:** No API keys, tokens, or credentials in code

### 6.3 Merge Strategy

- Epic branches merge to `main` via squash merge
- Feature branches merge to epic branch via regular merge
- `main` is always deployable

### 6.4 Commit Messages

```
<type>: <short description>

<optional body>

Types: feat, fix, refactor, test, docs, chore, style
```

Examples:
- `feat: add Stripe checkout session API`
- `fix: resolve stale JWT session after admin activation`
- `refactor: migrate lesson storage from JSON to Supabase table`

---

## 7. Environment Variables

### 7.1 Required Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Auth
NEXTAUTH_SECRET=           # Remove after Supabase Auth migration
NEXTAUTH_URL=              # Remove after Supabase Auth migration

# OpenAI
OPENAI_API_KEY=

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# Rate Limiting (Upstash)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Monitoring
SENTRY_DSN=

# App
NEXT_PUBLIC_APP_URL=
```

### 7.2 Validation

All environment variables MUST be validated at build time:

```typescript
// lib/env.ts
import { z } from 'zod'

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  OPENAI_API_KEY: z.string().startsWith('sk-'),
  STRIPE_SECRET_KEY: z.string().startsWith('sk_'),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_'),
  // ...
})

export const env = envSchema.parse(process.env)
```

---

## 8. Security Checklist (Per-PR)

- [ ] No secrets in code or comments
- [ ] All user input validated with Zod
- [ ] Auth middleware applied to all protected routes
- [ ] Admin routes use `requireAdmin()` (checks role AND email allowlist)
- [ ] No `dangerouslySetInnerHTML` without sanitization
- [ ] Export endpoints validate that user owns the requested plan
- [ ] Rate limiting applied to all public and generation endpoints
- [ ] Error responses do not leak stack traces or internal details

---

## 9. Stripe Integration Patterns

### 9.1 Products and Prices

| Product | Price ID Pattern | Amount | Interval |
|---------|-----------------|--------|----------|
| Starter | `price_starter_monthly` | $9.99 | monthly |
| Professional | `price_pro_monthly` | $19.99 | monthly |
| District | Custom | Per-seat | annual |
| Burst Pack | `price_burst_5` | $5.00 | one-time |

### 9.2 Webhook Events to Handle

| Event | Action |
|-------|--------|
| `checkout.session.completed` | Create/activate subscription, create profile link |
| `customer.subscription.updated` | Update subscription status/plan |
| `customer.subscription.deleted` | Deactivate subscription |
| `invoice.payment_succeeded` | Log payment, reset monthly usage |
| `invoice.payment_failed` | Mark subscription as `past_due` |

### 9.3 Subscription Lifecycle

```
Signup -> Free (inactive)
  -> Checkout -> Stripe creates subscription
  -> Webhook (checkout.session.completed) -> Mark active in DB
  -> Monthly invoice -> Webhook (invoice.payment_succeeded) -> Reset usage
  -> Cancel -> Webhook (customer.subscription.deleted) -> Mark inactive
  -> Resubscribe -> New checkout -> Active again
```

---

## 10. Pricing Tier Limits

| Feature | Starter ($9.99/mo) | Professional ($19.99/mo) | District (Custom) |
|---------|-------------------|------------------------|-------------------|
| Plans/month | 15 | 50 | Unlimited |
| AI Model | GPT-3.5 Turbo | GPT-4 | GPT-4 |
| Export formats | PDF only | PDF + PPTX + DOCX | All + Google Classroom |
| Burst packs | $5/5 plans | $5/5 plans | Included |
| Templates | Basic | All | All + Custom |
| Support | Email | Priority email | Dedicated |
