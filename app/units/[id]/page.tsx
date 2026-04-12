import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getUnit } from '@/lib/db/units'
import { listLessons, getLessonById } from '@/lib/db/lessons'
import UnitDetailClient from './UnitDetailClient'

interface UnitDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function UnitDetailPage({ params }: UnitDetailPageProps) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const { id } = await params
  const unit = await getUnit(session.user.id, id)

  if (!unit) {
    redirect('/units')
  }

  // Hydrate lesson details
  const lessonDetails = await Promise.all(
    unit.lessons.map(async (ul) => {
      const lesson = await getLessonById(session.user.id, ul.lesson_plan_id)
      return { ...ul, lesson }
    })
  )

  // Get all user lessons for the search picker
  const allLessons = await listLessons(session.user.id)

  return (
    <UnitDetailClient
      unit={{ ...unit, lessons: lessonDetails }}
      allLessons={allLessons}
    />
  )
}
