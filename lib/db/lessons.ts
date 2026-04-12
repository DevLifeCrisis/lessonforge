import { supabaseAdmin } from '../supabase'

export interface DbLessonPlan {
  id: string
  user_id: string
  title: string
  grade: string
  subject: string
  standards_state: string
  topic: string
  duration: string | null
  objectives: string | null
  materials: string | null
  activities: string | null
  assessment: string | null
  differentiation: string | null
  html_content: string | null
  scheduled_date: string | null
  is_archived: boolean
  created_at: string
  updated_at: string
}

export async function getLessonById(
  userId: string,
  planId: string
): Promise<DbLessonPlan | null> {
  const { data, error } = await supabaseAdmin
    .from('lesson_plans')
    .select('*')
    .eq('id', planId)
    .eq('user_id', userId)
    .single()

  if (error || !data) return null
  return data as DbLessonPlan
}

export async function listLessons(userId: string): Promise<DbLessonPlan[]> {
  const { data, error } = await supabaseAdmin
    .from('lesson_plans')
    .select('*')
    .eq('user_id', userId)
    .eq('is_archived', false)
    .order('created_at', { ascending: false })

  if (error || !data) return []
  return data as DbLessonPlan[]
}

export async function getLessonsByDateRange(
  userId: string,
  startDate: string,
  endDate: string
): Promise<DbLessonPlan[]> {
  const { data, error } = await supabaseAdmin
    .from('lesson_plans')
    .select('*')
    .eq('user_id', userId)
    .eq('is_archived', false)
    .gte('scheduled_date', startDate)
    .lte('scheduled_date', endDate)
    .order('scheduled_date', { ascending: true })

  if (error || !data) return []
  return data as DbLessonPlan[]
}

export async function createLesson(
  plan: Omit<DbLessonPlan, 'id' | 'is_archived' | 'created_at' | 'updated_at'>
): Promise<DbLessonPlan | null> {
  const { data, error } = await supabaseAdmin
    .from('lesson_plans')
    .insert({
      ...plan,
      is_archived: false,
    })
    .select()
    .single()

  if (error) {
    console.error('[db/lessons] createLesson error:', error.message)
    return null
  }
  return data as DbLessonPlan
}

export async function createLessonWithId(
  plan: Omit<DbLessonPlan, 'is_archived' | 'created_at' | 'updated_at'> & {
    created_at?: string
    updated_at?: string
  }
): Promise<DbLessonPlan | null> {
  const { data, error } = await supabaseAdmin
    .from('lesson_plans')
    .insert({
      ...plan,
      is_archived: false,
    })
    .select()
    .single()

  if (error) {
    console.error('[db/lessons] createLessonWithId error:', error.message)
    return null
  }
  return data as DbLessonPlan
}

export async function updateLesson(
  userId: string,
  planId: string,
  updates: Partial<
    Pick<
      DbLessonPlan,
      | 'title'
      | 'grade'
      | 'subject'
      | 'standards_state'
      | 'topic'
      | 'duration'
      | 'objectives'
      | 'materials'
      | 'activities'
      | 'assessment'
      | 'differentiation'
      | 'html_content'
      | 'scheduled_date'
      | 'is_archived'
    >
  >
): Promise<DbLessonPlan | null> {
  const { data, error } = await supabaseAdmin
    .from('lesson_plans')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', planId)
    .eq('user_id', userId)
    .select()
    .single()

  if (error) {
    console.error('[db/lessons] updateLesson error:', error.message)
    return null
  }
  return data as DbLessonPlan
}

export async function deleteLesson(
  userId: string,
  planId: string
): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('lesson_plans')
    .delete()
    .eq('id', planId)
    .eq('user_id', userId)

  if (error) {
    console.error('[db/lessons] deleteLesson error:', error.message)
    return false
  }
  return true
}
