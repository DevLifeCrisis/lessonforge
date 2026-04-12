import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { isDistrictAdmin } from '@/lib/db'
import DistrictDashboardClient from './DistrictDashboardClient'

export default async function DistrictAdminPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const hasAccess = await isDistrictAdmin(session.user.id)
  if (!hasAccess) redirect('/dashboard')

  return <DistrictDashboardClient />
}
