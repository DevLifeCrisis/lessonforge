import { supabaseAdmin } from '../supabase'

export interface DbUnitPlan {
  id: string
  user_id: string
  title: string
  description: string | null
  subject: string
  grade: string
  total_days: number
  objectives: string | null
  standards_alignment: string | null
  created_at: string
  updated_at: string
}

export interface DbUnitPlanLesson {
  id: string
  unit_plan_id: string
  lesson_plan_id: string
  day_number: number
  sequence_order: number
}

export interface UnitPlanWithLessons extends DbUnitPlan {
  lessons: DbUnitPlanLesson[]
}

export async function createUnit(
  unit: Omit<DbUnitPlan, 'id' | 'created_at' | 'updated_at'>
): Promise<DbUnitPlan | null> {
  const { data, error } = await supabaseAdmin
    .from('unit_plans')
    .insert(unit)
    .select()
    .single()

  if (error) {
    console.error('[db/units] createUnit error:', error.message)
    return null
  }
  return data as DbUnitPlan
}

export async function getUnit(
  userId: string,
  unitId: string
): Promise<UnitPlanWithLessons | null> {
  const { data: unit, error } = await supabaseAdmin
    .from('unit_plans')
    .select('*')
    .eq('id', unitId)
    .eq('user_id', userId)
    .single()

  if (error || !unit) return null

  const { data: lessons, error: lessonsError } = await supabaseAdmin
    .from('unit_plan_lessons')
    .select('*')
    .eq('unit_plan_id', unitId)
    .order('day_number', { ascending: true })
    .order('sequence_order', { ascending: true })

  if (lessonsError) {
    console.error('[db/units] getUnit lessons error:', lessonsError.message)
  }

  return {
    ...(unit as DbUnitPlan),
    lessons: (lessons as DbUnitPlanLesson[]) || [],
  }
}

export async function listUnits(userId: string): Promise<DbUnitPlan[]> {
  const { data, error } = await supabaseAdmin
    .from('unit_plans')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })

  if (error || !data) return []
  return data as DbUnitPlan[]
}

export async function updateUnit(
  userId: string,
  unitId: string,
  updates: Partial<Pick<DbUnitPlan, 'title' | 'description' | 'subject' | 'grade' | 'total_days' | 'objectives' | 'standards_alignment'>>
): Promise<DbUnitPlan | null> {
  const { data, error } = await supabaseAdmin
    .from('unit_plans')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', unitId)
    .eq('user_id', userId)
    .select()
    .single()

  if (error) {
    console.error('[db/units] updateUnit error:', error.message)
    return null
  }
  return data as DbUnitPlan
}

export async function deleteUnit(
  userId: string,
  unitId: string
): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('unit_plans')
    .delete()
    .eq('id', unitId)
    .eq('user_id', userId)

  if (error) {
    console.error('[db/units] deleteUnit error:', error.message)
    return false
  }
  return true
}

export async function addLessonToUnit(
  unitPlanId: string,
  lessonPlanId: string,
  dayNumber: number,
  sequenceOrder: number
): Promise<DbUnitPlanLesson | null> {
  const { data, error } = await supabaseAdmin
    .from('unit_plan_lessons')
    .insert({
      unit_plan_id: unitPlanId,
      lesson_plan_id: lessonPlanId,
      day_number: dayNumber,
      sequence_order: sequenceOrder,
    })
    .select()
    .single()

  if (error) {
    console.error('[db/units] addLessonToUnit error:', error.message)
    return null
  }
  return data as DbUnitPlanLesson
}

export async function removeLessonFromUnit(
  unitPlanLessonId: string
): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('unit_plan_lessons')
    .delete()
    .eq('id', unitPlanLessonId)

  if (error) {
    console.error('[db/units] removeLessonFromUnit error:', error.message)
    return false
  }
  return true
}

export async function reorderLessons(
  unitPlanId: string,
  updates: Array<{ id: string; day_number: number; sequence_order: number }>
): Promise<boolean> {
  // Process updates one at a time (Supabase doesn't support batch updates easily)
  for (const update of updates) {
    const { error } = await supabaseAdmin
      .from('unit_plan_lessons')
      .update({
        day_number: update.day_number,
        sequence_order: update.sequence_order,
      })
      .eq('id', update.id)
      .eq('unit_plan_id', unitPlanId)

    if (error) {
      console.error('[db/units] reorderLessons error:', error.message)
      return false
    }
  }
  return true
}
