'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, ChevronUp, ChevronDown, Eye, EyeOff, Save } from 'lucide-react'
import { useToast } from '@/components/ui/ToastProvider'
import type { QuestionType, McOption } from '@/lib/db/assessments'

interface QuestionDraft {
  localId: string
  question_type: QuestionType
  question_text: string
  options: McOption[]
  correct_answer: string
  points: number
  explanation: string
}

function newQuestion(type: QuestionType): QuestionDraft {
  const base = {
    localId: crypto.randomUUID(),
    question_type: type,
    question_text: '',
    correct_answer: '',
    points: 1,
    explanation: '',
    options: [] as McOption[],
  }

  if (type === 'multiple_choice') {
    base.options = [
      { text: '', isCorrect: true },
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
    ]
  } else if (type === 'true_false') {
    base.correct_answer = 'true'
  }

  return base
}

export default function CreateAssessmentClient() {
  const router = useRouter()
  const { toast } = useToast()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [subject, setSubject] = useState('')
  const [grade, setGrade] = useState('')
  const [timeLimit, setTimeLimit] = useState('')
  const [questions, setQuestions] = useState<QuestionDraft[]>([])
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [addMenuOpen, setAddMenuOpen] = useState(false)

  const totalPoints = questions.reduce((s, q) => s + q.points, 0)

  const addQuestion = useCallback((type: QuestionType) => {
    setQuestions(prev => [...prev, newQuestion(type)])
    setAddMenuOpen(false)
  }, [])

  const removeQuestion = useCallback((localId: string) => {
    setQuestions(prev => prev.filter(q => q.localId !== localId))
  }, [])

  const moveQuestion = useCallback((index: number, direction: 'up' | 'down') => {
    setQuestions(prev => {
      const next = [...prev]
      const swap = direction === 'up' ? index - 1 : index + 1
      if (swap < 0 || swap >= next.length) return prev
      ;[next[index], next[swap]] = [next[swap], next[index]]
      return next
    })
  }, [])

  const updateQ = useCallback((localId: string, patch: Partial<QuestionDraft>) => {
    setQuestions(prev => prev.map(q => q.localId === localId ? { ...q, ...patch } : q))
  }, [])

  const updateOption = useCallback((localId: string, optIndex: number, patch: Partial<McOption>) => {
    setQuestions(prev => prev.map(q => {
      if (q.localId !== localId) return q
      const opts = q.options.map((o, i) => {
        if (i !== optIndex) {
          // If we're setting a new correct answer, unset others
          if (patch.isCorrect) return { ...o, isCorrect: false }
          return o
        }
        return { ...o, ...patch }
      })
      return { ...q, options: opts }
    }))
  }, [])

  async function handleSave(publish: boolean) {
    if (!title.trim() || !subject.trim() || !grade.trim()) {
      toast('Title, subject, and grade are required', 'error')
      return
    }

    setSaving(true)
    try {
      // 1. Create assessment
      const assessRes = await fetch('/api/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          subject: subject.trim(),
          grade: grade.trim(),
          time_limit_minutes: timeLimit ? parseInt(timeLimit) : null,
          is_published: publish,
        }),
      })

      if (!assessRes.ok) {
        const err = await assessRes.json()
        toast(err.error || 'Failed to create assessment', 'error')
        return
      }

      const { assessment } = await assessRes.json()

      // 2. Add questions sequentially
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i]
        const body: Record<string, unknown> = {
          question_type: q.question_type,
          question_text: q.question_text,
          points: q.points,
          sequence_order: i,
          explanation: q.explanation || null,
        }

        if (q.question_type === 'multiple_choice') {
          body.options = q.options
          body.correct_answer = null
        } else if (q.question_type === 'true_false') {
          body.correct_answer = q.correct_answer
          body.options = null
        } else if (q.question_type === 'short_answer') {
          body.correct_answer = q.correct_answer
          body.options = null
        } else if (q.question_type === 'matching') {
          body.options = q.options
          body.correct_answer = q.correct_answer || null
        }

        const qRes = await fetch(`/api/assessments/${assessment.id}/questions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })

        if (!qRes.ok) {
          toast(`Saved assessment but failed on question ${i + 1}`, 'error')
          router.push(`/assessments/${assessment.id}`)
          return
        }
      }

      toast(publish ? 'Assessment published!' : 'Assessment saved as draft', 'success')
      router.push(`/assessments/${assessment.id}`)
    } catch {
      toast('An error occurred while saving', 'error')
    } finally {
      setSaving(false)
    }
  }

  // ── Preview mode ─────────────────────────────────────
  if (preview) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Preview: {title || 'Untitled Assessment'}</h1>
          <button
            onClick={() => setPreview(false)}
            className="inline-flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            <EyeOff className="w-4 h-4" />
            Exit Preview
          </button>
        </div>
        <div className="text-sm text-gray-500 dark:text-gray-400 mb-6">
          {[subject, grade, timeLimit ? `${timeLimit} minutes` : null, `${totalPoints} points`].filter(Boolean).join(' | ')}
        </div>
        {questions.map((q, i) => (
          <div key={q.localId} className="mb-6 p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="flex justify-between mb-2">
              <span className="font-medium text-gray-900 dark:text-white">{i + 1}. {q.question_text || '(no question text)'}</span>
              <span className="text-xs text-gray-400">{q.points} pt{q.points !== 1 ? 's' : ''}</span>
            </div>
            {q.question_type === 'multiple_choice' && (
              <div className="space-y-1 pl-4">
                {q.options.map((opt, oi) => (
                  <div key={oi} className="text-sm text-gray-700 dark:text-gray-300">
                    {String.fromCharCode(65 + oi)}. {opt.text || '(empty)'}
                  </div>
                ))}
              </div>
            )}
            {q.question_type === 'true_false' && (
              <div className="space-y-1 pl-4 text-sm text-gray-700 dark:text-gray-300">
                <div>A. True</div>
                <div>B. False</div>
              </div>
            )}
            {q.question_type === 'short_answer' && (
              <div className="mt-2 border-b border-gray-300 dark:border-gray-600 w-full h-8" />
            )}
          </div>
        ))}
        {questions.length === 0 && (
          <p className="text-center text-gray-400 dark:text-gray-500 py-8">No questions added yet.</p>
        )}
      </div>
    )
  }

  // ── Editor mode ──────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Create Assessment</h1>
        <button
          onClick={() => setPreview(true)}
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400"
        >
          <Eye className="w-4 h-4" />
          Preview
        </button>
      </div>

      {/* Assessment details */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Assessment Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="title" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title</label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Chapter 5 Quiz"
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="subject" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Subject</label>
            <input
              id="subject"
              type="text"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder="e.g. Mathematics"
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="grade" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Grade</label>
            <input
              id="grade"
              type="text"
              value={grade}
              onChange={e => setGrade(e.target.value)}
              placeholder="e.g. 8th Grade"
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="timeLimit" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Time Limit (minutes, optional)</label>
            <input
              id="timeLimit"
              type="number"
              value={timeLimit}
              onChange={e => setTimeLimit(e.target.value)}
              min={1}
              max={600}
              placeholder="e.g. 30"
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description (optional)</label>
            <textarea
              id="description"
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={2}
              placeholder="Brief description of this assessment..."
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
            />
          </div>
        </div>
      </div>

      {/* Questions */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Questions ({questions.length}) &middot; {totalPoints} points
          </h2>
          <div className="relative">
            <button
              onClick={() => setAddMenuOpen(!addMenuOpen)}
              className="inline-flex items-center gap-1.5 bg-indigo-600 text-white px-3 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Question
            </button>
            {addMenuOpen && (
              <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-10">
                {([
                  ['multiple_choice', 'Multiple Choice'],
                  ['true_false', 'True / False'],
                  ['short_answer', 'Short Answer'],
                  ['matching', 'Matching'],
                ] as [QuestionType, string][]).map(([type, label]) => (
                  <button
                    key={type}
                    onClick={() => addQuestion(type)}
                    className="block w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-indigo-50 dark:hover:bg-gray-700 first:rounded-t-lg last:rounded-b-lg"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {questions.length === 0 && (
          <div className="text-center py-12 bg-gray-50 dark:bg-gray-800/50 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600">
            <ClipboardIcon className="mx-auto h-10 w-10 text-gray-400 dark:text-gray-500 mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">No questions yet. Click "Add Question" to get started.</p>
          </div>
        )}

        <div className="space-y-4">
          {questions.map((q, index) => (
            <div
              key={q.localId}
              className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5"
            >
              {/* Question header */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">Q{index + 1}</span>
                  <span className="text-xs text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">
                    {q.question_type.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => moveQuestion(index, 'up')} disabled={index === 0} className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30" aria-label="Move up">
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button onClick={() => moveQuestion(index, 'down')} disabled={index === questions.length - 1} className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30" aria-label="Move down">
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button onClick={() => removeQuestion(q.localId)} className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400" aria-label="Remove question">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Question text */}
              <div className="mb-3">
                <textarea
                  value={q.question_text}
                  onChange={e => updateQ(q.localId, { question_text: e.target.value })}
                  placeholder="Enter your question..."
                  rows={2}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
                />
              </div>

              {/* Type-specific fields */}
              {q.question_type === 'multiple_choice' && (
                <div className="space-y-2 mb-3">
                  {q.options.map((opt, oi) => (
                    <div key={oi} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateOption(q.localId, oi, { isCorrect: true })}
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                          opt.isCorrect
                            ? 'border-green-500 bg-green-500'
                            : 'border-gray-300 dark:border-gray-600 hover:border-green-400'
                        }`}
                        aria-label={`Mark option ${String.fromCharCode(65 + oi)} as correct`}
                      >
                        {opt.isCorrect && <span className="text-white text-xs font-bold">&#10003;</span>}
                      </button>
                      <input
                        type="text"
                        value={opt.text}
                        onChange={e => updateOption(q.localId, oi, { text: e.target.value })}
                        placeholder={`Option ${String.fromCharCode(65 + oi)}`}
                        className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      />
                    </div>
                  ))}
                </div>
              )}

              {q.question_type === 'true_false' && (
                <div className="flex gap-3 mb-3">
                  {['true', 'false'].map(val => (
                    <label key={val} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name={`tf-${q.localId}`}
                        checked={q.correct_answer === val}
                        onChange={() => updateQ(q.localId, { correct_answer: val })}
                        className="text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">{val}</span>
                    </label>
                  ))}
                </div>
              )}

              {q.question_type === 'short_answer' && (
                <div className="mb-3">
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Expected answer</label>
                  <input
                    type="text"
                    value={q.correct_answer}
                    onChange={e => updateQ(q.localId, { correct_answer: e.target.value })}
                    placeholder="Expected answer..."
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              )}

              {/* Points + Explanation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Points</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={q.points}
                    onChange={e => updateQ(q.localId, { points: parseInt(e.target.value) || 0 })}
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Explanation (shown after)</label>
                  <input
                    type="text"
                    value={q.explanation}
                    onChange={e => updateQ(q.localId, { explanation: e.target.value })}
                    placeholder="Why this is the correct answer..."
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Save buttons */}
      <div className="flex flex-col sm:flex-row gap-3 justify-end">
        <button
          onClick={() => handleSave(false)}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-sm font-medium disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save as Draft'}
        </button>
        <button
          onClick={() => handleSave(true)}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors text-sm font-medium disabled:opacity-50"
        >
          {saving ? 'Publishing...' : 'Publish Assessment'}
        </button>
      </div>
    </div>
  )
}

/** Simple clipboard icon for the empty state */
function ClipboardIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15a2.251 2.251 0 012.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
    </svg>
  )
}
