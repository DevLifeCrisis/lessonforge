# LessonDeck Architecture Specification
**Date:** 2026-04-12
**Author:** Cortana (Architecture Review)
**Version:** 1.0

---

## 1. Current State Assessment

### 1.1 System Overview

LessonDeck is an AI-powered lesson planning platform for K-12 teachers. The application generates standards-aligned lesson plans using OpenAI GPT-4, stores them in Supabase Storage as individual JSON files, and exports them to PDF/PPTX/DOCX formats.

**Stack:**
- **Runtime:** Next.js 16.1.6 (App Router) on React 19.2.3
- **Auth:** NextAuth v4 (Credentials provider) delegating to Supabase Auth
- **Database:** Supabase Auth `user_metadata` (no relational tables in use)
- **Storage:** Supabase Storage bucket `lesson-plans` (JSON files per user)
- **AI:** OpenAI GPT-4 via direct HTTP (no SDK)
- **Export:** @react-pdf/renderer (PDF), pptxgenjs (PPTX), docx (DOCX)
- **Editor:** TipTap (StarterKit + Placeholder)
- **Styling:** Tailwind CSS v4 with PostCSS
- **Icons:** lucide-react
- **Payments:** None (placeholder mailto links)

### 1.2 What Exists

| Layer | Status | Notes |
|-------|--------|-------|
| Landing page | Complete | Full marketing page with pricing, testimonials, PTA section |
| Auth (signin/signup) | Functional | Credentials-only, no email verification, no password reset |
| Dashboard | Functional | Stats, recent plans, usage meter, referral card |
| Lesson creation | Functional | Form -> GPT-4 -> save to storage |
| Lesson editor | Functional | TipTap WYSIWYG with toolbar |
| Lesson library | Functional | Search, filter by grade/subject |
| Export (PDF/PPTX/DOCX) | Functional | Branded templates, server-side rendering |
| Admin panel | Basic | User list, activate/deactivate subscriptions |
| Settings page | Display-only | Shows profile/subscription/referral info |
| Rate limiting | In-memory | Non-distributed, resets on deploy |
| Input sanitization | Basic | Topic/field length limits, control char stripping |

### 1.3 What Is Broken

1. **No payment integration.** Subscription activation is a mailto link. Users cannot self-serve purchase.
2. **Data stored in user_metadata.** All profile data (role, subscription, usage counts, referral codes, burst plans) is crammed into Supabase Auth's `user_metadata` field. This is a race-condition-prone key-value bag with no transactional guarantees.
3. **Lesson plans stored as JSON files.** No querying, no indexing, no relationships. Listing plans requires downloading every file's metadata. N+1 problem in `listLessonPlans()` -- iterates files sequentially.
4. **JWT tokens cache stale data.** Session data (subscription status, plans used) is written to JWT at login and never refreshed until the user re-authenticates. A user activated by admin won't see it until they sign out and back in.
5. **Signup iterates ALL users.** Referral code lookup in `/api/signup` calls `listUsers()` and iterates to find a matching referral code. This is O(n) and will break at scale.
6. **No middleware protection.** Every API route manually checks `getServerSession`. No shared auth middleware, no CSRF protection, no CSP headers.
7. **Database types defined but unused.** `lib/supabase.ts` exports a `Database` type with `profiles`, `lesson_plans`, and `referrals` tables, but no code uses these tables. They may not exist.

### 1.4 What Is Missing

- **Stripe integration** (payments, subscriptions, webhooks)
- **Email verification** and **password reset**
- **Admin CRUD** (edit users, manage burst plans, view usage analytics)
- **Google Classroom integration**
- **Unit plans / calendar view**
- **Assessment/quiz builder**
- **Dark mode**
- **CSP headers, CORS policy, security headers**
- **Environment variable validation**
- **Error boundary / global error handling**
- **Loading states on server components**
- **Accessibility audit**
- **Test suite** (zero tests)
- **CI/CD pipeline**
- **Monitoring / error tracking** (Sentry, etc.)

---

## 2. Architecture Analysis

### 2.1 Database Schema Review

**Current state:** No relational database is in use. The TypeScript types in `lib/supabase.ts` define three tables (`profiles`, `lesson_plans`, `referrals`) but they appear to be aspirational -- all data lives in:
- `supabase.auth.users.user_metadata` (profile, subscription, usage)
- `supabase.storage.lesson-plans/{userId}/{planId}.json` (lesson content)

