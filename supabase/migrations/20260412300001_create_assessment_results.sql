-- Migration: Create assessment results table
-- Issue #22: Student Progress Tracking & Analytics
-- Date: 2026-04-12

CREATE TABLE public.assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  total_points INTEGER NOT NULL DEFAULT 0,
  time_taken_minutes INTEGER,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  answers JSONB
);

-- Indexes
CREATE INDEX idx_assessment_results_assessment_id ON public.assessment_results(assessment_id);
CREATE INDEX idx_assessment_results_completed ON public.assessment_results(completed_at DESC);

-- RLS: users can CRUD results for their own assessments
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own assessment results" ON public.assessment_results
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.assessments WHERE id = assessment_id AND user_id = auth.uid())
  );
CREATE POLICY "Users insert own assessment results" ON public.assessment_results
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.assessments WHERE id = assessment_id AND user_id = auth.uid())
  );
CREATE POLICY "Users update own assessment results" ON public.assessment_results
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.assessments WHERE id = assessment_id AND user_id = auth.uid())
  );
CREATE POLICY "Users delete own assessment results" ON public.assessment_results
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.assessments WHERE id = assessment_id AND user_id = auth.uid())
  );
