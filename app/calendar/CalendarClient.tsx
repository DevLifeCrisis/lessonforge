'use client'

import { useState, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Calendar, Clock, BookOpen, X } from 'lucide-react'
import { useToast } from '@/components/ui/ToastProvider'
import type { DbLessonPlan } from '@/lib/db/lessons'

// Subject → color mapping for visual differentiation
const SUBJECT_COLORS: Record<string, string> = {
  'Mathematics': 'bg-blue-500',
  'English Language Arts': 'bg-purple-500',
  'Science': 'bg-green-500',
  'Social Studies': 'bg-amber-500',
  'History': 'bg-orange-500',
  'Geography': 'bg-teal-500',
  'Art': 'bg-pink-500',
  'Music': 'bg-rose-500',
  'Physical Education': 'bg-red-500',
  'Computer Science': 'bg-cyan-500',
  'Foreign Language': 'bg-indigo-500',
  'Health': 'bg-emerald-500',
  'Library/Media': 'bg-violet-500',
}

function getSubjectColor(subject: string): string {
  return SUBJECT_COLORS[subject] || 'bg-gray-500'
}

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(year, month, 1).getDay()
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

type ViewMode = 'month' | 'week'

interface CalendarClientProps {
  lessons: DbLessonPlan[]
}

export default function CalendarClient({ lessons: initialLessons }: CalendarClientProps) {
  const { toast } = useToast()
  const [lessons, setLessons] = useState(initialLessons)
  const [viewMode, setViewMode] = useState<ViewMode>('month')
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [dragLessonId, setDragLessonId] = useState<string | null>(null)
  const [scheduling, setScheduling] = useState(false)

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  // Build a map of date → lessons
  const lessonsByDate = useMemo(() => {
    const map = new Map<string, DbLessonPlan[]>()
    for (const lesson of lessons) {
      if (lesson.scheduled_date) {
        const dateKey = lesson.scheduled_date.split('T')[0]
        const existing = map.get(dateKey) || []
        existing.push(lesson)
        map.set(dateKey, existing)
      }
    }
    return map
  }, [lessons])

  // Unscheduled lessons
  const unscheduledLessons = useMemo(() => {
    return lessons.filter(l => !l.scheduled_date)
  }, [lessons])

  // Navigate
  const goBack = useCallback(() => {
    setCurrentDate(prev => {
      const d = new Date(prev)
      if (viewMode === 'month') {
        d.setMonth(d.getMonth() - 1)
      } else {
        d.setDate(d.getDate() - 7)
      }
      return d
    })
  }, [viewMode])

  const goForward = useCallback(() => {
    setCurrentDate(prev => {
      const d = new Date(prev)
      if (viewMode === 'month') {
        d.setMonth(d.getMonth() + 1)
      } else {
        d.setDate(d.getDate() + 7)
      }
      return d
    })
  }, [viewMode])

  const goToday = useCallback(() => {
    setCurrentDate(new Date())
  }, [])

  // Schedule a lesson to a date
  const scheduleLesson = useCallback(async (lessonId: string, date: string | null) => {
    setScheduling(true)
    try {
      const res = await fetch('/api/lessons/schedule', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lessonId, scheduledDate: date }),
      })
      const body = await res.json() as { lesson?: DbLessonPlan; error?: string }
      if (!res.ok) {
        toast(body.error || 'Failed to schedule lesson', 'error')
        return
      }
      // Update local state
      setLessons(prev =>
        prev.map(l => l.id === lessonId ? { ...l, scheduled_date: date } : l)
      )
      toast(date ? 'Lesson scheduled' : 'Lesson unscheduled', 'success')
    } catch {
      toast('Failed to schedule lesson', 'error')
    } finally {
      setScheduling(false)
    }
  }, [toast])

  // Drag handlers
  const handleDragStart = useCallback((lessonId: string) => {
    setDragLessonId(lessonId)
  }, [])

  const handleDrop = useCallback((date: string) => {
    if (dragLessonId && !scheduling) {
      scheduleLesson(dragLessonId, date)
    }
    setDragLessonId(null)
  }, [dragLessonId, scheduling, scheduleLesson])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
  }, [])

  // Get week dates for week view
  const weekDates = useMemo(() => {
    const start = new Date(currentDate)
    start.setDate(start.getDate() - start.getDay())
    const dates: Date[] = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(start)
      d.setDate(d.getDate() + i)
      dates.push(d)
    }
    return dates
  }, [currentDate])

  // Month grid
  const monthGrid = useMemo(() => {
    const daysInMonth = getDaysInMonth(year, month)
    const firstDay = getFirstDayOfWeek(year, month)
    const cells: Array<{ day: number; dateStr: string; isCurrentMonth: boolean }> = []

    // Previous month padding
    const prevMonth = month === 0 ? 11 : month - 1
    const prevYear = month === 0 ? year - 1 : year
    const daysInPrev = getDaysInMonth(prevYear, prevMonth)
    for (let i = firstDay - 1; i >= 0; i--) {
      const day = daysInPrev - i
      cells.push({
        day,
        dateStr: formatDate(prevYear, prevMonth, day),
        isCurrentMonth: false,
      })
    }

    // Current month
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        day,
        dateStr: formatDate(year, month, day),
        isCurrentMonth: true,
      })
    }

    // Next month padding
    const nextMonth = month === 11 ? 0 : month + 1
    const nextYear = month === 11 ? year + 1 : year
    const remaining = 42 - cells.length // 6 rows * 7 days
    for (let day = 1; day <= remaining; day++) {
      cells.push({
        day,
        dateStr: formatDate(nextYear, nextMonth, day),
        isCurrentMonth: false,
      })
    }

    return cells
  }, [year, month])

  const todayStr = formatDate(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())

  // Lessons for selected date
  const selectedLessons = selectedDate ? (lessonsByDate.get(selectedDate) || []) : []

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-1">
            Calendar
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Schedule and view your lesson plans on a calendar
          </p>
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('week')}
            className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
              viewMode === 'week'
                ? 'bg-indigo-600 text-white'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            Week
          </button>
          <button
            onClick={() => setViewMode('month')}
            className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
              viewMode === 'month'
                ? 'bg-indigo-600 text-white'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            Month
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Calendar */}
        <div className="lg:col-span-3">
          {/* Navigation */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <button
                onClick={goBack}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                aria-label="Previous"
              >
                <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white min-w-[180px] text-center">
                {viewMode === 'month'
                  ? `${MONTH_NAMES[month]} ${year}`
                  : `Week of ${weekDates[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                }
              </h2>
              <button
                onClick={goForward}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                aria-label="Next"
              >
                <ChevronRight className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
            </div>
            <button
              onClick={goToday}
              className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Today
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 mb-1">
            {DAY_NAMES.map(day => (
              <div key={day} className="text-center text-xs font-medium text-gray-500 dark:text-gray-400 py-2">
                {day}
              </div>
            ))}
          </div>

          {/* Month View */}
          {viewMode === 'month' && (
            <div className="grid grid-cols-7 border-t border-l border-gray-200 dark:border-gray-700">
              {monthGrid.map((cell, i) => {
                const dayLessons = lessonsByDate.get(cell.dateStr) || []
                const isToday = cell.dateStr === todayStr
                const isSelected = cell.dateStr === selectedDate

                return (
                  <div
                    key={i}
                    className={`min-h-[80px] sm:min-h-[100px] border-r border-b border-gray-200 dark:border-gray-700 p-1 cursor-pointer transition-colors ${
                      cell.isCurrentMonth
                        ? 'bg-white dark:bg-gray-900'
                        : 'bg-gray-50 dark:bg-gray-950'
                    } ${isSelected ? 'ring-2 ring-indigo-500 ring-inset' : ''} hover:bg-indigo-50 dark:hover:bg-indigo-900/20`}
                    onClick={() => setSelectedDate(cell.dateStr)}
                    onDragOver={handleDragOver}
                    onDrop={() => handleDrop(cell.dateStr)}
                  >
                    <div className={`text-xs font-medium mb-1 ${
                      isToday
                        ? 'bg-indigo-600 text-white w-6 h-6 rounded-full flex items-center justify-center'
                        : cell.isCurrentMonth
                          ? 'text-gray-900 dark:text-gray-100'
                          : 'text-gray-400 dark:text-gray-600'
                    }`}>
                      {cell.day}
                    </div>
                    <div className="space-y-0.5">
                      {dayLessons.slice(0, 3).map(lesson => (
                        <div
                          key={lesson.id}
                          className={`flex items-center gap-1 rounded px-1 py-0.5`}
                          draggable
                          onDragStart={() => handleDragStart(lesson.id)}
                        >
                          <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${getSubjectColor(lesson.subject)}`} />
                          <span className="text-[10px] text-gray-700 dark:text-gray-300 truncate">
                            {lesson.title}
                          </span>
                        </div>
                      ))}
                      {dayLessons.length > 3 && (
                        <div className="text-[10px] text-gray-500 dark:text-gray-400 px-1">
                          +{dayLessons.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Week View */}
          {viewMode === 'week' && (
            <div className="grid grid-cols-7 border-t border-l border-gray-200 dark:border-gray-700">
              {weekDates.map((date, i) => {
                const dateStr = formatDate(date.getFullYear(), date.getMonth(), date.getDate())
                const dayLessons = lessonsByDate.get(dateStr) || []
                const isToday = dateStr === todayStr
                const isSelected = dateStr === selectedDate

                return (
                  <div
                    key={i}
                    className={`min-h-[200px] border-r border-b border-gray-200 dark:border-gray-700 p-2 cursor-pointer transition-colors bg-white dark:bg-gray-900 ${
                      isSelected ? 'ring-2 ring-indigo-500 ring-inset' : ''
                    } hover:bg-indigo-50 dark:hover:bg-indigo-900/20`}
                    onClick={() => setSelectedDate(dateStr)}
                    onDragOver={handleDragOver}
                    onDrop={() => handleDrop(dateStr)}
                  >
                    <div className={`text-sm font-medium mb-2 ${
                      isToday
                        ? 'bg-indigo-600 text-white w-7 h-7 rounded-full flex items-center justify-center'
                        : 'text-gray-900 dark:text-gray-100'
                    }`}>
                      {date.getDate()}
                    </div>
                    <div className="space-y-1">
                      {dayLessons.map(lesson => (
                        <div
                          key={lesson.id}
                          className="flex items-center gap-1.5 rounded-lg p-1.5 bg-gray-50 dark:bg-gray-800"
                          draggable
                          onDragStart={() => handleDragStart(lesson.id)}
                        >
                          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${getSubjectColor(lesson.subject)}`} />
                          <span className="text-xs text-gray-700 dark:text-gray-300 truncate">
                            {lesson.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Selected Date Detail */}
          {selectedDate && (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
                  {new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                  })}
                </h3>
                <button
                  onClick={() => setSelectedDate(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {selectedLessons.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  No lessons scheduled for this day. Drag a lesson here or click below.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedLessons.map(lesson => (
                    <Link
                      key={lesson.id}
                      href={`/lesson/${lesson.id}`}
                      className="flex items-start gap-2 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    >
                      <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${getSubjectColor(lesson.subject)}`} />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-900 dark:text-white truncate">
                          {lesson.title}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {lesson.subject} - {lesson.grade}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Unscheduled Lessons */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Calendar className="w-4 h-4 text-gray-500" />
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
                Unscheduled ({unscheduledLessons.length})
              </h3>
            </div>
            {unscheduledLessons.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                All lessons are scheduled!
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
                {unscheduledLessons.slice(0, 20).map(lesson => (
                  <div
                    key={lesson.id}
                    className="flex items-center gap-2 p-2 rounded-lg bg-gray-50 dark:bg-gray-800 cursor-grab"
                    draggable
                    onDragStart={() => handleDragStart(lesson.id)}
                  >
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${getSubjectColor(lesson.subject)}`} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-gray-900 dark:text-white truncate">
                        {lesson.title}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-gray-500 dark:text-gray-400">
                        <span>{lesson.subject}</span>
                        {lesson.duration && (
                          <>
                            <span className="text-gray-300 dark:text-gray-600">|</span>
                            <span className="flex items-center gap-0.5">
                              <Clock className="w-2.5 h-2.5" />
                              {lesson.duration}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {unscheduledLessons.length > 20 && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 text-center pt-1">
                    +{unscheduledLessons.length - 20} more in{' '}
                    <Link href="/library" className="text-indigo-600 dark:text-indigo-400 hover:underline">
                      Library
                    </Link>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Subject Legend */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-4 h-4 text-gray-500" />
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Subject Colors</h3>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {Object.entries(SUBJECT_COLORS).map(([subject, color]) => (
                <div key={subject} className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${color}`} />
                  <span className="text-xs text-gray-600 dark:text-gray-400">{subject}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
