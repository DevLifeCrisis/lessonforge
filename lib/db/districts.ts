import { supabaseAdmin } from '../supabase'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface District {
  id: string
  name: string
  slug: string
  admin_user_id: string
  seat_count: number
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  status: 'active' | 'inactive' | 'trial'
  created_at: string
  updated_at: string
}

export interface DistrictMember {
  id: string
  district_id: string
  user_id: string
  role: 'teacher' | 'district_admin'
  invited_at: string
  joined_at: string | null
  /** Joined from profiles */
  name?: string
  email?: string
  plans_used_this_month?: number
}

export interface DistrictInvite {
  id: string
  district_id: string
  email: string
  invited_by: string
  status: 'pending' | 'accepted' | 'expired'
  created_at: string
  expires_at: string
}

export interface DistrictUsageStats {
  total_members: number
  total_plans_generated: number
  by_teacher: Array<{
    user_id: string
    name: string
    email: string
    plans_count: number
  }>
  by_subject: Array<{ subject: string; count: number }>
  by_grade: Array<{ grade: string; count: number }>
}

// ---------------------------------------------------------------------------
// District CRUD
// ---------------------------------------------------------------------------

export async function getDistrict(districtId: string): Promise<District | null> {
  const { data, error } = await supabaseAdmin
    .from('districts')
    .select('*')
    .eq('id', districtId)
    .single()

  if (error || !data) return null
  return data as District
}

export async function getDistrictByAdmin(userId: string): Promise<District | null> {
  const { data, error } = await supabaseAdmin
    .from('districts')
    .select('*')
    .eq('admin_user_id', userId)
    .single()

  if (error || !data) return null
  return data as District
}

