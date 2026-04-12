'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft, Edit3, Save, Trash2, Download, Printer, Eye, EyeOff,
  ChevronUp, ChevronDown, Plus, BarChart3,
} from 'lucide-react'
import { useToast } from '@/components/ui/ToastProvider'
import type { DbAssessmentWithQuestions, DbAssessmentQuestion, McOption, QuestionType } from '@/lib/db/assessments'

interface Props {
  assessment: DbAssessmentWithQuestions
}

export default function AssessmentDetailClient({ assessment: initial }: Props) {
  const router = useRouter()
  const { toast } = useToast()
  const [assessment, setAssessment] = useState(initial)
  const [editingQuestion, setEditingQuestion] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)

  // Edit inline question
  const [editText, setEditText] = useState('')
  const [editPoints, setEditPoints] = useState(1)
  const [editExplanation, setEditExplanation] = useState('')
  const [editOptions, setEditOptions] = useState<McOption[]>([])
  const [editCorrectAnswer, setEditCorrectAnswer] = useState('')

  function startEdit(q: DbAssessmentQuestion) {
    setEditingQuestion(q.id)
    setEditText(q.question_text)
    setEditPoints(q.points)
    setEditExplanation(q.explanation || '')
    setEditOptions(Array.isArray(q.options) ? q.options : [])
    setEditCorrectAnswer(q.correct_answer || '')
  }

  async function saveEdit(questionId: string) {
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        questionId,
        question_text: editText,
        points: editPoints,
        explanation: editExplanation || null,
      }

      const q = assessment.assessment_questions.find(qq => qq.id === questionId)
      if (q?.question_type === 'multiple_choice') {
        body.options = editOptions
      } else {
        body.correct_answer = editCorrectAnswer || null
      }

      const res = await fetch(`/api/assessments/${assessment.id}/questions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const err = await res.json()
        toast(err.error || 'Failed to save', 'error')
        return
      }

      setEditingQuestion(null)
      toast('Question updated', 'success')
      router.refresh()
    } catch {
      toast('Failed to save question', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function deleteQuestion(questionId: string) {
    if (!confirm('Delete this question?')) return
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/questions?questionId=${questionId}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        toast('Failed to delete question', 'error')
        return
      }
      setAssessment(prev => ({
        ...prev,
        assessment_questions: prev.assessment_questions.filter(q => q.id !== questionId),
        total_points: prev.total_points - (prev.assessment_questions.find(q => q.id === questionId)?.points || 0),
      }))
      toast('Question deleted', 'success')
    } catch {
      toast('Failed to delete question', 'error')
    }
  }

  const moveQuestion = useCallback(async (index: number, direction: 'up' | 'down') => {
    const swap = direction === 'up' ? index - 1 : index + 1
    const qs = [...assessment.assessment_questions]
    if (swap < 0 || swap >= qs.length) return
    ;[qs[index], qs[swap]] = [qs[swap], qs[index]]
    const ids = qs.map(q => q.id)

    setAssessment(prev => ({ ...prev, assessment_questions: qs }))

    try {
      await fetch(`/api/assessments/${assessment.id}/questions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionIds: ids }),
      })
    } catch {
      toast('Failed to reorder', 'error')
    }
  }, [assessment, toast])

  async function togglePublish() {
    setSaving(true)
    try {
      const res = await fetch(`/api/assessments/${assessment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_published: !assessment.is_published }),
      })
      if (!res.ok) {
        toast('Failed to update status', 'error')
        return
      }
      setAssessment(prev => ({ ...prev, is_published: !prev.is_published }))
      toast(assessment.is_published ? 'Unpublished' : 'Published!', 'success')
    } catch {
      toast('Failed to update', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleExportPdf() {
    setExporting(true)
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/export`)
      if (!res.ok) {
        toast('PDF export failed', 'error')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `Assessment-${assessment.title.replace(/[^a-z0-9]/gi, '_')}.pdf`
      a.click()
      URL.revokeObjectURL(url)
      toast('PDF downloaded', 'success')
    } catch {
      toast('PDF export failed', 'error')
    } finally {
      setExporting(false)
    }
  }

  function handlePrint() {
    window.print()
  }

  const questions = assessment.assessment_questions

  // ── Preview mode ─────────────────────────────────
  if (preview) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">{assessment.title}</h1>
          <button onClick={() => setPreview(false)} className="inline-flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-indigo-600">
            <EyeOff className="w-4 h-4" /> Exit Preview
          </button>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
          {[assessment.subject, assessment.grade, assessment.time_limit_minutes ? `${assessment.time_limit_minutes} min` : null, `${assessment.total_points} points`].filter(Boolean).join(' | ')}
        </p>
        {questions.map((q, i) => (
          <div key={q.id} className="mb-6 p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="flex justify-between mb-2">
              <span className="font-medium text-gray-900 dark:text-white">{i + 1}. {q.question_text}</span>
              <span className="text-xs text-gray-400">{q.points} pt{q.points !== 1 ? 's' : ''}</span>
            </div>
            {q.question_type === 'multiple_choice' && Array.isArray(q.options) && (
              <div className="space-y-1 pl-4">
                {q.options.map((opt, oi) => (
                  <div key={oi} className="text-sm text-gray-700 dark:text-gray-300">
                    {String.fromCharCode(65 + oi)}. {opt.text}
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
      </div>
    )
  }

  // ── Detail / Edit mode ───────────────────────────
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/assessments" className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{assessment.title}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {[assessment.subject, assessment.grade, `${assessment.total_points} pts`, assessment.time_limit_minutes ? `${assessment.time_limit_minutes} min` : null].filter(Boolean).join(' | ')}
          </p>
        </div>
        <span className={`px-2.5 py-1 text-xs rounded-full font-medium ${
          assessment.is_published
            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
            : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
        }`}>
          {assessment.is_published ? 'Published' : 'Draft'}
        </span>
      </div>

      {assessment.description && (
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">{assessment.description}</p>
      )}

      {/* Actions bar */}
      <div className="flex flex-wrap gap-2 mb-8">
        <button onClick={() => setPreview(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
          <Eye className="w-4 h-4" /> Preview
        </button>
        <button onClick={togglePublish} disabled={saving} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50">
          {assessment.is_published ? 'Unpublish' : 'Publish'}
        </button>
        <button onClick={handleExportPdf} disabled={exporting} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50">
          <Download className="w-4 h-4" /> {exporting ? 'Exporting...' : 'Export PDF'}
        </button>
        <button onClick={handlePrint} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
          <Printer className="w-4 h-4" /> Print
        </button>
        <Link
          href={`/assessments/${assessment.id}/results`}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          <BarChart3 className="w-4 h-4" /> Results
        </Link>
      </div>

      {/* Questions */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Questions ({questions.length})
        </h2>

        {questions.length === 0 && (
          <p className="text-center text-gray-400 dark:text-gray-500 py-8">No questions in this assessment.</p>
        )}

        <div className="space-y-4">
          {questions.map((q, index) => (
            <div key={q.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">Q{index + 1}</span>
                  <span className="text-xs text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">{q.question_type.replace('_', ' ')}</span>
                  <span className="text-xs text-gray-400">{q.points} pt{q.points !== 1 ? 's' : ''}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => moveQuestion(index, 'up')} disabled={index === 0} className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30" aria-label="Move up">
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button onClick={() => moveQuestion(index, 'down')} disabled={index === questions.length - 1} className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30" aria-label="Move down">
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  {editingQuestion !== q.id && (
                    <button onClick={() => startEdit(q)} className="p-1 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400" aria-label="Edit question">
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                  <button onClick={() => deleteQuestion(q.id)} className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400" aria-label="Delete question">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {editingQuestion === q.id ? (
                /* Inline edit form */
                <div className="space-y-3">
                  <textarea
                    value={editText}
                    onChange={e => setEditText(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                  {q.question_type === 'multiple_choice' && (
                    <div className="space-y-2">
                      {editOptions.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditOptions(prev => prev.map((o, i) => ({ ...o, isCorrect: i === oi })))
                            }}
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${opt.isCorrect ? 'border-green-500 bg-green-500' : 'border-gray-300 dark:border-gray-600'}`}
                            aria-label={`Mark option ${String.fromCharCode(65 + oi)} as correct`}
                          >
                            {opt.isCorrect && <span className="text-white text-xs font-bold">&#10003;</span>}
                          </button>
                          <input
                            type="text"
                            value={opt.text}
                            onChange={e => {
                              setEditOptions(prev => prev.map((o, i) => i === oi ? { ...o, text: e.target.value } : o))
                            }}
                            className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  {q.question_type === 'true_false' && (
                    <div className="flex gap-3">
                      {['true', 'false'].map(val => (
                        <label key={val} className="flex items-center gap-2 cursor-pointer">
                          <input type="radio" checked={editCorrectAnswer === val} onChange={() => setEditCorrectAnswer(val)} className="text-indigo-600" />
                          <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">{val}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {q.question_type === 'short_answer' && (
                    <input
                      type="text"
                      value={editCorrectAnswer}
                      onChange={e => setEditCorrectAnswer(e.target.value)}
                      placeholder="Expected answer"
                      className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100"
                    />
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Points</label>
                      <input type="number" min={0} value={editPoints} onChange={e => setEditPoints(parseInt(e.target.value) || 0)} className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Explanation</label>
                      <input type="text" value={editExplanation} onChange={e => setEditExplanation(e.target.value)} className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100" />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => saveEdit(q.id)} disabled={saving} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50">
                      <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save'}
                    </button>
                    <button onClick={() => setEditingQuestion(null)} className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                /* Read-only view */
                <div>
                  <p className="text-sm text-gray-800 dark:text-gray-200 mb-2">{q.question_text}</p>
                  {q.question_type === 'multiple_choice' && Array.isArray(q.options) && (
                    <div className="space-y-1 pl-4">
                      {q.options.map((opt, oi) => (
                        <div key={oi} className={`text-sm ${opt.isCorrect ? 'text-green-600 dark:text-green-400 font-medium' : 'text-gray-600 dark:text-gray-400'}`}>
                          {String.fromCharCode(65 + oi)}. {opt.text} {opt.isCorrect && '(correct)'}
                        </div>
                      ))}
                    </div>
                  )}
                  {q.question_type === 'true_false' && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 pl-4">Answer: <span className="font-medium capitalize">{q.correct_answer}</span></p>
                  )}
                  {q.question_type === 'short_answer' && q.correct_answer && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 pl-4">Expected: <span className="font-medium">{q.correct_answer}</span></p>
                  )}
                  {q.explanation && (
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-2 pl-4 italic">Explanation: {q.explanation}</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
