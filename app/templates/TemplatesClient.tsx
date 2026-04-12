'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { Search, Filter, Clock, Star, BookOpen, ChevronDown } from 'lucide-react'
import { GRADES, SUBJECTS } from '@/lib/constants'
import type { DbTemplate } from '@/lib/db/templates'

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'foundational', label: 'Foundational' },
  { value: 'analysis', label: 'Analysis' },
  { value: 'lab', label: 'Lab / Hands-On' },
  { value: 'writing', label: 'Writing' },
  { value: 'creative', label: 'Creative' },
  { value: 'technology', label: 'Technology' },
  { value: 'health', label: 'Health' },
  { value: 'language', label: 'Language' },
  { value: 'data', label: 'Data & Math' },
  { value: 'general', label: 'General' },
]

interface TemplatesClientProps {
  templates: DbTemplate[]
  userSubscriptionStatus: string
}

export default function TemplatesClient({ templates, userSubscriptionStatus }: TemplatesClientProps) {
  const [search, setSearch] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [gradeFilter, setGradeFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  const isPremiumUser = userSubscriptionStatus === 'active'

  const filtered = useMemo(() => {
    return templates.filter(t => {
      if (subjectFilter && t.subject !== subjectFilter) return false
      if (gradeFilter && t.grade !== gradeFilter) return false
      if (categoryFilter && t.category !== categoryFilter) return false
      if (search) {
        const q = search.toLowerCase()
        const matchesTitle = t.title.toLowerCase().includes(q)
        const matchesDesc = t.description.toLowerCase().includes(q)
        const matchesSubject = t.subject.toLowerCase().includes(q)
        if (!matchesTitle && !matchesDesc && !matchesSubject) return false
      }
      return true
    })
  }, [templates, search, subjectFilter, gradeFilter, categoryFilter])

  const activeFilterCount = [subjectFilter, gradeFilter, categoryFilter].filter(Boolean).length

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Lesson Plan Templates
        </h1>
        <p className="text-gray-500 dark:text-gray-400">
          Browse pre-made templates to jumpstart your lesson planning. Pick one and customize it to fit your class.
        </p>
      </div>

      {/* Search and Filter Bar */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search templates by keyword..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 min-h-[48px]"
            />
          </div>

          {/* Filter toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors min-h-[48px]"
          >
            <Filter className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="bg-indigo-600 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Filter dropdowns */}
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700">
            <div>
              <label htmlFor="filter-subject" className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                Subject
              </label>
              <div className="relative">
                <select
                  id="filter-subject"
                  value={subjectFilter}
                  onChange={e => setSubjectFilter(e.target.value)}
                  className="w-full appearance-none px-3 py-2 pr-8 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 min-h-[40px]"
                >
                  <option value="">All Subjects</option>
                  {SUBJECTS.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <div>
              <label htmlFor="filter-grade" className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                Grade
              </label>
              <div className="relative">
                <select
                  id="filter-grade"
                  value={gradeFilter}
                  onChange={e => setGradeFilter(e.target.value)}
                  className="w-full appearance-none px-3 py-2 pr-8 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 min-h-[40px]"
                >
                  <option value="">All Grades</option>
                  {GRADES.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <div>
              <label htmlFor="filter-category" className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                Category
              </label>
              <div className="relative">
                <select
                  id="filter-category"
                  value={categoryFilter}
                  onChange={e => setCategoryFilter(e.target.value)}
                  className="w-full appearance-none px-3 py-2 pr-8 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 min-h-[40px]"
                >
                  {CATEGORIES.map(c => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {activeFilterCount > 0 && (
              <button
                onClick={() => {
                  setSubjectFilter('')
                  setGradeFilter('')
                  setCategoryFilter('')
                }}
                className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline sm:col-span-3"
              >
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Results count */}
      <div className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        {filtered.length} template{filtered.length !== 1 ? 's' : ''} found
      </div>

      {/* Template Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-12 text-center">
          <BookOpen className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="font-semibold text-gray-900 dark:text-white mb-2">No templates found</h3>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Try adjusting your search or filters to find templates.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(template => (
            <TemplateCard
              key={template.id}
              template={template}
              isPremiumUser={isPremiumUser}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function TemplateCard({ template, isPremiumUser }: { template: DbTemplate; isPremiumUser: boolean }) {
  const canUse = !template.is_premium || isPremiumUser

  const templateParams = new URLSearchParams({
    templateId: template.id,
    grade: template.grade,
    subject: template.subject,
    topic: template.title,
    ...(template.duration ? { duration: template.duration } : {}),
  })

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 flex flex-col hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <h3 className="font-semibold text-gray-900 dark:text-white text-sm leading-tight">
          {template.title}
        </h3>
        {template.is_premium && (
          <span className="flex items-center gap-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0">
            <Star className="w-3 h-3" />
            Premium
          </span>
        )}
      </div>

      {/* Meta */}
      <div className="flex flex-wrap gap-2 mb-3">
        <span className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 text-xs font-medium px-2 py-0.5 rounded-full">
          {template.subject}
        </span>
        <span className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 text-xs font-medium px-2 py-0.5 rounded-full">
          {template.grade}
        </span>
        {template.duration && (
          <span className="flex items-center gap-1 text-gray-500 dark:text-gray-400 text-xs">
            <Clock className="w-3 h-3" />
            {template.duration}
          </span>
        )}
      </div>

      {/* Description */}
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-3 flex-1">
        {template.description}
      </p>

      {/* Action */}
      {canUse ? (
        <Link
          href={`/create?${templateParams.toString()}`}
          className="flex items-center justify-center gap-2 bg-indigo-600 text-white font-medium text-sm px-4 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors min-h-[40px]"
        >
          <BookOpen className="w-4 h-4" />
          Use Template
        </Link>
      ) : (
        <Link
          href="/pricing"
          className="flex items-center justify-center gap-2 bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 font-medium text-sm px-4 py-2.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors min-h-[40px]"
        >
          <Star className="w-4 h-4" />
          Upgrade to Use
        </Link>
      )}
    </div>
  )
}