**Problems:**
- No ACID transactions for usage tracking (race conditions on concurrent plan generation)
- No way to query across users (admin reporting requires listing all auth users)
- No referral tracking table (referrals live in user_metadata)
- No audit trail for subscription changes
- Storage listing is O(n) per user -- will degrade at 50+ plans per user

### 2.2 Auth Flow Analysis

```
User -> NextAuth (Credentials) -> supabaseAdmin.auth.signInWithPassword()
     -> JWT callback (writes user_metadata to token)
     -> Session callback (exposes token fields to client)
```

**Issues:**
1. **Dual auth system.** NextAuth wraps Supabase Auth but adds no value. Supabase Auth handles password hashing, session management, and email flows natively. NextAuth is an unnecessary layer that:
   - Caches stale subscription data in JWT
   - Prevents using Supabase's built-in email verification
   - Prevents using Supabase RLS (since API routes use service_role key)
2. **No email verification.** `email_confirm: true` in signup bypasses verification entirely.
3. **No password reset flow.** Not even a "forgot password" link.
4. **Admin check is fragile.** Admin role stored in user_metadata, checked by fetching user from Supabase Admin API on every request.

### 2.3 API Route Inventory

| Route | Method | Auth | Rate Limited | Description |
|-------|--------|------|-------------|-------------|
| `/api/auth/[...nextauth]` | GET/POST | NextAuth | No | Auth endpoints |
| `/api/signup` | POST | Public | Yes (5/15min) | User registration |
| `/api/generate` | POST | Session | Yes (20/hr) | AI lesson generation |
| `/api/lessons` | GET | Session | No | List user's plans |
| `/api/lessons/[id]` | GET/PUT/DELETE | Session | No | CRUD single plan |
| `/api/profile` | GET/PATCH | Session | No | Get/update profile |
| `/api/admin/users` | GET | Admin | No | List all users |
| `/api/admin/activate` | POST | Admin | No | Toggle subscription |
| `/api/export/pdf` | POST | Session | No | Generate PDF |
| `/api/export/pptx` | POST | Session | No | Generate PPTX |
| `/api/export/docx` | POST | Session | No | Generate DOCX |

**Missing routes (needed for 66 issues):**
- `/api/stripe/checkout` -- create checkout session
- `/api/stripe/webhook` -- handle Stripe events
- `/api/stripe/portal` -- customer billing portal
- `/api/admin/users/[id]` -- individual user management
- `/api/admin/analytics` -- usage analytics
- `/api/password/reset` -- password reset flow
- `/api/password/update` -- password update

### 2.4 Frontend Component Tree

```
RootLayout
  SessionProvider (next-auth)
  Navbar
  (pages)
    / -> LandingPage (static marketing)
    /auth/signin -> SignInPage (Suspense -> SignInForm)
    /auth/signup -> SignUpPage (Suspense -> SignUpForm)
    /dashboard -> DashboardPage (server) -> DashboardClient
      UsageMeter
      LessonPlanCard[]
    /create -> CreatePage (server) -> CreateClient
    /library -> LibraryPage (server) -> LibraryClient
      LessonPlanCard[]
    /lesson/[id] -> LessonPage (server) -> LessonClient
      TipTap EditorContent
    /settings -> SettingsPage (server) -> SettingsClient
    /admin -> AdminPage (server, admin-only) -> AdminClient
```

**Pattern:** Server components fetch data, pass to `*Client` components. Clean separation.

### 2.5 Storage Architecture

**Current:** JSON files in Supabase Storage (`lesson-plans` bucket).

```
lesson-plans/
  {userId}/
    {planId}.json    <- Full lesson plan object
    {planId}.json
  {userId2}/
    {planId}.json
```

**Why this is wrong:**
1. **No queryability.** Cannot search across plans, filter by subject/grade, or aggregate usage stats.
2. **N+1 loading.** `listLessonPlans` lists files, then downloads each one individually.
3. **No partial updates.** Updating a title requires downloading, parsing, modifying, and re-uploading the entire JSON blob.
4. **No sharing model.** Plans are siloed per user. No path to collaborative features or district-wide libraries.
5. **No backup/migration path.** Storage files are not included in Supabase database backups.

