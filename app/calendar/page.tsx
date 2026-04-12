import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { listLessons } from '@/lib/db/lessons'
import CalendarClient from './CalendarClient'

export default async function CalendarPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const lessons = await listLessons(session.user.id)

  return <CalendarClient lessons={lessons} />
}
