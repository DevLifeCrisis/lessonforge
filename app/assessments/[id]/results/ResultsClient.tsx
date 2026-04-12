'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Plus, Users, Trophy, Clock, TrendingUp, AlertTriangle } from 'lucide-react'
import { useToast } from '@/components/ui/ToastProvider'
import type { DbAssessmentWithQuestions } from '@/lib/db/assessments'
import type { DbAssessmentResult, AssessmentStats, AnswerEntry } from '@/lib/db/assessment-results'

interface Props {
  assessment: DbAssessmentWithQuestions
  results: DbAssessmentResult[]
  stats: AssessmentStats
}

export default function ResultsClient({ assessment, results: initialResults, stats: initialStats }: Props) {
  const router = useRouter()
  const { toast } = useToast()
  const [results, setResults] = useState(initialResults)
  const [stats, setStats] = useState(initialStats)
  const [showEntryForm, setShowEntryForm] = useState(false)
  const [saving, setSaving] = useState(false)

  // Entry form state
  const [studentName, setStudentName] = useState('')
  const [timeTaken, setTimeTaken] = useState('')
  const [studentAnswers, setStudentAnswers] = useState<Record<string, { answer: string; isCorrect: boolean }>>({})

  const questions = assessment.assessment_questions

  function initAnswers() {
    const ans: Record<string, { answer: string; isCorrect: boolean }> = {}
    for (const q of questions) {
      ans[q.id] = { answer: '', isCorrect: false }
    }
    setStudentAnswers(ans)
  }

  async function handleSubmitResult() {
    if (!studentName.trim()) {
      toast('Student name is required', 'error')
      return
    }

    setSaving(true)
    try {
      const answers: AnswerEntry[] = questions.map(q => {
        const sa = studentAnswers[q.id] || { answer: '', isCorrect: false }
        return {
          questionId: q.id,
          answer: sa.answer,
          isCorrect: sa.isCorrect,
          points: sa.isCorrect ? q.points : 0,
        }
      })

      const score = answers.reduce((s, a) => s + a.points, 0)

      const res = await fetch(`/api/assessments/${assessment.id}/results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_name: studentName.trim(),
          score,
          total_points: assessment.total_points,
          time_taken_minutes: timeTaken ? parseInt(timeTaken) : null,
          answers,
        }),
      })

      if (!res.ok) {
        const err = await res.json()
        toast(err.error || 'Failed to save result', 'error')
        return
      }

      toast('Result recorded', 'success')
      setShowEntryForm(false)
      setStudentName('')
      setTimeTaken('')
      setStudentAnswers({})
      router.refresh()
    } catch {
      toast('Failed to save result', 'error')
    } finally {
      setSaving(false)
    }
  }

  // Score distribution buckets for bar chart
  const buckets = [
    { label: '0-20%', min: 0, max: 20, count: 0 },
    { label: '21-40%', min: 21, max: 40, count: 0 },
    { label: '41-60%', min: 41, max: 60, count: 0 },
    { label: '61-80%', min: 61, max: 80, count: 0 },
    { label: '81-100%', min: 81, max: 100, count: 0 },
  ]
  for (const r of results) {
    const pct = r.total_points > 0 ? Math.round((r.score / r.total_points) * 100) : 0
    for (const b of buckets) {
      if (pct >= b.min && pct <= b.max) { b.count++; break }
    }
  }
  const maxBucket = Math.max(1, ...buckets.map(b => b.count))

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href={`/assessments/${assessment.id}`} className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Results: {assessment.title}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{stats.resultCount} student{stats.resultCount !== 1 ? 's' : ''} completed</p>
        </div>
        <button
          onClick={() => { setShowEntryForm(true); initAnswers() }}
          className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Enter Results
        </button>
      </div>

      {/* Stats cards */}
      {stats.resultCount > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <StatCard icon={<TrendingUp className="w-5 h-5" />} label="Average Score" value={`${stats.averageScore}/${assessment.total_points}`} sub={`${stats.averagePercent}%`} />
          <StatCard icon={<Trophy className="w-5 h-5" />} label="High / Low" value={`${stats.highScore} / ${stats.lowScore}`} />
          <StatCard icon={<Users className="w-5 h-5" />} label="Pass Rate" value={`${stats.passRate}%`} sub="(>=70%)" />
          <StatCard icon={<Clock className="w-5 h-5" />} label="Avg Time" value={stats.averageTime ? `${stats.averageTime} min` : 'N/A'} />
        </div>
      )}

      {/* Score distribution bar chart */}
      {stats.resultCount > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Score Distribution</h2>
          <div className="flex items-end gap-2 h-40">
            {buckets.map(b => (
              <div key={b.label} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-xs text-gray-500 dark:text-gray-400">{b.count}</span>
                <div
                  className="w-full bg-indigo-500 rounded-t"
                  style={{ height: `${(b.count / maxBucket) * 100}%`, minHeight: b.count > 0 ? '4px' : '0' }}
                />
                <span className="text-xs text-gray-500 dark:text-gray-400">{b.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-question breakdown */}
      {stats.questionBreakdown.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Per-Question Breakdown</h2>
          <div className="space-y-3">
            {stats.questionBreakdown
              .sort((a, b) => a.percentCorrect - b.percentCorrect)
              .map((qs, i) => (
                <div key={qs.questionId} className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 shrink-0 w-6">
                    {qs.percentCorrect < 50 && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-800 dark:text-gray-200 truncate">{qs.questionText}</p>
                  </div>
                  <div className="shrink-0 w-32">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${qs.percentCorrect >= 70 ? 'bg-green-500' : qs.percentCorrect >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                          style={{ width: `${qs.percentCorrect}%` }}
                        />
                      </div>
                      <span className="text-xs text-gray-500 dark:text-gray-400 w-9 text-right">{qs.percentCorrect}%</span>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Student results table */}
      {results.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden mb-8">
          <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Student Results</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900/50">
                <tr>
                  <th className="text-left px-5 py-3 text-gray-500 dark:text-gray-400 font-medium">Student</th>
                  <th className="text-left px-5 py-3 text-gray-500 dark:text-gray-400 font-medium">Score</th>
                  <th className="text-left px-5 py-3 text-gray-500 dark:text-gray-400 font-medium">%</th>
                  <th className="text-left px-5 py-3 text-gray-500 dark:text-gray-400 font-medium">Time</th>
                  <th className="text-left px-5 py-3 text-gray-500 dark:text-gray-400 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {results.map(r => {
                  const pct = r.total_points > 0 ? Math.round((r.score / r.total_points) * 100) : 0
                  return (
                    <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-5 py-3 text-gray-900 dark:text-white font-medium">{r.student_name}</td>
                      <td className="px-5 py-3 text-gray-700 dark:text-gray-300">{r.score}/{r.total_points}</td>
                      <td className="px-5 py-3">
                        <span className={`font-medium ${pct >= 70 ? 'text-green-600 dark:text-green-400' : pct >= 50 ? 'text-yellow-600 dark:text-yellow-400' : 'text-red-600 dark:text-red-400'}`}>
                          {pct}%
                        </span>
                      </td>
                      <td className="px-5 py-3 text-gray-700 dark:text-gray-300">{r.time_taken_minutes ? `${r.time_taken_minutes} min` : '-'}</td>
                      <td className="px-5 py-3 text-gray-500 dark:text-gray-400">
                        {new Date(r.completed_at).toLocaleDateString()}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {results.length === 0 && !showEntryForm && (
        <div className="text-center py-16">
          <Users className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No results yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6">Enter student results to see analytics.</p>
          <button
            onClick={() => { setShowEntryForm(true); initAnswers() }}
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Enter Results
          </button>
        </div>
      )}

      {/* Enter results modal/form */}
      {showEntryForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 w-full max-w-2xl max-h-[85vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Enter Student Results</h2>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="student-name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Student Name</label>
                  <input
                    id="student-name"
                    type="text"
                    value={studentName}
                    onChange={e => setStudentName(e.target.value)}
                    placeholder="e.g. Jane Smith"
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label htmlFor="time-taken" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Time Taken (minutes, optional)</label>
                  <input
                    id="time-taken"
                    type="number"
                    value={timeTaken}
                    onChange={e => setTimeTaken(e.target.value)}
                    min={0}
                    placeholder="e.g. 25"
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">Mark each question</h3>
                {questions.map((q, i) => {
                  const sa = studentAnswers[q.id] || { answer: '', isCorrect: false }
                  return (
                    <div key={q.id} className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800 dark:text-gray-200 mb-1">
                          <span className="font-medium">Q{i + 1}.</span> {q.question_text}
                        </p>
                        <input
                          type="text"
                          value={sa.answer}
                          onChange={e => setStudentAnswers(prev => ({
                            ...prev,
                            [q.id]: { ...prev[q.id], answer: e.target.value },
                          }))}
                          placeholder="Student's answer..."
                          className="w-full rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 py-1 text-xs text-gray-900 dark:text-gray-100"
                        />
                      </div>
                      <div className="shrink-0 pt-1">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sa.isCorrect}
                            onChange={e => setStudentAnswers(prev => ({
                              ...prev,
                              [q.id]: { ...prev[q.id], isCorrect: e.target.checked },
                            }))}
                            className="rounded text-green-600 focus:ring-green-500"
                          />
                          <span className="text-xs text-gray-600 dark:text-gray-400">Correct ({q.points}pt)</span>
                        </label>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3 sticky bottom-0 bg-white dark:bg-gray-800">
              <button
                onClick={() => { setShowEntryForm(false); setStudentName(''); setTimeTaken(''); setStudentAnswers({}) }}
                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitResult}
                disabled={saving}
                className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 text-sm font-medium disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Result'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
      <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 mb-2">
        {icon}
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</span>
      </div>
      <p className="text-xl font-bold text-gray-900 dark:text-white">{value}</p>
      {sub && <p className="text-xs text-gray-400 dark:text-gray-500">{sub}</p>}
    </div>
  )
}
