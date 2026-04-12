import { supabaseAdmin } from '../supabase'

export interface DbReferral {
  id: string
  referrer_id: string
  referred_user_id: string | null
  referral_code: string
  status: 'pending' | 'completed' | 'expired'
  bonus_awarded: boolean
  created_at: string
}

export async function createReferral(referral: {
  referrer_id: string
  referral_code: string
  referred_user_id?: string | null
  status?: string
  bonus_awarded?: boolean
}): Promise<DbReferral | null> {
  const { data, error } = await supabaseAdmin
    .from('referrals')
    .insert({
      referrer_id: referral.referrer_id,
      referral_code: referral.referral_code,
      referred_user_id: referral.referred_user_id ?? null,
      status: referral.status ?? 'pending',
      bonus_awarded: referral.bonus_awarded ?? false,
    })
    .select()
    .single()

  if (error) {
    console.error('[db/referrals] createReferral error:', error.message)
    return null
  }
  return data as DbReferral
}

export async function findReferralByCode(
  code: string
): Promise<DbReferral | null> {
  const { data, error } = await supabaseAdmin
    .from('referrals')
    .select('*')
    .eq('referral_code', code)
    .limit(1)
    .single()

  if (error || !data) return null
  return data as DbReferral
}

export async function getReferralsByReferrer(
  referrerId: string
): Promise<DbReferral[]> {
  const { data, error } = await supabaseAdmin
    .from('referrals')
    .select('*')
    .eq('referrer_id', referrerId)
    .order('created_at', { ascending: false })

  if (error || !data) return []
  return data as DbReferral[]
}

export async function completeReferral(
  referralId: string,
  referredUserId: string
): Promise<void> {
  await supabaseAdmin
    .from('referrals')
    .update({
      referred_user_id: referredUserId,
      status: 'completed',
      bonus_awarded: true,
    })
    .eq('id', referralId)
}

export async function findReferrerByCode(
  code: string
): Promise<{ referrer_id: string } | null> {
  const { data, error } = await supabaseAdmin
    .from('referrals')
    .select('referrer_id')
    .eq('referral_code', code)
    .limit(1)
    .single()

  if (error || !data) return null
  return data as { referrer_id: string }
}
