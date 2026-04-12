import { supabaseAdmin } from '../supabase'

// ── Types ──────────────────────────────────────────────

export interface AnswerEntry {
  questionId: string
  answer: string
  isCorrect: boolean
  points: number
}

export interface DbAssessmentResult {
  id: string
  assessment_id: string
  student_name: string
  score: number
  total_points: number
  time_taken_minutes: number | null
  completed_at: string
  answers: AnswerEntry[] | null
}

export interface AssessmentStats {
  resultCount: number
  averageScore: number
  averagePercent: number
  highScore: number
  lowScore: number
  averageTime: number | null
  passRate: number // % of students scoring >= 70%
  questionBreakdown: QuestionStat[]
}

export interface QuestionStat {
  questionId: string
  questionText: string
  correctCount: number
  totalCount: number
  percentCorrect: number
}

// ── CRUD ───────────────────────────────────────────────

export async function recordResult(
  result: Omit<DbAssessmentResult, 'id' | 'completed_at'> & { completed_at?: string }
): Promise<DbAssessmentResult | null> {
  const { data, error } = await supabaseAdmin
    .from('assessment_results')
    .insert({
      assessment_id: result.assessment_id,
      student_name: result.student_name,
      score: result.score,
      total_points: result.total_points,
      time_taken_minutes: result.time_taken_minutes,
      completed_at: result.completed_at || new Date().toISOString(),
      answers: result.answers,
    })
    .select()
    .single()

  if (error) {
    console.error('[db/assessment-results] recordResult error:', error.message)
    return null
  }
  return data as DbAssessmentResult
}

export async function getResultsForAssessment(
  assessmentId: string
): Promise<DbAssessmentResult[]> {
  const { data, error } = await supabaseAdmin
    .from('assessment_results')
    .select('*')
    .eq('assessment_id', assessmentId)
    .order('completed_at', { ascending: false })

  if (error || !data) return []
  return data as DbAssessmentResult[]
}

export async function getAssessmentStats(
  assessmentId: string,
  questionMap: Map<string, string> // questionId -> questionText
): Promise<AssessmentStats> {
  const results = await getResultsForAssessment(assessmentId)

  if (results.length === 0) {
    return {
      resultCount: 0,
      averageScore: 0,
      averagePercent: 0,
      highScore: 0,
      lowScore: 0,
      averageTime: null,
      passRate: 0,
      questionBreakdown: [],
    }
  }

  const scores = results.map(r => r.score)
  const totalPoints = results[0].total_points || 1
  const sum = scores.reduce((a, b) => a + b, 0)
  const avg = sum / results.length
  const high = Math.max(...scores)
  const low = Math.min(...scores)
  const passingCount = results.filter(r => r.score / (r.total_points || 1) >= 0.7).length

  // Average time (only for results that have time)
  const times = results.map(r => r.time_taken_minutes).filter((t): t is number => t !== null)
  const avgTime = times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : null

  // Per-question breakdown
  const qStats = new Map<string, { correct: number; total: number }>()

  for (const result of results) {
    if (!Array.isArray(result.answers)) continue
    for (const ans of result.answers) {
      const stat = qStats.get(ans.questionId) || { correct: 0, total: 0 }
      stat.total++
      if (ans.isCorrect) stat.correct++
      qStats.set(ans.questionId, stat)
    }
  }

  const questionBreakdown: QuestionStat[] = []
  for (const [qId, stat] of qStats.entries()) {
    questionBreakdown.push({
      questionId: qId,
      questionText: questionMap.get(qId) || 'Unknown question',
      correctCount: stat.correct,
      totalCount: stat.total,
      percentCorrect: stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0,
    })
  }

  return {
    resultCount: results.length,
    averageScore: Math.round(avg * 10) / 10,
    averagePercent: Math.round((avg / totalPoints) * 100),
    highScore: high,
    lowScore: low,
    averageTime: avgTime ? Math.round(avgTime * 10) / 10 : null,
    passRate: Math.round((passingCount / results.length) * 100),
    questionBreakdown,
  }
}
