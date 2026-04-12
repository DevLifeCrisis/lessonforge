'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Layers, BookOpen, ChevronDown, Loader2 } from 'lucide-react'
import { GRADES, SUBJECTS } from '@/lib/constants'
import { useToast } from '@/components/ui/ToastProvider'
import type { DbUnitPlan } from '@/lib/db/units'

interface UnitsClientProps {
  units: DbUnitPlan[]
}

export default function UnitsClient({ units }: UnitsClientProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [showForm, setShowForm] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    subject: '',
    grade: '',
    total_days: 5,
    objectives: '',
  })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      const res = await fetch('/api/units', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          description: form.description || null,
          objectives: form.objectives || null,
          standards_alignment: null,
        }),
      })
      const body = await res.json() as { unit?: DbUnitPlan; error?: string }
      if (!res.ok) {
        toast(body.error || 'Failed to create unit plan', 'error')
        return
      }
      toast('Unit plan created', 'success')
      router.push(`/units/${body.unit?.id}`)
    } catch {
      toast('Failed to create unit plan', 'error')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-1">
            Unit Plans
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Build multi-day unit plans that link your lesson plans together
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center justify-center gap-2 bg-indigo-600 text-white font-semibold px-5 py-3 rounded-xl hover:bg-indigo-700 transition-colors min-h-[48px]"
        >
          <Plus className="w-5 h-5" />
          New Unit Plan
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-8">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Create New Unit Plan</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label htmlFor="unit-title" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Unit Title *
              </label>
              <input
                id="unit-title"
                type="text"
                required
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                placeholder="e.g., Exploring the Solar System"
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 min-h-[48px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="unit-subject" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Subject *
                </label>
                <div className="relative">
                  <select
                    id="unit-subject"
                    required
                    value={form.subject}
                    onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                    className="w-full appearance-none px-4 py-3 pr-10 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 min-h-[48px]"
                  >
                    <option value="">Select subject</option>
                    {SUBJECTS.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>

              <div>
                <label htmlFor="unit-grade" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Grade *
                </label>
                <div className="relative">
                  <select
                    id="unit-grade"
                    required
                    value={form.grade}
                    onChange={e => setForm(f => ({ ...f, grade: e.target.value }))}
                    className="w-full appearance-none px-4 py-3 pr-10 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 min-h-[48px]"
                  >
                    <option value="">Select grade</option>
                    {GRADES.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>

              <div>
                <label htmlFor="unit-days" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Total Days *
                </label>
                <input
                  id="unit-days"
                  type="number"
                  required
                  min={1}
                  max={365}
                  value={form.total_days}
                  onChange={e => setForm(f => ({ ...f, total_days: parseInt(e.target.value) || 1 }))}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 min-h-[48px]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="unit-desc" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description
              </label>
              <textarea
                id="unit-desc"
                rows={2}
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Brief overview of the unit..."
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 resize-none"
              />
            </div>

            <div>
              <label htmlFor="unit-obj" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Unit Objectives
              </label>
              <textarea
                id="unit-obj"
                rows={2}
                value={form.objectives}
                onChange={e => setForm(f => ({ ...f, objectives: e.target.value }))}
                placeholder="What students will know or be able to do by the end of this unit..."
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 resize-none"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={creating}
                className="flex items-center gap-2 bg-indigo-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50 min-h-[48px]"
              >
                {creating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Create Unit Plan'
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-6 py-3 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors min-h-[48px]"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Units List */}
      {units.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-12 text-center">
          <Layers className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="font-semibold text-gray-900 dark:text-white mb-2">No unit plans yet</h3>
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">
            Create your first unit plan to organize multi-day lessons together.
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-2 bg-indigo-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors min-h-[48px]"
          >
            <Plus className="w-4 h-4" />
            Create First Unit
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {units.map(unit => (
            <Link
              key={unit.id}
              href={`/units/${unit.id}`}
              className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm leading-tight">
                  {unit.title}
                </h3>
                <span className="flex items-center gap-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0">
                  {unit.total_days} day{unit.total_days !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 text-xs font-medium px-2 py-0.5 rounded-full">
                  {unit.subject}
                </span>
                <span className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 text-xs font-medium px-2 py-0.5 rounded-full">
                  {unit.grade}
                </span>
              </div>
              {unit.description && (
                <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 mb-3">
                  {unit.description}
                </p>
              )}
              <div className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500">
                <BookOpen className="w-3 h-3" />
                <span>
                  Updated {new Date(unit.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
