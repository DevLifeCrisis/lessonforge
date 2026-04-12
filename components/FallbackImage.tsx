'use client'

import { useState } from 'react'
import Image, { ImageProps } from 'next/image'

/**
 * Image component with automatic fallback to a colored placeholder
 * when external images (e.g., Unsplash) fail to load (#46).
 */
export default function FallbackImage(props: ImageProps) {
  const [error, setError] = useState(false)

  if (error) {
    // Render a gradient placeholder instead of a broken image
    return (
      <div
        className={`bg-gradient-to-br from-indigo-200 to-purple-200 dark:from-indigo-900 dark:to-purple-900 ${props.className || ''}`}
        style={{
          width: typeof props.width === 'number' ? props.width : '100%',
          height: typeof props.height === 'number' ? props.height : '100%',
        }}
        role="img"
        aria-label={typeof props.alt === 'string' ? props.alt : 'Image placeholder'}
      />
    )
  }

  return (
    <Image
      {...props}
      onError={() => setError(true)}
    />
  )
}
