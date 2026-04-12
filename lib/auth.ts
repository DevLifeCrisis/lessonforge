import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { supabaseAdmin } from './supabase'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const { data, error } = await supabaseAdmin.auth.signInWithPassword({
          email: credentials.email,
          password: credentials.password,
        })

        if (error || !data.user) return null

        const meta = data.user.user_metadata as Record<string, unknown>

        return {
          id: data.user.id,
          email: data.user.email!,
          name: (meta.name as string) || data.user.email!.split('@')[0],
          role: (meta.role as string) || 'teacher',
          subscriptionStatus: (meta.subscriptionStatus as string) || 'inactive',
          plansUsedThisMonth: (meta.plansUsedThisMonth as number) || 0,
          burstPlans: (meta.burstPlans as number) || 0,
          referralCode: (meta.referralCode as string) || '',
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // On initial sign-in, seed the token with the user object
      if (user) {
        token.id = user.id
      }

      // Always fetch fresh user data from Supabase on every JWT invocation
      // so that role changes, subscription updates, and plan counts stay current
      if (token.id) {
        try {
          const { data: { user: freshUser } } = await supabaseAdmin.auth.admin.getUserById(token.id as string)
          if (freshUser) {
            const meta = freshUser.user_metadata as Record<string, unknown>
            token.role = (meta.role as string) || 'teacher'
            token.subscriptionStatus = (meta.subscriptionStatus as string) || 'inactive'
            token.plansUsedThisMonth = (meta.plansUsedThisMonth as number) || 0
            token.burstPlans = (meta.burstPlans as number) || 0
            token.referralCode = (meta.referralCode as string) || ''
          }
        } catch {
          // If Supabase is unreachable, keep stale token data rather than failing
        }
      }

      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.subscriptionStatus = token.subscriptionStatus as string
        session.user.plansUsedThisMonth = token.plansUsedThisMonth as number
        session.user.burstPlans = token.burstPlans as number
        session.user.referralCode = token.referralCode as string
      }
      return session
    },
  },
  pages: {
    signIn: '/auth/signin',
  },
  session: {
    strategy: 'jwt',
  },
  secret: process.env.NEXTAUTH_SECRET,
}
