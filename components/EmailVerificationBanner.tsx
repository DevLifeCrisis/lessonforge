'use client'

import { useState } from 'react'
import { AlertTriangle, Loader2, CheckCircle, X } from 'lucide-react'

interface EmailVerificationBannerProps {
  emailVerified: boolean
}

export default function EmailVerificationBanner({ emailVerified }: EmailVerificationBannerProps) {
  const [dismissed, setDismissed] = useState(false)
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)

  if (emailVerified || dismissed) return null

  const handleResend = async () => {
    setResending(true)
    try {
      const res = await fetch('/api/auth/resend-verification', { method: 'POST' })
      if (res.ok) {
        setResent(true)
      }
    } catch {
      // Silently fail
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-6 flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="text-sm font-medium text-amber-800">
          Please verify your email address
        </p>
        <p className="text-sm text-amber-700 mt-0.5">
          Check your inbox for a verification link to access all features.
        </p>
        {resent ? (
          <div className="flex items-center gap-1.5 mt-2 text-green-600">
            <CheckCircle className="w-4 h-4" />
            <span className="text-sm font-medium">Verification email resent!</span>
          </div>
        ) : (
          <button
            onClick={handleResend}
            disabled={resending}
            className="mt-2 text-sm font-medium text-amber-800 underline hover:text-amber-900 disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {resending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Resending...
              </>
            ) : (
              'Resend verification email'
            )}
          </button>
        )}
      </div>
      <button
        onClick={() => setDismissed(true)}
        className="flex-shrink-0 p-1 rounded-lg text-amber-400 hover:text-amber-600 transition-colors"
        aria-label="Dismiss"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