### 2.6 Third-Party Integrations

| Service | Status | Notes |
|---------|--------|-------|
| OpenAI GPT-4 | Active | Direct HTTP, no SDK, has demo fallback |
| Supabase Auth | Active | Used for user management, wrapped by NextAuth |
| Supabase Storage | Active | JSON file storage for lesson plans |
| Stripe | Missing | Referenced in pricing but not integrated |
| Google Classroom | Missing | Referenced in marketing copy |
| Unsplash | Active | Image URLs for marketing/UI, referenced via next.config.ts |

---

## 3. Target Architecture

### 3.1 Recommended Database Schema

Migrate ALL data from user_metadata and Storage JSON to relational Supabase tables.

```sql
-- Users profile table (extends auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  role TEXT NOT NULL DEFAULT 'teacher' CHECK (role IN ('teacher', 'admin', 'district_admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Subscriptions (Stripe-driven)
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  plan TEXT NOT NULL DEFAULT 'starter' CHECK (plan IN ('starter', 'professional', 'district')),
  status TEXT NOT NULL DEFAULT 'inactive' CHECK (status IN ('active', 'inactive', 'trialing', 'past_due', 'canceled')),
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

-- Usage tracking (monthly)
CREATE TABLE public.usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  plans_generated INTEGER NOT NULL DEFAULT 0,
  burst_plans_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, period_start)
);

-- Burst plan balance
CREATE TABLE public.burst_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  balance INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

-- Lesson plans (migrated from JSON storage)
CREATE TABLE public.lesson_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  grade TEXT NOT NULL,
  subject TEXT NOT NULL,
  standards_state TEXT NOT NULL,
  topic TEXT NOT NULL,
  duration TEXT,
  objectives TEXT,
  materials TEXT,
  activities TEXT,
  assessment TEXT,
  differentiation TEXT,
  html_content TEXT,
  is_archived BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Referrals
CREATE TABLE public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES public.profiles(id),
  referred_user_id UUID REFERENCES public.profiles(id),
  referral_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired')),
  bonus_awarded BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_lesson_plans_user_id ON public.lesson_plans(user_id);
CREATE INDEX idx_lesson_plans_subject ON public.lesson_plans(subject);
CREATE INDEX idx_lesson_plans_grade ON public.lesson_plans(grade);
CREATE INDEX idx_lesson_plans_created ON public.lesson_plans(created_at DESC);
CREATE INDEX idx_usage_user_period ON public.usage(user_id, period_start);
CREATE INDEX idx_referrals_code ON public.referrals(referral_code);
CREATE INDEX idx_subscriptions_stripe ON public.subscriptions(stripe_customer_id);

-- RLS Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.burst_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

-- Users can read/update their own profile
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Users can CRUD their own lesson plans
CREATE POLICY "Users read own plans" ON public.lesson_plans
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own plans" ON public.lesson_plans
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own plans" ON public.lesson_plans
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own plans" ON public.lesson_plans
  FOR DELETE USING (auth.uid() = user_id);

-- Users can read their own subscription
CREATE POLICY "Users read own subscription" ON public.subscriptions
  FOR SELECT USING (auth.uid() = user_id);

-- Users can read their own usage
CREATE POLICY "Users read own usage" ON public.usage
  FOR SELECT USING (auth.uid() = user_id);
```

### 3.2 Auth Architecture Recommendation

**Recommendation: Migrate to pure Supabase Auth. Remove NextAuth.**

Rationale:
1. NextAuth Credentials provider adds a JWT caching layer that causes stale session data
2. Supabase Auth provides email verification, password reset, and magic links natively
3. Supabase Auth sessions enable RLS, which eliminates the need for service_role key in every API route
4. Reduces dependency count and attack surface

**Migration path:**
1. Create Supabase Auth helper (`lib/supabase-auth.ts`) with server/client clients
2. Replace NextAuth session checks with Supabase `getUser()` in server components
3. Replace `SessionProvider` with Supabase auth state listener
4. Enable Supabase email verification and password reset flows
5. Remove `next-auth` and `@auth/supabase-adapter` packages

### 3.3 API Design Patterns

