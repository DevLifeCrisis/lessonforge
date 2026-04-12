import { supabaseAdmin } from '../supabase'

export interface DbSubscription {
  id: string
  user_id: string
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  plan: 'starter' | 'professional' | 'district'
  status: 'active' | 'inactive' | 'trialing' | 'past_due' | 'canceled'
  current_period_start: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  created_at: string
  updated_at: string
}

export async function getSubscription(
  userId: string
): Promise<DbSubscription | null> {
  const { data, error } = await supabaseAdmin
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .single()

  if (error || !data) return null
  return data as DbSubscription
}

export async function upsertSubscription(sub: {
  user_id: string
  plan?: string
  status?: string
  stripe_customer_id?: string | null
  stripe_subscription_id?: string | null
  current_period_start?: string | null
  current_period_end?: string | null
  cancel_at_period_end?: boolean
}): Promise<DbSubscription | null> {
  const { data, error } = await supabaseAdmin
    .from('subscriptions')
    .upsert(
      {
        user_id: sub.user_id,
        plan: sub.plan ?? 'starter',
        status: sub.status ?? 'inactive',
        stripe_customer_id: sub.stripe_customer_id ?? null,
        stripe_subscription_id: sub.stripe_subscription_id ?? null,
        current_period_start: sub.current_period_start ?? null,
        current_period_end: sub.current_period_end ?? null,
        cancel_at_period_end: sub.cancel_at_period_end ?? false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select()
    .single()

  if (error) {
    console.error('[db/subscriptions] upsertSubscription error:', error.message)
    return null
  }
  return data as DbSubscription
}

export async function updateSubscriptionStatus(
  userId: string,
  status: DbSubscription['status']
): Promise<DbSubscription | null> {
  const { data, error } = await supabaseAdmin
    .from('subscriptions')
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .select()
    .single()

  if (error) {
    console.error('[db/subscriptions] updateSubscriptionStatus error:', error.message)
    return null
  }
  return data as DbSubscription
}