export async function createDistrict(params: {
  name: string
  slug: string
  admin_user_id: string
  seat_count?: number
}): Promise<District> {
  const { data, error } = await supabaseAdmin
    .from('districts')
    .insert({
      name: params.name,
      slug: params.slug,
      admin_user_id: params.admin_user_id,
      seat_count: params.seat_count ?? 50,
    })
    .select()
    .single()

  if (error) throw new Error(`Failed to create district: ${error.message}`)

  // Also add the admin as a district_admin member
  await addDistrictMember(data.id, params.admin_user_id, 'district_admin')

  return data as District
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

export async function listDistrictMembers(districtId: string): Promise<DistrictMember[]> {
  const { data, error } = await supabaseAdmin
    .from('district_members')
    .select('*')
    .eq('district_id', districtId)
    .order('invited_at', { ascending: false })

  if (error || !data) return []

  // FIX #9: Batch-fetch all user profiles instead of N+1 individual calls
  const memberUserIds = data.map(m => m.user_id as string)
  const userMap = new Map<string, { email: string; name: string; plansUsedThisMonth: number }>()

  // Supabase admin listUsers doesn't support filtering by IDs, so we still need getUserById
  // but we can parallelize the calls instead of sequential iteration
  const userResults = await Promise.all(
    memberUserIds.map(id => supabaseAdmin.auth.admin.getUserById(id))
  )

  for (const result of userResults) {
    const user = result.data?.user
    if (user) {
      const meta = user.user_metadata as Record<string, unknown> | undefined
      userMap.set(user.id, {
        email: user.email || '',
        name: (meta?.name as string) || user.email?.split('@')[0] || 'Unknown',
        plansUsedThisMonth: (meta?.plansUsedThisMonth as number) || 0,
      })
    }
  }

  return data.map(member => {
    const profile = userMap.get(member.user_id as string)
    return {
      ...(member as DistrictMember),
      name: profile?.name || 'Unknown',
      email: profile?.email || '',
      plans_used_this_month: profile?.plansUsedThisMonth || 0,
    }
  })
}

export async function addDistrictMember(
  districtId: string,
  userId: string,
  role: 'teacher' | 'district_admin' = 'teacher'
): Promise<DistrictMember> {
  const { data, error } = await supabaseAdmin
    .from('district_members')
    .insert({
      district_id: districtId,
      user_id: userId,
      role,
      joined_at: new Date().toISOString(),
    })
    .select()
    .single()

  if (error) throw new Error(`Failed to add member: ${error.message}`)
  return data as DistrictMember
}

export async function removeDistrictMember(
  districtId: string,
  userId: string
): Promise<void> {
  const { error } = await supabaseAdmin
    .from('district_members')
    .delete()
    .eq('district_id', districtId)
    .eq('user_id', userId)

  if (error) throw new Error(`Failed to remove member: ${error.message}`)
}

// ---------------------------------------------------------------------------
// Invites
// ---------------------------------------------------------------------------

export async function createDistrictInvite(
  districtId: string,
  email: string,
  invitedBy: string
): Promise<DistrictInvite> {
  const { data, error } = await supabaseAdmin
    .from('district_invites')
    .upsert(
      {
        district_id: districtId,
        email,
        invited_by: invitedBy,
        status: 'pending',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      },
      { onConflict: 'district_id,email' }
    )
    .select()
    .single()

  if (error) throw new Error(`Failed to create invite: ${error.message}`)
  return data as DistrictInvite
}

export async function listDistrictInvites(districtId: string): Promise<DistrictInvite[]> {
  const { data, error } = await supabaseAdmin
    .from('district_invites')
    .select('*')
    .eq('district_id', districtId)
    .order('created_at', { ascending: false })

  if (error || !data) return []
  return data as DistrictInvite[]
}

export async function getDistrictInviteById(inviteId: string): Promise<DistrictInvite | null> {
  const { data, error } = await supabaseAdmin
    .from('district_invites')
    .select('*')
    .eq('id', inviteId)
    .single()

  if (error || !data) return null
  return data as DistrictInvite
}

export async function cancelDistrictInvite(inviteId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from('district_invites')
    .delete()
    .eq('id', inviteId)

  if (error) throw new Error(`Failed to cancel invite: ${error.message}`)
}

export async function resendDistrictInvite(inviteId: string): Promise<DistrictInvite> {
  const { data, error } = await supabaseAdmin
    .from('district_invites')
    .update({
      status: 'pending',
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .eq('id', inviteId)
    .select()
    .single()

  if (error) throw new Error(`Failed to resend invite: ${error.message}`)
  return data as DistrictInvite
}

export async function getPendingInviteByEmail(email: string): Promise<DistrictInvite | null> {
  const { data, error } = await supabaseAdmin
    .from('district_invites')
    .select('*')
    .eq('email', email)
    .eq('status', 'pending')
    .gte('expires_at', new Date().toISOString())
    .single()

  if (error || !data) return null
  return data as DistrictInvite
}

export async function acceptDistrictInvite(inviteId: string, userId: string): Promise<void> {
  // FIX #5: Only accept pending, non-expired invites
  const { data: invite, error: fetchError } = await supabaseAdmin
    .from('district_invites')
    .select('*')
    .eq('id', inviteId)
    .eq('status', 'pending')
    .gte('expires_at', new Date().toISOString())
    .single()

  if (fetchError || !invite) throw new Error('Invite not found, already used, or expired')

  // FIX #4: Check seat capacity before joining
  const district = await getDistrict(invite.district_id)
  if (!district) throw new Error('District not found')

  const currentMembers = await listDistrictMembers(district.id)
  if (currentMembers.length >= district.seat_count) {
    throw new Error('District has reached its seat limit')
  }

  // Add user as member
  await addDistrictMember(invite.district_id, userId, 'teacher')

  // Mark invite as accepted
  const { error } = await supabaseAdmin
    .from('district_invites')
    .update({ status: 'accepted' })
    .eq('id', inviteId)

  if (error) throw new Error(`Failed to accept invite: ${error.message}`)
}

// ---------------------------------------------------------------------------
// Usage / Analytics
// ---------------------------------------------------------------------------

export async function getDistrictUsageStats(districtId: string): Promise<DistrictUsageStats> {
  // Get all member user IDs
  const members = await listDistrictMembers(districtId)
  const userIds = members.map(m => m.user_id)

  if (userIds.length === 0) {
    return {
      total_members: 0,
      total_plans_generated: 0,
      by_teacher: [],
      by_subject: [],
      by_grade: [],
    }
  }

  // Query lesson plans for all district members
  const { data: plans, error } = await supabaseAdmin
    .from('lesson_plans')
    .select('user_id, subject, grade')
    .in('user_id', userIds)

  if (error) throw new Error(`Failed to fetch usage stats: ${error.message}`)

  const plansList = plans || []

  // Aggregate by teacher
  const teacherMap = new Map<string, number>()
  for (const plan of plansList) {
    teacherMap.set(plan.user_id, (teacherMap.get(plan.user_id) || 0) + 1)
  }

  const byTeacher = members
    .filter(m => m.role === 'teacher' || teacherMap.has(m.user_id))
    .map(m => ({
      user_id: m.user_id,
      name: m.name || 'Unknown',
      email: m.email || '',
      plans_count: teacherMap.get(m.user_id) || 0,
    }))
    .sort((a, b) => b.plans_count - a.plans_count)

  // Aggregate by subject
  const subjectMap = new Map<string, number>()
  for (const plan of plansList) {
    if (plan.subject) {
      subjectMap.set(plan.subject, (subjectMap.get(plan.subject) || 0) + 1)
    }
  }
  const bySubject = Array.from(subjectMap.entries())
    .map(([subject, count]) => ({ subject, count }))
    .sort((a, b) => b.count - a.count)

  // Aggregate by grade
  const gradeMap = new Map<string, number>()
  for (const plan of plansList) {
    if (plan.grade) {
      gradeMap.set(plan.grade, (gradeMap.get(plan.grade) || 0) + 1)
    }
  }
  const byGrade = Array.from(gradeMap.entries())
    .map(([grade, count]) => ({ grade, count }))
    .sort((a, b) => b.count - a.count)

  return {
    total_members: members.length,
    total_plans_generated: plansList.length,
    by_teacher: byTeacher,
    by_subject: bySubject,
    by_grade: byGrade,
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export async function isDistrictAdmin(userId: string): Promise<boolean> {
  const district = await getDistrictByAdmin(userId)
  if (district) return true

  // Also check if they're a district_admin member
  const { data } = await supabaseAdmin
    .from('district_members')
    .select('role')
    .eq('user_id', userId)
    .eq('role', 'district_admin')
    .limit(1)

  return (data?.length ?? 0) > 0
}

export async function getDistrictForUser(userId: string): Promise<District | null> {
  // First check if they're the admin
  const adminDistrict = await getDistrictByAdmin(userId)
  if (adminDistrict) return adminDistrict

  // Check membership
  const { data: membership } = await supabaseAdmin
    .from('district_members')
    .select('district_id')
    .eq('user_id', userId)
    .limit(1)
    .single()

  if (!membership) return null
  return getDistrict(membership.district_id)
}
