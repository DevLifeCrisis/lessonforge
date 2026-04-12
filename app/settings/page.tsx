import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getUserProfile } from '@/lib/storage'
import { supabaseAdmin } from '@/lib/supabase'
import SettingsClient from './SettingsClient'

export default async function SettingsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const [profile, supaUser] = await Promise.all([
    getUserProfile(session.user.id),
    supabaseAdmin.auth.admin.getUserById(session.user.id),
  ])

  const memberSince = supaUser.data?.user?.created_at || new Date().toISOString()

  return <SettingsClient user={session.user} profile={profile} memberSince={memberSince} />
}