```
/api/
  auth/           <- Remove (handled by Supabase Auth directly)
  signup/         <- Keep but simplify (Supabase handles user creation)
  generate/       <- Keep (AI generation + usage tracking)
  lessons/        <- Migrate to Supabase DB queries
    [id]/
  profile/        <- Migrate to profiles table
  export/
    pdf/
    pptx/
    docx/
  admin/
    users/
    users/[id]/
    analytics/
  stripe/
    checkout/     <- New: create Checkout Session
    webhook/      <- New: handle Stripe events
    portal/       <- New: redirect to Customer Portal
```

**Shared middleware pattern:**
```typescript
// lib/api-middleware.ts
export async function withAuth(req: NextRequest): Promise<{ user: User } | NextResponse>
export async function withAdmin(req: NextRequest): Promise<{ user: User } | NextResponse>
export async function withRateLimit(req: NextRequest, config: RateLimitConfig): Promise<void | NextResponse>
```

### 3.4 State Management

Current approach is sound: server components fetch data, pass to client components as props. No global state library needed.

**Additions:**
- Use React Server Actions for mutations (save, delete) instead of manual `fetch()` calls
- Use `revalidatePath()` / `revalidateTag()` for cache invalidation after mutations
- Use Supabase Realtime for admin dashboard live updates (optional, P3)

### 3.5 File/Media Storage Strategy

After migration to relational tables, Supabase Storage is only needed for:
- User-uploaded attachments (future feature)
- Generated export files (if caching is desired)
- Static assets

Lesson plan content moves to `public.lesson_plans` table columns.

### 3.6 Deployment Architecture

```
                    +-------------------+
                    |   Vercel (Edge)   |
                    |  Next.js 16 App   |
                    +--------+----------+
                             |
              +--------------+--------------+
              |              |              |
     +--------v---+  +------v------+  +----v--------+
     | Supabase   |  | OpenAI API  |  | Stripe API  |
     | - Auth     |  | GPT-4       |  | - Checkout  |
     | - Database |  |             |  | - Webhooks  |
     | - Storage  |  |             |  | - Portal    |
     +------------+  +-------------+  +-------------+
```

### 3.7 Caching Strategy

| Resource | Cache Location | TTL | Invalidation |
|----------|---------------|-----|-------------|
| Session/user data | Supabase Auth (server) | Per-request | Automatic |
| Lesson plan list | Next.js Data Cache | 60s | `revalidateTag('lessons')` on mutation |
| Individual lesson | Next.js Data Cache | 60s | `revalidateTag('lesson-{id}')` on save |
| Profile/usage data | Next.js Data Cache | 30s | `revalidatePath('/dashboard')` on generation |
| Landing page | Static (ISR) | Indefinite | Redeploy |
| Export files | None (generated on-demand) | N/A | N/A |

### 3.8 Rate Limiting Architecture

**Current:** In-memory Map. Resets on every Vercel cold start/redeploy.

**Target:** Upstash Redis (serverless-compatible).

| Endpoint | Limit | Window |
|----------|-------|--------|
| `/api/signup` | 5 | 15 min |
| `/api/generate` | 20 | 1 hour |
| `/api/export/*` | 30 | 1 hour |
| `/api/auth/*` | 10 | 5 min |
| `/api/admin/*` | 100 | 1 hour |
| `/api/stripe/webhook` | Exempt | N/A |

---

## 4. Epic Breakdown

### Epic 1: `epic/security-hardening` (P0)
**Description:** Address all security vulnerabilities -- CSP headers, input validation, CSRF protection, secret rotation, admin route hardening.
**Dependencies:** None
**Scope:** M
**Issues:** SEC-* category from the 66 issues
**Key work:**
- Add CSP, X-Frame-Options, X-Content-Type-Options headers via `next.config.ts`
- Validate all environment variables at startup
- Add CSRF token to all mutation endpoints
- Audit admin endpoints for privilege escalation
- Remove service_role key exposure to client bundle
- Add request body size limits

### Epic 2: `epic/database-migration` (P0)
**Description:** Migrate from user_metadata + JSON storage to relational Supabase tables. This unblocks every other epic.
**Dependencies:** None
**Scope:** XL
**Key work:**
- Create all tables with RLS policies (schema above)
- Write migration scripts to move existing data
- Create `lib/db.ts` with typed query functions
- Update all API routes to use database queries
- Backfill existing lesson plans from Storage to `lesson_plans` table
- Verify and remove Storage dependency for lesson data

