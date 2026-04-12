'use client'

import { useState, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, Plus, Trash2, Search, BookOpen,
  CheckCircle2, Circle, GripVertical, Loader2, ExternalLink,
} from 'lucide-react'
import { useToast } from '@/components/ui/ToastProvider'
import type { DbLessonPlan } from '@/lib/db/lessons'
import type { DbUnitPlan, DbUnitPlanLesson } from '@/lib/db/units'

interface HydratedUnitLesson extends DbUnitPlanLesson {
  lesson: DbLessonPlan | null
}

interface UnitDetailClientProps {
  unit: DbUnitPlan & { lessons: HydratedUnitLesson[] }
  allLessons: DbLessonPlan[]
}

export default function UnitDetailClient({ unit, allLessons }: UnitDetailClientProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [unitLessons, setUnitLessons] = useState(unit.lessons)
  const [showPicker, setShowPicker] = useState<number | null>(null) // day number to add to
  const [searchQuery, setSearchQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Group lessons by day
  const lessonsByDay = useMemo(() => {
    const map = new Map<number, HydratedUnitLesson[]>()
    for (const ul of unitLessons) {
      const existing = map.get(ul.day_number) || []
      existing.push(ul)
      map.set(ul.day_number, existing)
    }
    return map
  }, [unitLessons])

  // Progress
  const daysPlanned = new Set(unitLessons.map(l => l.day_number)).size
  const progressPct = Math.round((daysPlanned / unit.total_days) * 100)

  // Filter lessons for picker (exclude already added)
  const addedLessonIds = new Set(unitLessons.map(ul => ul.lesson_plan_id))
  const filteredLessons = useMemo(() => {
    return allLessons.filter(l => {
      if (addedLessonIds.has(l.id)) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        return l.title.toLowerCase().includes(q) || l.subject.toLowerCase().includes(q)
      }
      return true
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allLessons, searchQuery, unitLessons])

  const addLesson = useCallback(async (lessonId: string, dayNumber: number) => {
    setAdding(true)
    try {
      const dayLessons = lessonsByDay.get(dayNumber) || []
      const res = await fetch(`/api/units/${unit.id}/lessons`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lesson_plan_id: lessonId,
          day_number: dayNumber,
          sequence_order: dayLessons.length,
        }),
      })
      const body = await res.json() as { lesson?: DbUnitPlanLesson; error?: string }
      if (!res.ok) {
        toast(body.error || 'Failed to add lesson', 'error')
        return
      }
      // Find the full lesson data
      const lessonData = allLessons.find(l => l.id === lessonId) || null
      setUnitLessons(prev => [...prev, { ...body.lesson!, lesson: lessonData }])
      setShowPicker(null)
      setSearchQuery('')
      toast('Lesson added to unit', 'success')
    } catch {
      toast('Failed to add lesson', 'error')
    } finally {
      setAdding(false)
    }
  }, [unit.id, lessonsByDay, allLessons, toast])

  const removeLesson = useCallback(async (unitPlanLessonId: string) => {
    setRemoving(unitPlanLessonId)
    try {
      const res = await fetch(`/api/units/${unit.id}/lessons`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unit_plan_lesson_id: unitPlanLessonId }),
      })
      const body = await res.json() as { success?: boolean; error?: string }
      if (!res.ok) {
        toast(body.error || 'Failed to remove lesson', 'error')
        return
      }
      setUnitLessons(prev => prev.filter(ul => ul.id !== unitPlanLessonId))
      toast('Lesson removed from unit', 'success')
    } catch {
      toast('Failed to remove lesson', 'error')
    } finally {
      setRemoving(null)
    }
  }, [unit.id, toast])

  const deleteUnit = useCallback(async () => {
    if (!confirm('Are you sure you want to delete this unit plan? This cannot be undone.')) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/units/${unit.id}`, { method: 'DELETE' })
      if (!res.ok) {
        toast('Failed to delete unit plan', 'error')
        return
      }
      toast('Unit plan deleted', 'success')
      router.push('/units')
    } catch {
      toast('Failed to delete unit plan', 'error')
    } finally {
      setDeleting(false)
    }
  }, [unit.id, router, toast])

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Back + Header */}
      <div className="mb-8">
        <Link
          href="/units"
          className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Units
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-1">
              {unit.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
              <span>{unit.subject}</span>
              <span className="text-gray-300 dark:text-gray-600">|</span>
              <span>{unit.grade}</span>
              <span className="text-gray-300 dark:text-gray-600">|</span>
              <span>{unit.total_days} day{unit.total_days !== 1 ? 's' : ''}</span>
            </div>
            {unit.description && (
              <p className="text-gray-600 dark:text-gray-400 text-sm mt-2">{unit.description}</p>
            )}
          </div>
          <button
            onClick={deleteUnit}
            disabled={deleting}
            className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 px-3 py-2 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            {deleting ? 'Deleting...' : 'Delete Unit'}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-8">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Unit Progress
          </span>
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {daysPlanned} of {unit.total_days} days planned
          </span>
        </div>
        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
          <div
            className="bg-indigo-600 h-2.5 rounded-full transition-all"
            style={{ width: `${Math.min(100, progressPct)}%` }}
          />
        </div>
      </div>

      {/* Day-by-Day Timeline */}
      <div className="space-y-4">
        {Array.from({ length: unit.total_days }, (_, i) => i + 1).map(dayNum => {
          const dayLessons = lessonsByDay.get(dayNum) || []
          const hasLessons = dayLessons.length > 0

          return (
            <div
              key={dayNum}
              className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden"
            >
              {/* Day Header */}
              <div className="flex items-center justify-between px-5 py-3 bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-3">
                  {hasLessons ? (
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                  ) : (
                    <Circle className="w-5 h-5 text-gray-300 dark:text-gray-600" />
                  )}
                  <span className="font-semibold text-gray-900 dark:text-white text-sm">
                    Day {dayNum}
                  </span>
                  {dayLessons.length > 0 && (
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {dayLessons.length} lesson{dayLessons.length !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setShowPicker(showPicker === dayNum ? null : dayNum)}
                  className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 px-2 py-1 rounded-lg transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  Add Lesson
                </button>
              </div>

              {/* Day Lessons */}
              {dayLessons.length > 0 && (
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {dayLessons.map(ul => (
                    <div key={ul.id} className="flex items-center gap-3 px-5 py-3">
                      <GripVertical className="w-4 h-4 text-gray-300 dark:text-gray-600 flex-shrink-0" />
                      <BookOpen className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-900 dark:text-white truncate">
                          {ul.lesson?.title || 'Unknown Lesson'}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {ul.lesson?.subject} - {ul.lesson?.grade}
                          {ul.lesson?.duration && ` - ${ul.lesson.duration}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {ul.lesson && (
                          <Link
                            href={`/lesson/${ul.lesson_plan_id}`}
                            className="text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 p-1"
                            title="View lesson"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
                        <button
                          onClick={() => removeLesson(ul.id)}
                          disabled={removing === ul.id}
                          className="text-gray-400 hover:text-red-600 dark:hover:text-red-400 p-1"
                          title="Remove from unit"
                        >
                          {removing === ul.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Lesson Picker */}
              {showPicker === dayNum && (
                <div className="border-t border-gray-200 dark:border-gray-700 p-4 bg-gray-50 dark:bg-gray-800/30">
                  <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search your lessons..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[40px]"
                    />
                  </div>

                  {filteredLessons.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-3">
                      {allLessons.length === 0
                        ? 'No lessons found. Create lessons first.'
                        : 'No matching lessons. Try a different search or create a new lesson.'}
                    </p>
                  ) : (
                    <div className="space-y-1 max-h-[200px] overflow-y-auto">
                      {filteredLessons.slice(0, 10).map(lesson => (
                        <button
                          key={lesson.id}
                          onClick={() => addLesson(lesson.id, dayNum)}
                          disabled={adding}
                          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white dark:hover:bg-gray-800 transition-colors text-left"
                        >
                          <BookOpen className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm text-gray-900 dark:text-white truncate">
                              {lesson.title}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">
                              {lesson.subject} - {lesson.grade}
                            </div>
                          </div>
                          {adding ? (
                            <Loader2 className="w-4 h-4 text-gray-400 animate-spin flex-shrink-0" />
                          ) : (
                            <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
                    <Link
                      href="/create"
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Generate a new lesson
                    </Link>
                    <button
                      onClick={() => {
                        setShowPicker(null)
                        setSearchQuery('')
                      }}
                      className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}

              {/* Empty state for day */}
              {!hasLessons && showPicker !== dayNum && (
                <div className="px-5 py-6 text-center">
                  <p className="text-sm text-gray-400 dark:text-gray-500">
                    No lessons assigned to this day yet
                  </p>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Unit Objectives */}
      {unit.objectives && (
        <div className="mt-8 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-2">Unit Objectives</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{unit.objectives}</p>
        </div>
      )}
    </div>
  )
}
