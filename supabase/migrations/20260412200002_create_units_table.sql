-- Migration: Create unit_plans and unit_plan_lessons tables
-- Date: 2026-04-12

CREATE TABLE public.unit_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  subject TEXT NOT NULL,
  grade TEXT NOT NULL,
  total_days INTEGER NOT NULL DEFAULT 1,
  objectives TEXT,
  standards_alignment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.unit_plan_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_plan_id UUID NOT NULL REFERENCES public.unit_plans(id) ON DELETE CASCADE,
  lesson_plan_id UUID NOT NULL REFERENCES public.lesson_plans(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  sequence_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE(unit_plan_id, lesson_plan_id)
);

-- Indexes
CREATE INDEX idx_unit_plans_user ON public.unit_plans(user_id);
CREATE INDEX idx_unit_plan_lessons_unit ON public.unit_plan_lessons(unit_plan_id);
CREATE INDEX idx_unit_plan_lessons_lesson ON public.unit_plan_lessons(lesson_plan_id);

-- RLS
ALTER TABLE public.unit_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unit_plan_lessons ENABLE ROW LEVEL SECURITY;

-- Users can CRUD their own unit plans
CREATE POLICY "Users read own unit plans" ON public.unit_plans
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own unit plans" ON public.unit_plans
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own unit plans" ON public.unit_plans
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own unit plans" ON public.unit_plans
  FOR DELETE USING (auth.uid() = user_id);

-- Users can manage lessons in their own unit plans (via join)
CREATE POLICY "Users read own unit plan lessons" ON public.unit_plan_lessons
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.unit_plans WHERE id = unit_plan_id AND user_id = auth.uid())
  );
CREATE POLICY "Users insert own unit plan lessons" ON public.unit_plan_lessons
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.unit_plans WHERE id = unit_plan_id AND user_id = auth.uid())
  );
CREATE POLICY "Users update own unit plan lessons" ON public.unit_plan_lessons
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.unit_plans WHERE id = unit_plan_id AND user_id = auth.uid())
  );
CREATE POLICY "Users delete own unit plan lessons" ON public.unit_plan_lessons
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.unit_plans WHERE id = unit_plan_id AND user_id = auth.uid())
  );
