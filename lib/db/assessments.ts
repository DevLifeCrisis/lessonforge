import { supabaseAdmin } from '../supabase'

// ── Types ──────────────────────────────────────────────

export interface DbAssessment {
  id: string
  user_id: string
  lesson_plan_id: string | null
  title: string
  description: string | null
  subject: string
  grade: string
  total_points: number
  time_limit_minutes: number | null
  is_published: boolean
  created_at: string
  updated_at: string
}

export interface McOption {
  text: string
  isCorrect: boolean
}

export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer' | 'matching'

export interface DbAssessmentQuestion {
  id: string
  assessment_id: string
  question_type: QuestionType
  question_text: string
  options: McOption[] | null
  correct_answer: string | null
  points: number
  sequence_order: number
  explanation: string | null
  created_at: string
  updated_at: string
}

export interface DbAssessmentWithQuestions extends DbAssessment {
  assessment_questions: DbAssessmentQuestion[]
}

// ── Assessment CRUD ────────────────────────────────────

export async function createAssessment(
  assessment: Omit<DbAssessment, 'id' | 'created_at' | 'updated_at'>
): Promise<DbAssessment | null> {
  const { data, error } = await supabaseAdmin
    .from('assessments')
    .insert(assessment)
    .select()
    .single()

  if (error) {
    console.error('[db/assessments] createAssessment error:', error.message)
    return null
  }
  return data as DbAssessment
}

export async function getAssessment(
  userId: string,
  assessmentId: string
): Promise<DbAssessment | null> {
  const { data, error } = await supabaseAdmin
    .from('assessments')
    .select('*')
    .eq('id', assessmentId)
    .eq('user_id', userId)
    .single()

  if (error || !data) return null
  return data as DbAssessment
}

export async function listAssessments(userId: string): Promise<DbAssessment[]> {
  const { data, error } = await supabaseAdmin
    .from('assessments')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error || !data) return []
  return data as DbAssessment[]
}

export async function updateAssessment(
  userId: string,
  assessmentId: string,
  updates: Partial<Pick<DbAssessment,
    | 'title'
    | 'description'
    | 'subject'
    | 'grade'
    | 'total_points'
    | 'time_limit_minutes'
    | 'is_published'
    | 'lesson_plan_id'
  >>
): Promise<DbAssessment | null> {
  const { data, error } = await supabaseAdmin
    .from('assessments')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', assessmentId)
    .eq('user_id', userId)
    .select()
    .single()

  if (error) {
    console.error('[db/assessments] updateAssessment error:', error.message)
    return null
  }
  return data as DbAssessment
}

export async function deleteAssessment(
  userId: string,
  assessmentId: string
): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('assessments')
    .delete()
    .eq('id', assessmentId)
    .eq('user_id', userId)

  if (error) {
    console.error('[db/assessments] deleteAssessment error:', error.message)
    return false
  }
  return true
}

// ── Question CRUD ──────────────────────────────────────

export async function addQuestion(
  question: Omit<DbAssessmentQuestion, 'id' | 'created_at' | 'updated_at'>
): Promise<DbAssessmentQuestion | null> {
  const { data, error } = await supabaseAdmin
    .from('assessment_questions')
    .insert(question)
    .select()
    .single()

  if (error) {
    console.error('[db/assessments] addQuestion error:', error.message)
    return null
  }
  return data as DbAssessmentQuestion
}

export async function updateQuestion(
  questionId: string,
  updates: Partial<Pick<DbAssessmentQuestion,
    | 'question_type'
    | 'question_text'
    | 'options'
    | 'correct_answer'
    | 'points'
    | 'sequence_order'
    | 'explanation'
  >>
): Promise<DbAssessmentQuestion | null> {
  const { data, error } = await supabaseAdmin
    .from('assessment_questions')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', questionId)
    .select()
    .single()

  if (error) {
    console.error('[db/assessments] updateQuestion error:', error.message)
    return null
  }
  return data as DbAssessmentQuestion
}

export async function deleteQuestion(questionId: string): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('assessment_questions')
    .delete()
    .eq('id', questionId)

  if (error) {
    console.error('[db/assessments] deleteQuestion error:', error.message)
    return false
  }
  return true
}

export async function reorderQuestions(
  assessmentId: string,
  questionIds: string[]
): Promise<boolean> {
  // Update each question's sequence_order in a batch
  const updates = questionIds.map((id, index) =>
    supabaseAdmin
      .from('assessment_questions')
      .update({ sequence_order: index, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('assessment_id', assessmentId)
  )

  const results = await Promise.all(updates)
  const hasError = results.some(r => r.error)

  if (hasError) {
    console.error('[db/assessments] reorderQuestions error')
    return false
  }
  return true
}

// ── Join query ─────────────────────────────────────────

export async function getAssessmentWithQuestions(
  userId: string,
  assessmentId: string
): Promise<DbAssessmentWithQuestions | null> {
  const { data, error } = await supabaseAdmin
    .from('assessments')
    .select('*, assessment_questions(*)')
    .eq('id', assessmentId)
    .eq('user_id', userId)
    .single()

  if (error || !data) return null

  // Sort questions by sequence_order
  const assessment = data as DbAssessmentWithQuestions
  assessment.assessment_questions.sort((a, b) => a.sequence_order - b.sequence_order)

  return assessment
}