### Epic 3: `epic/auth-hardening` (P0)
**Description:** Migrate from NextAuth to pure Supabase Auth. Add email verification, password reset, and session refresh.
**Dependencies:** `epic/database-migration` (profiles table must exist)
**Scope:** L
**Key work:**
- Remove NextAuth, implement Supabase Auth helpers
- Add email verification flow (signup -> verify email -> activate)
- Add password reset flow (forgot password -> email -> reset)
- Implement session refresh (no more stale JWT data)
- Update all protected routes to use Supabase session
- Hardcode admin emails in config (defense in depth)

### Epic 4: `epic/stripe-integration` (P0)
**Description:** Full Stripe integration -- checkout, subscription management, webhooks, burst pack purchases.
**Dependencies:** `epic/database-migration` (subscriptions table), `epic/auth-hardening` (stable user identity)
**Scope:** XL
**Key work:**
- Create Stripe products/prices (Starter $9.99/mo, Professional $19.99/mo, District custom, Burst $5)
- Implement `/api/stripe/checkout` (create Checkout Session)
- Implement `/api/stripe/webhook` (handle subscription lifecycle events)
- Implement `/api/stripe/portal` (customer self-service billing)
- Replace mailto links with real checkout flows
- Add subscription status checks to generation endpoint
- Handle trial periods (7-day free trial)
- Burst pack one-time purchase flow

### Epic 5: `epic/admin-dashboard` (P1)
**Description:** Full admin panel with user management, subscription management, analytics, and bulk operations.
**Dependencies:** `epic/database-migration`, `epic/stripe-integration`
**Scope:** L
**Key work:**
- User detail view (edit name, role, subscription)
- Grant/revoke burst plans
- Usage analytics (plans generated by day/week/month, by subject/grade)
- Subscription metrics (MRR, churn, conversion rate)
- User search and filtering
- Bulk activation for district onboarding
- Admin-only accounts list (protect the three admin emails)

