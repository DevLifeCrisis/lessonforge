import { supabaseAdmin } from '../supabase'

export interface DbProfile {
  id: string
  email: string
  name: string | null
  role: 'teacher' | 'admin' | 'district_admin'
  created_at: string
  updated_at: string
}

export async function getProfile(userId: string): Promise<DbProfile | null> {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single()

  if (error || !data) return null
  return data as DbProfile
}

export async function upsertProfile(profile: {
  id: string
  email: string
  name?: string | null
  role?: string
}): Promise<DbProfile | null> {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .upsert(
      {
        id: profile.id,
        email: profile.email,
        name: profile.name ?? null,
        role: profile.role ?? 'teacher',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select()
    .single()

  if (error) {
    console.error('[db/profiles] upsertProfile error:', error.message)
    return null
  }
  return data as DbProfile
}

export async function updateProfile(
  userId: string,
  updates: { name?: string; role?: string }
): Promise<DbProfile | null> {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select()
    .single()

  if (error) {
    console.error('[db/profiles] updateProfile error:', error.message)
    return null
  }
  return data as DbProfile
}
