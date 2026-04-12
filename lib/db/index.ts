// Database query layer — all Supabase table access goes through here.
// No raw Supabase queries in API routes or components.

export {
  getProfile,
  upsertProfile,
  updateProfile,
} from './profiles'
export type { DbProfile } from './profiles'

export {
  getLessonById,
  listLessons,
  getLessonsByDateRange,
  createLesson,
  createLessonWithId,
  updateLesson,
  deleteLesson,
} from './lessons'
export type { DbLessonPlan } from './lessons'

export {
  getSubscription,
  upsertSubscription,
  updateSubscriptionStatus,
} from './subscriptions'
export type { DbSubscription } from './subscriptions'

export {
  getUsage,
  ensureUsageRow,
  incrementPlansGenerated,
  incrementBurstUsed,
  getBurstBalance,
  upsertBurstBalance,
  decrementBurstBalance,
  addBurstPlans,
} from './usage'
export type { DbUsage, DbBurstBalance } from './usage'

export {
  createReferral,
  findReferralByCode,
  getReferralsByReferrer,
  completeReferral,
  findReferrerByCode,
} from './referrals'
export type { DbReferral } from './referrals'

export {
  createUnit,
  getUnit,
  listUnits,
  updateUnit,
  deleteUnit,
  addLessonToUnit,
  removeLessonFromUnit,
  reorderLessons,
} from './units'
export type { DbUnitPlan, DbUnitPlanLesson, UnitPlanWithLessons } from './units'

export {
  listTemplates,
  getTemplateById,
  createTemplate,
  deleteTemplate,
} from './templates'
export type { DbTemplate, TemplateFilters } from './templates'

export {
  // Types
  type District,
  type DistrictMember,
  type DistrictInvite,
  type DistrictUsageStats,

  // District CRUD
  getDistrict,
  getDistrictByAdmin,
  createDistrict,

  // Members
  listDistrictMembers,
  addDistrictMember,
  removeDistrictMember,

  // Invites
  createDistrictInvite,
  getDistrictInviteById,
  listDistrictInvites,
  cancelDistrictInvite,
  resendDistrictInvite,
  getPendingInviteByEmail,
  acceptDistrictInvite,

  // Usage
  getDistrictUsageStats,

  // Helpers
  isDistrictAdmin,
  getDistrictForUser,
} from './districts'

export {
  // Types
  type DbAssessment,
  type DbAssessmentQuestion,
  type DbAssessmentWithQuestions,
  type McOption,
  type QuestionType,

  // Assessment CRUD
  createAssessment,
  getAssessment,
  listAssessments,
  updateAssessment,
  deleteAssessment,

  // Question CRUD
  addQuestion,
  updateQuestion,
  deleteQuestion,
  reorderQuestions,

  // Join query
  getAssessmentWithQuestions,
} from './assessments'

export {
  // Types
  type DbAssessmentResult,
  type AnswerEntry,
  type AssessmentStats,
  type QuestionStat,

  // CRUD
  recordResult,
  getResultsForAssessment,
  getAssessmentStats,
} from './assessment-results'
