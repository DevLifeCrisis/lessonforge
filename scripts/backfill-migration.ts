/**
 * Backfill Migration Script
 * -------------------------
 * Migrates existing data from:
 *   - auth.users.user_metadata → profiles, subscriptions, usage, burst_balances
 *   - Supabase Storage JSON files → lesson_plans table
 *
 * Idempotent: uses ON CONFLICT DO NOTHING / upsert patterns.
 * Safe to re-run.
 *
 * Usage:
 *   npx tsx scripts/backfill-migration.ts
 *
 * Required env vars:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY as fallback)
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

const BUCKET = 'lesson-plans'

interface BackfillStats {
  usersProcessed: number
  profilesCreated: number
  subscriptionsCreated: number
  usageRowsCreated: number
  burstBalancesCreated: number
  lessonPlansCreated: number
  referralsCreated: number
  errors: string[]
}

async function backfill(): Promise<void> {
  const stats: BackfillStats = {
    usersProcessed: 0,
    profilesCreated: 0,
    subscriptionsCreated: 0,
    usageRowsCreated: 0,
    burstBalancesCreated: 0,
    lessonPlansCreated: 0,
    referralsCreated: 0,
    errors: [],
  }

  console.log('Starting backfill migration...')
  console.log(`Supabase URL: ${supabaseUrl}`)
  console.log('')

  // 1. List all users
  const { data: usersData, error: usersError } = await supabase.auth.admin.listUsers()
  if (usersError || !usersData) {
    console.error('Failed to list users:', usersError?.message)
    process.exit(1)
  }

  const users = usersData.users
  console.log(`Found ${users.length} users to process.`)
  console.log('')

  for (const user of users) {
    stats.usersProcessed++
    const meta = (user.user_metadata || {}) as Record<string, unknown>
    const userId = user.id
    const email = user.email || ''

    console.log(`[${stats.usersProcessed}/${users.length}] Processing user ${email} (${userId})`)

    // 2. Upsert profile
    try {
      const { error } = await supabase
        .from('profiles')
        .upsert(
          {
            id: userId,
            email,
            name: (meta.name as string) || null,
            role: (meta.role as string) || 'teacher',
          },
          { onConflict: 'id' }
        )
      if (error) throw error
      stats.profilesCreated++
    } catch (err) {
      const msg = `Profile upsert failed for ${userId}: ${(err as Error).message}`
      console.error(`  ERROR: ${msg}`)
      stats.errors.push(msg)
      // Skip dependent rows if profile fails
      continue
    }

    // 3. Upsert subscription
    try {
      const subscriptionStatus = (meta.subscriptionStatus as string) || 'inactive'
      const statusMap: Record<string, string> = {
        active: 'active',
        inactive: 'inactive',
        trial: 'trialing',
      }
      const { error } = await supabase
        .from('subscriptions')
        .upsert(
          {
            user_id: userId,
            plan: 'starter',
            status: statusMap[subscriptionStatus] || 'inactive',
          },
          { onConflict: 'user_id' }
        )
      if (error) throw error
      stats.subscriptionsCreated++
    } catch (err) {
      const msg = `Subscription upsert failed for ${userId}: ${(err as Error).message}`
      console.error(`  ERROR: ${msg}`)
      stats.errors.push(msg)
    }

    // 4. Upsert usage row for current month
    try {
      const now = new Date()
      const periodStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
      const plansUsed = (meta.plansUsedThisMonth as number) || 0

      const { error } = await supabase
        .from('usage')
        .upsert(
          {
            user_id: userId,
            period_start: periodStart,
            plans_generated: plansUsed,
            burst_plans_used: 0,
          },
          { onConflict: 'user_id,period_start' }
        )
      if (error) throw error
      stats.usageRowsCreated++
    } catch (err) {
      const msg = `Usage upsert failed for ${userId}: ${(err as Error).message}`
      console.error(`  ERROR: ${msg}`)
      stats.errors.push(msg)
    }

    // 5. Upsert burst balance
    try {
      const burstPlans = (meta.burstPlans as number) || 0
      const { error } = await supabase
        .from('burst_balances')
        .upsert(
          {
            user_id: userId,
            balance: burstPlans,
          },
          { onConflict: 'user_id' }
        )
      if (error) throw error
      stats.burstBalancesCreated++
    } catch (err) {
      const msg = `Burst balance upsert failed for ${userId}: ${(err as Error).message}`
      console.error(`  ERROR: ${msg}`)
      stats.errors.push(msg)
    }

    // 6. Upsert referral row
    try {
      const referralCode = (meta.referralCode as string) || `REF${userId.substring(0, 6).toUpperCase()}`
      const { error } = await supabase
        .from('referrals')
        .upsert(
          {
            referrer_id: userId,
            referral_code: referralCode,
            status: 'pending',
            bonus_awarded: false,
          },
          { onConflict: 'referrer_id,referral_code' } // best-effort dedup
        )
      // Ignore unique constraint violations (idempotent)
      if (error && !error.message.includes('duplicate') && !error.message.includes('unique')) {
        throw error
      }
      stats.referralsCreated++
    } catch (err) {
      const msg = `Referral upsert failed for ${userId}: ${(err as Error).message}`
      console.error(`  ERROR: ${msg}`)
      stats.errors.push(msg)
    }

    // 7. Migrate lesson plans from Storage
    try {
      const { data: files, error: listError } = await supabase.storage
        .from(BUCKET)
        .list(userId, { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } })

      if (listError) {
        console.log(`  No storage folder for user ${userId} (expected for new users)`)
        continue
      }

      const jsonFiles = (files || []).filter(f => f.name.endsWith('.json'))
      console.log(`  Found ${jsonFiles.length} lesson plan files`)

      for (const file of jsonFiles) {
        const planId = file.name.replace('.json', '')
        const path = `${userId}/${file.name}`

        try {
          const { data: blob, error: dlError } = await supabase.storage
            .from(BUCKET)
            .download(path)

          if (dlError || !blob) {
            stats.errors.push(`Download failed: ${path}`)
            continue
          }

          const text = await blob.text()
          const plan = JSON.parse(text) as Record<string, unknown>

          const { error: insertError } = await supabase
            .from('lesson_plans')
            .upsert(
              {
                id: (plan.id as string) || planId,
                user_id: userId,
                title: (plan.title as string) || 'Untitled',
                grade: (plan.grade as string) || '',
                subject: (plan.subject as string) || '',
                standards_state: (plan.standardsState as string) || '',
                topic: (plan.topic as string) || '',
                duration: (plan.duration as string) || null,
                objectives: (plan.objectives as string) || null,
                materials: (plan.materials as string) || null,
                activities: (plan.activities as string) || null,
                assessment: (plan.assessment as string) || null,
                differentiation: (plan.differentiation as string) || null,
                html_content: (plan.htmlContent as string) || null,
                is_archived: false,
                created_at: (plan.createdAt as string) || new Date().toISOString(),
                updated_at: (plan.updatedAt as string) || new Date().toISOString(),
              },
              { onConflict: 'id' }
            )

          if (insertError) {
            stats.errors.push(`Lesson insert failed for ${path}: ${insertError.message}`)
          } else {
            stats.lessonPlansCreated++
          }
        } catch (err) {
          stats.errors.push(`Lesson migration failed for ${path}: ${(err as Error).message}`)
        }
      }
    } catch (err) {
      const msg = `Storage listing failed for ${userId}: ${(err as Error).message}`
      console.error(`  ERROR: ${msg}`)
      stats.errors.push(msg)
    }
  }

  // Print summary
  console.log('')
  console.log('=== BACKFILL COMPLETE ===')
  console.log(`Users processed:       ${stats.usersProcessed}`)
  console.log(`Profiles created:      ${stats.profilesCreated}`)
  console.log(`Subscriptions created: ${stats.subscriptionsCreated}`)
  console.log(`Usage rows created:    ${stats.usageRowsCreated}`)
  console.log(`Burst balances:        ${stats.burstBalancesCreated}`)
  console.log(`Lesson plans migrated: ${stats.lessonPlansCreated}`)
  console.log(`Referrals created:     ${stats.referralsCreated}`)
  console.log(`Errors:                ${stats.errors.length}`)

  if (stats.errors.length > 0) {
    console.log('')
    console.log('--- ERRORS ---')
    for (const e of stats.errors) {
      console.log(`  - ${e}`)
    }
  }
}

backfill().catch((err) => {
  console.error('Fatal error during backfill:', err)
  process.exit(1)
})
