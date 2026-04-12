export const GRADES = [
  'Kindergarten', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5',
  'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12',
]

export const SUBJECTS = [
  'Mathematics', 'English Language Arts', 'Science', 'Social Studies',
  'History', 'Geography', 'Art', 'Music', 'Physical Education',
  'Computer Science', 'Foreign Language', 'Health', 'Library/Media',
]

export const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado',
  'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho',
  'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana',
  'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota',
  'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada',
  'New Hampshire', 'New Jersey', 'New Mexico', 'New York',
  'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon',
  'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
  'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington',
  'West Virginia', 'Wisconsin', 'Wyoming', 'District of Columbia',
]

export const PRICING_TIERS = {
  starter: { name: 'Starter', price: 9.99, interval: 'month' as const, plansPerMonth: 15, model: 'GPT-3.5 Turbo' },
  professional: { name: 'Professional', price: 19.99, interval: 'month' as const, plansPerMonth: 50, model: 'GPT-4' },
  district: { name: 'District', price: null, interval: 'year' as const, plansPerMonth: Infinity, model: 'GPT-4' },
}

export type PricingTier = keyof typeof PRICING_TIERS

export const BURST_PACK_PRICE = 5
export const BURST_PACK_PLANS = 5
export const FREE_TRIAL_PLANS = 3
export const REFERRAL_BONUS_PLANS = 5

/** @deprecated Use PRICING_TIERS[tier].plansPerMonth instead */
export const PLANS_PER_MONTH = 15
