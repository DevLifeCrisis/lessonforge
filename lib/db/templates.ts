import { supabaseAdmin } from '../supabase'

export interface DbTemplate {
  id: string
  title: string
  description: string
  grade: string
  subject: string
  objectives: string | null
  materials: string | null
  activities: string | null
  assessment: string | null
  differentiation: string | null
  duration: string | null
  category: string
  is_premium: boolean
  created_by: string | null
  created_at: string
}

export interface TemplateFilters {
  subject?: string
  grade?: string
  category?: string
  search?: string
}

export async function listTemplates(
  filters: TemplateFilters = {}
): Promise<DbTemplate[]> {
  let query = supabaseAdmin
    .from('lesson_templates')
    .select('*')
    .order('created_at', { ascending: false })

  if (filters.subject) {
    query = query.eq('subject', filters.subject)
  }
  if (filters.grade) {
    query = query.eq('grade', filters.grade)
  }
  if (filters.category) {
    query = query.eq('category', filters.category)
  }
  if (filters.search) {
    query = query.or(
      `title.ilike.%${filters.search}%,description.ilike.%${filters.search}%`
    )
  }

  const { data, error } = await query

  if (error || !data) return []
  return data as DbTemplate[]
}

export async function getTemplateById(
  templateId: string
): Promise<DbTemplate | null> {
  const { data, error } = await supabaseAdmin
    .from('lesson_templates')
    .select('*')
    .eq('id', templateId)
    .single()

  if (error || !data) return null
  return data as DbTemplate
}

export async function createTemplate(
  template: Omit<DbTemplate, 'id' | 'created_at'>
): Promise<DbTemplate | null> {
  const { data, error } = await supabaseAdmin
    .from('lesson_templates')
    .insert(template)
    .select()
    .single()

  if (error) {
    console.error('[db/templates] createTemplate error:', error.message)
    return null
  }
  return data as DbTemplate
}

export async function deleteTemplate(
  templateId: string
): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('lesson_templates')
    .delete()
    .eq('id', templateId)

  if (error) {
    console.error('[db/templates] deleteTemplate error:', error.message)
    return false
  }
  return true
}
