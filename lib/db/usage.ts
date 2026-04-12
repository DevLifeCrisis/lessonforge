import { supabaseAdmin } from '../supabase'

export interface DbUsage {
  id: string
  user_id: string
  period_start: string
  plans_generated: number
  burst_plans_used: number
  created_at: string
}

export interface DbBurstBalance {
  id: string
  user_id: string
  balance: number
  updated_at: string
}

function getCurrentPeriodStart(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}

export async function getUsage(userId: string): Promise<DbUsage | null> {
  const periodStart = getCurrentPeriodStart()

  const { data, error } = await supabaseAdmin
    .from('usage')
    .select('*')
    .eq('user_id', userId)
    .eq('period_start', periodStart)
    .single()

  if (error || !data) return null
  return data as DbUsage
}

export async function ensureUsageRow(userId: string): Promise<DbUsage | null> {
  const periodStart = getCurrentPeriodStart()

  const { data, error } = await supabaseAdmin
    .from('usage')
    .upsert(
      {
        user_id: userId,
        period_start: periodStart,
        plans_generated: 0,
        burst_plans_used: 0,
      },
      { onConflict: 'user_id,period_start' }
    )
    .select()
    .single()

  if (error) {
    console.error('[db/usage] ensureUsageRow error:', error.message)
    return null
  }
  return data as DbUsage
}

export async function incrementPlansGenerated(userId: string): Promise<void> {
  const periodStart = getCurrentPeriodStart()

  // Upsert to ensure row exists, then increment
  await supabaseAdmin
    .from('usage')
    .upsert(
      {
        user_id: userId,
        period_start: periodStart,
        plans_generated: 1,
        burst_plans_used: 0,
      },
      { onConflict: 'user_id,period_start', ignoreDuplicates: true }
    )

  await supabaseAdmin.rpc('increment_plans_generated' as never, {
    p_user_id: userId,
    p_period_start: periodStart,
  }).then(({ error }) => {
    // If RPC doesn't exist, fall back to manual increment
    if (error) {
      return incrementPlansGeneratedManual(userId, periodStart)
    }
  })
}

async function incrementPlansGeneratedManual(
  userId: string,
  periodStart: string
): Promise<void> {
  const existing = await supabaseAdmin
    .from('usage')
    .select('plans_generated')
    .eq('user_id', userId)
    .eq('period_start', periodStart)
    .single()

  if (existing.data) {
    await supabaseAdmin
      .from('usage')
      .update({ plans_generated: existing.data.plans_generated + 1 })
      .eq('user_id', userId)
      .eq('period_start', periodStart)
  }
}

export async function incrementBurstUsed(userId: string): Promise<void> {
  const periodStart = getCurrentPeriodStart()

  const existing = await supabaseAdmin
    .from('usage')
    .select('burst_plans_used')
    .eq('user_id', userId)
    .eq('period_start', periodStart)
    .single()

  if (existing.data) {
    await supabaseAdmin
      .from('usage')
      .update({ burst_plans_used: existing.data.burst_plans_used + 1 })
      .eq('user_id', userId)
      .eq('period_start', periodStart)
  }
}

export async function getBurstBalance(
  userId: string
): Promise<DbBurstBalance | null> {
  const { data, error } = await supabaseAdmin
    .from('burst_balances')
    .select('*')
    .eq('user_id', userId)
    .single()

  if (error || !data) return null
  return data as DbBurstBalance
}

export async function upsertBurstBalance(
  userId: string,
  balance: number
): Promise<DbBurstBalance | null> {
  const { data, error } = await supabaseAdmin
    .from('burst_balances')
    .upsert(
      {
        user_id: userId,
        balance,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select()
    .single()

  if (error) {
    console.error('[db/usage] upsertBurstBalance error:', error.message)
    return null
  }
  return data as DbBurstBalance
}

export async function decrementBurstBalance(userId: string): Promise<void> {
  const existing = await getBurstBalance(userId)
  if (existing && existing.balance > 0) {
    await supabaseAdmin
      .from('burst_balances')
      .update({
        balance: existing.balance - 1,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
  }
}

export async function addBurstPlans(
  userId: string,
  amount: number
): Promise<void> {
  const existing = await getBurstBalance(userId)
  const currentBalance = existing?.balance ?? 0

  await supabaseAdmin
    .from('burst_balances')
    .upsert(
      {
        user_id: userId,
        balance: currentBalance + amount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
}
