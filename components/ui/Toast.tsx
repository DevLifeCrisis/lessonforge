'use client'

import { useEffect, useState } from 'react'
import { CheckCircle, XCircle, Info, X } from 'lucide-react'

type ToastVariant = 'success' | 'error' | 'info'

interface ToastProps {
  message: string
  variant: ToastVariant
  onDismiss: () => void
  duration?: number
}

const variantStyles: Record<ToastVariant, string> = {
  success: 'bg-green-50 border-green-200 text-green-800',
  error: 'bg-red-50 border-red-200 text-red-800',
  info: 'bg-indigo-50 border-indigo-200 text-indigo-800',
}

const variantIcons: Record<ToastVariant, typeof CheckCircle> = {
  success: CheckCircle,
  error: XCircle,
  info: Info,
}

export default function Toast({ message, variant, onDismiss, duration = 5000 }: ToastProps) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    // Trigger entrance animation
    const enterTimeout = requestAnimationFrame(() => setVisible(true))

    const dismissTimeout = setTimeout(() => {
      setVisible(false)
      // Wait for exit animation before removing
      setTimeout(onDismiss, 200)
    }, duration)

    return () => {
      cancelAnimationFrame(enterTimeout)
      clearTimeout(dismissTimeout)
    }
  }, [duration, onDismiss])

  const handleDismiss = () => {
    setVisible(false)
    setTimeout(onDismiss, 200)
  }

  const Icon = variantIcons[variant]

  return (
    <div
      className={`pointer-events-auto flex items-center gap-3 border rounded-xl px-4 py-3 shadow-lg max-w-sm transition-all duration-200 ${variantStyles[variant]} ${
        visible ? 'translate-x-0 opacity-100' : 'translate-x-4 opacity-0'
      }`}
    >
      <Icon className="w-5 h-5 flex-shrink-0" />
      <p className="text-sm font-medium flex-1">{message}</p>
      <button
        onClick={handleDismiss}
        className="flex-shrink-0 p-1 rounded-lg hover:bg-black/5 transition-colors"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
