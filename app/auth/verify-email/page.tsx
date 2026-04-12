'use client'

import { useState } from 'react'
import Link from 'next/link'
import { BookOpen, Mail, Loader2, CheckCircle, ArrowLeft } from 'lucide-react'

export default function VerifyEmailPage() {
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)

  const handleResend = async () => {
    setResending(true)
    try {
      const res = await fetch('/api/auth/resend-verification', { method: 'POST' })
      if (res.ok) {
        setResent(true)
      }
    } catch {
      // Silently fail — we don't want to leak whether the email exists
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
            <BookOpen className="w-6 h-6 text-white" />
          </div>
          <span className="font-bold text-gray-900 text-xl">LessonDeck</span>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
          <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Mail className="w-8 h-8 text-indigo-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Check your email</h1>
          <p className="text-gray-500 mb-6">
            We sent a verification link to your email address. Please click the link to verify your account.
          </p>

          {resent ? (
            <div className="flex items-center justify-center gap-2 text-green-600 mb-6">
              <CheckCircle className="w-5 h-5" />
              <span className="text-sm font-medium">Verification email resent!</span>
            </div>
          ) : (
            <button
              onClick={handleResend}
              disabled={resending}
              className="flex items-center justify-center gap-2 mx-auto text-sm text-indigo-600 font-medium hover:text-indigo-700 disabled:opacity-50 mb-6 min-h-[44px]"
            >
              {resending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Resending...
                </>
              ) : (
                'Resend verification email'
              )}
            </button>
          )}

          <Link
            href="/auth/signin"
            className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  )
}
