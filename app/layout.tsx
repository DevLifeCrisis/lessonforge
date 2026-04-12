import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import SessionProvider from '@/components/SessionProvider'
import ToastProvider from '@/components/ui/ToastProvider'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import Navbar from '@/components/Navbar'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'LessonDeck — AI-Powered Lesson Plans for Teachers',
  description: 'Generate standards-aligned, differentiated lesson plans in 30 seconds. Built for K-12 teachers.',
  keywords: 'lesson plans, AI, teacher tools, K-12, education, standards-aligned',
  openGraph: {
    title: 'LessonDeck — AI-Powered Lesson Plans for Teachers',
    description: 'Generate standards-aligned, differentiated lesson plans in 30 seconds. Built for K-12 teachers.',
    siteName: 'LessonDeck',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'LessonDeck' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LessonDeck — AI-Powered Lesson Plans for Teachers',
    description: 'Generate standards-aligned, differentiated lesson plans in 30 seconds. Built for K-12 teachers.',
    images: ['/og-image.png'],
  },
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)

  return (
    <html lang="en">
      <body className={`${inter.className} bg-gray-50 min-h-screen`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[100] focus:bg-indigo-600 focus:text-white focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm focus:font-medium"
        >
          Skip to content
        </a>
        <SessionProvider session={session}>
          <ToastProvider>
            <Navbar />
            <main id="main-content">{children}</main>
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  )
}
