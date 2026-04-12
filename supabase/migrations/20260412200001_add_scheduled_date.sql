-- Migration: Add scheduled_date to lesson_plans for calendar scheduling
-- Date: 2026-04-12

ALTER TABLE public.lesson_plans
  ADD COLUMN scheduled_date DATE;

CREATE INDEX idx_lesson_plans_user_scheduled
  ON public.lesson_plans(user_id, scheduled_date)
  WHERE scheduled_date IS NOT NULL;
