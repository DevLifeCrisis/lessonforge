'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, ClipboardList, BookOpen, Trash2 } from 'lucide-react'
import { useToast } from '@/components/ui/ToastProvider'
import type { DbAssessment } from '@/lib/db/assessments'

interface AssessmentsClientProps {
  assessments: DbAssessment[]
}

export default function AssessmentsClient({ assessments: initialAssessments }: AssessmentsClientProps) {
  const [assessments, setAssessments] = useState(initialAssessments)
  const [subjectFilter, setSubjectFilter] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const router = useRouter()
  const { toast } = useToast()

  const subjects = useMemo(() => {
    const set = new Set(assessments.map(a => a.subject))
    return Array.from(set).sort()
  }, [assessments])

  const filtered = useMemo(() => {
    if (!subjectFilter) return assessments
    return assessments.filter(a => a.subject === subjectFilter)
  }, [assessments, subjectFilter])

  async function handleDelete(id: string) {
    if (!confirm('Delete this assessment? This cannot be undone.')) return
    setDeleting(id)
    try {
      const res = await fetch(`/api/assessments/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json()
        toast(data.error || 'Failed to delete', 'error')
        return
      }
      setAssessments(prev => prev.filter(a => a.id !== id))
      toast('Assessment deleted', 'success')
    } catch {
      toast('Failed to delete assessment', 'error')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Assessments</h1>
          <p className="mt-1 text-gray-500 dark:text-gray-400">Create and manage quizzes for your students</p>
        </div>
        <Link
          href="/assessments/create"
          className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          New Assessment
        </Link>
      </div>

      {/* Filter */}
      {subjects.length > 1 && (
        <div className="mb-6">
          <label htmlFor="subject-filter" className="sr-only">Filter by subject</label>
          <select
            id="subject-filter"
            value={subjectFilter}
            onChange={e => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="">All Subjects</option>
            {subjects.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      )}

      {/* Assessment list */}
      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <ClipboardList className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No assessments yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6">Create your first quiz or assessment to get started.</p>
          <Link
            href="/assessments/create"
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Create Assessment
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(assessment => (
            <div
              key={assessment.id}
              className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <button
                  onClick={() => router.push(`/assessments/${assessment.id}`)}
                  className="text-left flex-1"
                >
                  <h3 className="font-semibold text-gray-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors line-clamp-2">
                    {assessment.title}
                  </h3>
                </button>
                <span className={`ml-2 shrink-0 px-2 py-0.5 text-xs rounded-full font-medium ${
                  assessment.is_published
                    ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                    : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
                }`}>
                  {assessment.is_published ? 'Published' : 'Draft'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 mb-3 text-xs text-gray-500 dark:text-gray-400">
                <span className="inline-flex items-center gap-1 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">
                  {assessment.subject}
                </span>
                <span className="inline-flex items-center gap-1 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">
                  {assessment.grade}
                </span>
                <span className="inline-flex items-center gap-1 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">
                  {assessment.total_points} pts
                </span>
                {assessment.time_limit_minutes && (
                  <span className="inline-flex items-center gap-1 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">
                    {assessment.time_limit_minutes} min
                  </span>
                )}
              </div>

              {assessment.lesson_plan_id && (
                <div className="mb-3">
                  <Link
                    href={`/lesson/${assessment.lesson_plan_id}`}
                    className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <BookOpen className="w-3 h-3" />
                    Linked lesson plan
                  </Link>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700">
                <Link
                  href={`/assessments/${assessment.id}`}
                  className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                >
                  View / Edit
                </Link>
                <button
                  onClick={() => handleDelete(assessment.id)}
                  disabled={deleting === assessment.id}
                  className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors disabled:opacity-50"
                  aria-label="Delete assessment"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