### Epic 6: `epic/ui-polish` (P1)
**Description:** Dark mode, accessibility fixes, responsive improvements, loading states, error boundaries.
**Dependencies:** None (can start in parallel)
**Scope:** L
**Key work:**
- Implement dark mode toggle (Tailwind `dark:` classes)
- Add `loading.tsx` files to all route segments
- Add `error.tsx` error boundaries to all route segments
- Accessibility audit (WCAG 2.1 AA): color contrast, focus rings, ARIA labels, skip navigation
- Fix dynamic Tailwind class names (e.g., `bg-${stat.color}-100` -- these won't work with Tailwind JIT)
- Add skeleton loading states for async content
- Mobile responsive testing across all pages
- Toast notification system (replace `alert()` calls)

### Epic 7: `epic/lesson-engine` (P2)
**Description:** Enhanced lesson plan features -- templates, unit plans, calendar view, AI improvements.
**Dependencies:** `epic/database-migration`
**Scope:** XL
**Key work:**
- Lesson plan templates (common frameworks: 5E, Madeline Hunter, UbD)
- Unit plan builder (sequence of related lessons)
- Calendar view for scheduling lessons
- AI model selection (GPT-4 vs GPT-4 Turbo vs GPT-3.5 by tier)
- Regenerate individual sections (just the assessment, just the activities)
- Custom prompt templates per subject area
- Standards database integration (actual CCSS/NGSS/state standards, not just "aligned to" text)

### Epic 8: `epic/assessments` (P2)
**Description:** Quiz builder, rubric generator, student tracking.
**Dependencies:** `epic/database-migration`, `epic/lesson-engine`
**Scope:** L
**Key work:**
- Quiz/assessment builder (multiple choice, short answer, rubric-based)
- Tie assessments to lesson plans
- Student roster management (optional)
- Grade tracking per assessment
- Export assessments to PDF

### Epic 9: `epic/integrations` (P3)
**Description:** Google Classroom, LMS connectors, future third-party integrations.
**Dependencies:** `epic/auth-hardening`, `epic/lesson-engine`
**Scope:** XL
**Key work:**
- Google Classroom API integration (OAuth, push lesson plans)
- Canvas LMS API integration
- Schoology API integration
- Google Drive export
- Share-by-link for lesson plans

### Epic 10: `epic/infrastructure` (P1)
**Description:** CI/CD, monitoring, testing, environment management, deployment hardening.
**Dependencies:** None (can start in parallel)
**Scope:** M
**Key work:**
- Environment variable validation (Zod schema at startup)
- Error tracking (Sentry integration)
- CI pipeline (GitHub Actions: lint, type-check, test, build)
- Upstash Redis for distributed rate limiting
- Vercel deployment configuration (preview, staging, production)
- Database migration tooling (Supabase CLI migrations)
- Structured logging

---

## 5. Migration Plan: JSON Storage to Relational Tables

### Phase 1: Schema Creation (Day 1)
1. Create all tables via Supabase migration
2. Apply RLS policies
3. Create indexes

### Phase 2: Dual-Write (Day 2-3)
1. Update `saveLessonPlan()` to write to BOTH Storage and `lesson_plans` table
2. Update `updateLessonPlan()` to write to BOTH
3. Update `deleteLessonPlan()` to delete from BOTH
4. This ensures no data loss during migration

### Phase 3: Backfill (Day 3-4)
1. Write a backfill script that:
   a. Lists all users via Supabase Admin API
   b. For each user, lists all files in their Storage folder
   c. Downloads each JSON file
   d. Inserts into `lesson_plans` table (skip if already exists)
   e. Creates `profiles` row from user_metadata
   f. Creates `usage` row from user_metadata.plansUsedThisMonth
   g. Creates `burst_balances` row from user_metadata.burstPlans
2. Run backfill in staging first, verify counts match
3. Run in production

### Phase 4: Read Migration (Day 4-5)
1. Update `getLessonPlan()` to read from `lesson_plans` table
2. Update `listLessonPlans()` to query table (with pagination!)
3. Update `getUserProfile()` to read from `profiles` + `subscriptions` + `usage` tables
4. Verify all reads return identical data to Storage reads
5. Deploy

### Phase 5: Cleanup (Day 6-7)
1. Remove Storage writes from save/update/delete
2. Remove Storage read fallbacks
3. Remove `lib/storage.ts` (replace with `lib/db.ts`)
4. Keep Storage bucket as archived backup for 30 days
5. Delete Storage bucket after verification period

### Rollback Plan
- Phase 2 dual-write ensures Storage always has latest data
- If database reads fail, revert to Storage reads (feature flag)
- Backfill script is idempotent (can re-run safely)

---

## 6. Recommended Development Order

```
Wave 1 (Weeks 1-2):  epic/security-hardening + epic/infrastructure
Wave 2 (Weeks 2-4):  epic/database-migration
Wave 3 (Weeks 4-6):  epic/auth-hardening + epic/stripe-integration (parallel)
Wave 4 (Weeks 6-8):  epic/admin-dashboard + epic/ui-polish (parallel)
Wave 5 (Weeks 8-12): epic/lesson-engine
Wave 6 (Weeks 12+):  epic/assessments + epic/integrations
```

**Rationale:** Security and infrastructure first because they're zero-dependency and reduce risk. Database migration second because it unblocks everything. Auth and Stripe in parallel because they share the subscription model but can be built independently. Admin and UI polish are customer-facing improvements that need the database. Lesson engine and beyond are feature growth.

---

## 7. Top Architectural Risks

1. **JSON Storage is a scaling cliff.** At ~100 plans per user, the N+1 download pattern will cause timeouts. Migration to relational tables is mandatory before growth.

2. **No payment system = no revenue.** The product has pricing on the landing page but no way to collect money. Stripe integration is a revenue-critical P0.

3. **Stale JWT sessions will cause support tickets.** Users activated by admin won't see their status update without signing out. This will be the #1 support complaint.

4. **In-memory rate limiting is no rate limiting.** Vercel's serverless model means every cold start resets the rate limit map. A motivated attacker can generate unlimited AI completions.

5. **Dynamic Tailwind class names are silently broken.** Several components use template literals like `` `bg-${stat.color}-100` `` which Tailwind's JIT compiler cannot detect. These classes are not being generated. The dashboard stats cards have no background colors.
