-- Migration: Create assessment tables for LessonDeck
-- Issue #10: Interactive Quiz & Assessment Builder
-- Date: 2026-04-12

-- Assessments table
CREATE TABLE public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lesson_plan_id UUID REFERENCES public.lesson_plans(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  subject TEXT NOT NULL,
  grade TEXT NOT NULL,
  total_points INTEGER NOT NULL DEFAULT 0,
  time_limit_minutes INTEGER,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Assessment questions table
CREATE TABLE public.assessment_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  question_type TEXT NOT NULL CHECK (question_type IN ('multiple_choice', 'true_false', 'short_answer', 'matching')),
  question_text TEXT NOT NULL,
  options JSONB,
  correct_answer TEXT,
  points INTEGER NOT NULL DEFAULT 1,
  sequence_order INTEGER NOT NULL DEFAULT 0,
  explanation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_assessments_user_id ON public.assessments(user_id);
CREATE INDEX idx_assessments_lesson_plan_id ON public.assessments(lesson_plan_id);
CREATE INDEX idx_assessments_subject ON public.assessments(subject);
CREATE INDEX idx_assessments_created ON public.assessments(created_at DESC);
CREATE INDEX idx_assessment_questions_assessment_id ON public.assessment_questions(assessment_id);
CREATE INDEX idx_assessment_questions_order ON public.assessment_questions(assessment_id, sequence_order);

-- RLS
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_questions ENABLE ROW LEVEL SECURITY;

-- Assessments: users can CRUD their own
CREATE POLICY "Users read own assessments" ON public.assessments
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own assessments" ON public.assessments
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own assessments" ON public.assessments
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own assessments" ON public.assessments
  FOR DELETE USING (auth.uid() = user_id);

-- Questions: users can CRUD questions on their own assessments
CREATE POLICY "Users read own assessment questions" ON public.assessment_questions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.assessments WHERE id = assessment_id AND user_id = auth.uid())
  );
CREATE POLICY "Users insert own assessment questions" ON public.assessment_questions
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.assessments WHERE id = assessment_id AND user_id = auth.uid())
  );
CREATE POLICY "Users update own assessment questions" ON public.assessment_questions
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.assessments WHERE id = assessment_id AND user_id = auth.uid())
  );
CREATE POLICY "Users delete own assessment questions" ON public.assessment_questions
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.assessments WHERE id = assessment_id AND user_id = auth.uid())
  );
