import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getUserProfile } from '@/lib/storage'
import { isDistrictAdmin } from '@/lib/db'
import AdminClient from './AdminClient'
import Link from 'next/link'
import { Building2 } from 'lucide-react'

export default async function AdminPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/auth/signin')

  const profile = await getUserProfile(session.user.id)
  if (profile?.role !== 'admin') redirect('/dashboard')

  const showDistrictLink = await isDistrictAdmin(session.user.id)

  return (
    <>
      {showDistrictLink && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <Link
            href="/admin/district"
            className="inline-flex items-center gap-2 bg-indigo-50 border border-indigo-200 rounded-xl px-5 py-3 text-sm font-medium text-indigo-700 hover:bg-indigo-100 transition-colors"
          >
            <Building2 className="w-4 h-4" />
            Open District Admin Dashboard
          </Link>
        </div>
      )}
      <AdminClient />
    </>
  )
}
