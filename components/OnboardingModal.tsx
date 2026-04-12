'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { BookOpen, User, Sparkles, ArrowRight, X } from 'lucide-react'

interface OnboardingModalProps {
  userName: string
}

const GRADE_OPTIONS = ['K-2', '3-5', '6-8', '9-12']
const SUBJECT_OPTIONS = ['Math', 'Science', 'English/LA', 'Social Studies', 'Other']

export default function OnboardingModal({ userName }: OnboardingModalProps) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(userName)
  const [grades, setGrades] = useState<string[]>([])
  const [subjects, setSubjects] = useState<string[]>([])
  const [closing, setClosing] = useState(false)

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter(g => g !== item) : [...list, item])
  }

  const handleComplete = async () => {
    setClosing(true)
    try {
      await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() || userName, onboardingCompleted: true }),
      })
    } catch {
      // Non-critical — just close
    }
    setClosing(false)
  }

  const handleSkip = async () => {
    setClosing(true)
    try {
      await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ onboardingCompleted: true }),
      })
    } catch {
      // Non-critical
    }
    setClosing(false)
  }

  const handleCreateFirst = async () => {
    await handleComplete()
    router.push('/create')
  }

  if (closing) return null

  const steps = [
    // Step 1: Welcome
    <div key="welcome" className="text-center">
      <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-900/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
        <BookOpen className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
      </div>
      <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Welcome to LessonDeck!</h2>
      <p className="text-gray-600 dark:text-gray-400 mb-6 text-sm">
        Let&apos;s get you set up in 30 seconds.
      </p>
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 text-left">
          What should we call you?
        </label>
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          maxLength={100}
          className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="Ms. Johnson"
        />
      </div>
      <button
        onClick={() => setStep(1)}
        className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors"
      >
        Next
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>,

    // Step 2: Preferences
    <div key="preferences">
      <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
        <User className="w-8 h-8 text-purple-600 dark:text-purple-400" />
      </div>
      <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 text-center">Your teaching profile</h2>
      <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm text-center">
        Select your grade levels and subjects (optional).
      </p>
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Grade levels</label>
        <div className="flex flex-wrap gap-2">
          {GRADE_OPTIONS.map(g => (
            <button
              key={g}
              onClick={() => toggleItem(grades, setGrades, g)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                grades.includes(g)
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Subjects</label>
        <div className="flex flex-wrap gap-2">
          {SUBJECT_OPTIONS.map(s => (
            <button
              key={s}
              onClick={() => toggleItem(subjects, setSubjects, s)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                subjects.includes(s)
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <button
        onClick={() => setStep(2)}
        className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors"
      >
        Next
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>,

    // Step 3: CTA
    <div key="cta" className="text-center">
      <div className="w-16 h-16 bg-green-100 dark:bg-green-900/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
        <Sparkles className="w-8 h-8 text-green-600 dark:text-green-400" />
      </div>
      <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">You&apos;re all set!</h2>
      <p className="text-gray-600 dark:text-gray-400 mb-6 text-sm">
        Generate your first AI-powered lesson plan in about 30 seconds.
      </p>
      <button
        onClick={handleCreateFirst}
        className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors mb-3"
      >
        <Sparkles className="w-4 h-4" />
        Generate Your First Plan
      </button>
      <button
        onClick={handleComplete}
        className="w-full text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 py-2"
      >
        Skip for now
      </button>
    </div>,
  ]

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-md w-full p-6 relative">
        {/* Skip button */}
        <button
          onClick={handleSkip}
          className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          aria-label="Close onboarding"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Progress */}
        <div className="flex gap-1.5 mb-6">
          {[0, 1, 2].map(i => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i <= step ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-gray-700'
              }`}
            />
          ))}
        </div>

        {steps[step]}
      </div>
    </div>
  )
}
