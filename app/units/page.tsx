import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { listUnits } from '@/lib/db/units'
import UnitsClient from './UnitsClient'

export default async function UnitsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const units = await listUnits(session.user.id)

  return <UnitsClient units={units} />
}
