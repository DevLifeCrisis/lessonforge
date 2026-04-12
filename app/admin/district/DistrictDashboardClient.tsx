'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Building2,
  Users,
  Mail,
  BarChart3,
  Loader2,
  UserPlus,
  Trash2,
  RefreshCw,
  XCircle,
  CheckCircle,
  Clock,
  ArrowLeft,
} from 'lucide-react'
import Link from 'next/link'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface District {
  id: string
  name: string
  slug: string
  seat_count: number
  status: string
  stripe_subscription_id: string | null
  created_at: string
}

interface Member {
  id: string
  user_id: string
  role: string
  name: string
  email: string
  plans_used_this_month: number
  joined_at: string | null
}

interface Invite {
  id: string
  email: string
  status: string
  created_at: string
  expires_at: string
}

interface UsageStats {
  total_members: number
  total_plans_generated: number
  by_teacher: Array<{ user_id: string; name: string; email: string; plans_count: number }>
  by_subject: Array<{ subject: string; count: number }>
  by_grade: Array<{ grade: string; count: number }>
}

type Tab = 'overview' | 'members' | 'invites' | 'analytics'

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DistrictDashboardClient() {
  const [tab, setTab] = useState<Tab>('overview')
  const [district, setDistrict] = useState<District | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [invites, setInvites] = useState<Invite[]>([])
  const [stats, setStats] = useState<UsageStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [inviteEmail, setInviteEmail] = useState('')
  const [error, setError] = useState('')

  const fetchDistrict = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/district')
      if (!res.ok) throw new Error('Failed to load district')
      const data = await res.json() as { district: District }
      setDistrict(data.district)
    } catch {
      setError('Failed to load district data')
    }
  }, [])

  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/district/members')
      if (!res.ok) return
      const data = await res.json() as { members: Member[] }
      setMembers(data.members || [])
    } catch {
      /* ignore */
    }
  }, [])

  const fetchInvites = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/district/invites')
      if (!res.ok) return
      const data = await res.json() as { invites: Invite[] }
      setInvites(data.invites || [])
    } catch {
      /* ignore */
    }
  }, [])

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/district/usage')
      if (!res.ok) return
      const data = await res.json() as { stats: UsageStats }
      setStats(data.stats || null)
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    async function loadAll() {
      setLoading(true)
      await Promise.all([fetchDistrict(), fetchMembers(), fetchInvites(), fetchStats()])
      setLoading(false)
    }
    loadAll()
  }, [fetchDistrict, fetchMembers, fetchInvites, fetchStats])

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return
    setActionLoading('invite')
    setError('')
    try {
      const res = await fetch('/api/admin/district/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail }),
      })
      if (!res.ok) {
        const data = await res.json() as { error: string }
        setError(data.error || 'Failed to send invite')
        return
      }
      setInviteEmail('')
      await Promise.all([fetchMembers(), fetchInvites()])
    } catch {
      setError('Failed to send invite')
    } finally {
      setActionLoading(null)
    }
  }

  const handleRemoveMember = async (userId: string) => {
    setActionLoading(userId)
    try {
      await fetch('/api/admin/district/members', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId }),
      })
      await fetchMembers()
    } catch {
      setError('Failed to remove member')
    } finally {
      setActionLoading(null)
    }
  }

  const handleResendInvite = async (inviteId: string) => {
    setActionLoading(inviteId)
    try {
      await fetch('/api/admin/district/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite_id: inviteId }),
      })
      await fetchInvites()
    } catch {
      setError('Failed to resend invite')
    } finally {
      setActionLoading(null)
    }
  }

  const handleCancelInvite = async (inviteId: string) => {
    setActionLoading(inviteId)
    try {
      await fetch('/api/admin/district/invites', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite_id: inviteId }),
      })
      await fetchInvites()
    } catch {
      setError('Failed to cancel invite')
    } finally {
      setActionLoading(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    )
  }

  const seatsUsed = members.length
  const seatTotal = district?.seat_count ?? 50

  const tabs: Array<{ id: Tab; label: string; icon: typeof Building2 }> = [
    { id: 'overview', label: 'Overview', icon: Building2 },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'invites', label: 'Invites', icon: Mail },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ]

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to System Admin
        </Link>
        <div className="flex items-center gap-3 mb-2">
          <Building2 className="w-6 h-6 text-indigo-600" />
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            {district?.name || 'District Dashboard'}
          </h1>
          {district && (
            <span
              className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                district.status === 'active'
                  ? 'bg-green-100 text-green-700'
                  : district.status === 'trial'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-gray-100 text-gray-700'
              }`}
            >
              {district.status}
            </span>
          )}
        </div>
        <p className="text-gray-500">
          Manage your district teachers, invites, and usage analytics
        </p>
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 flex items-center gap-2">
          <XCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span className="text-red-700 text-sm">{error}</span>
          <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-600">
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-6 -mb-px">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      {tab === 'overview' && (
        <OverviewTab
          district={district}
          seatsUsed={seatsUsed}
          seatTotal={seatTotal}
          membersCount={members.length}
          pendingInvites={invites.filter(i => i.status === 'pending').length}
        />
      )}
      {tab === 'members' && (
        <MembersTab
          members={members}
          inviteEmail={inviteEmail}
          setInviteEmail={setInviteEmail}
          onInvite={handleInvite}
          onRemove={handleRemoveMember}
          actionLoading={actionLoading}
          seatsUsed={seatsUsed}
          seatTotal={seatTotal}
        />
      )}
      {tab === 'invites' && (
        <InvitesTab
          invites={invites}
          onResend={handleResendInvite}
          onCancel={handleCancelInvite}
          actionLoading={actionLoading}
        />
      )}
      {tab === 'analytics' && <AnalyticsTab stats={stats} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Overview Tab
// ---------------------------------------------------------------------------

function OverviewTab({
  district,
  seatsUsed,
  seatTotal,
  membersCount,
  pendingInvites,
}: {
  district: District | null
  seatsUsed: number
  seatTotal: number
  membersCount: number
  pendingInvites: number
}) {
  const seatPct = seatTotal > 0 ? Math.round((seatsUsed / seatTotal) * 100) : 0

  return (
    <div className="space-y-6">
      {/* Seat usage */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Seat Usage</h3>
        <div className="flex items-end gap-3 mb-3">
          <span className="text-4xl font-bold text-indigo-600">{seatsUsed}</span>
          <span className="text-lg text-gray-400 mb-1">/ {seatTotal} seats</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-3 mb-2">
          <div
            className="bg-indigo-600 rounded-full h-3 transition-all"
            style={{ width: `${Math.min(seatPct, 100)}%` }}
          />
        </div>
        <p className="text-sm text-gray-500">{seatPct}% of seats used</p>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={Users} label="Active Members" value={membersCount} color="indigo" />
        <StatCard icon={Mail} label="Pending Invites" value={pendingInvites} color="amber" />
        <StatCard
          icon={CheckCircle}
          label="District Status"
          value={district?.status || 'unknown'}
          color="green"
        />
      </div>

      {/* District info */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-4">District Details</h3>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-gray-500">Name</dt>
            <dd className="font-medium text-gray-900">{district?.name}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Slug</dt>
            <dd className="font-medium text-gray-900">{district?.slug}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Created</dt>
            <dd className="font-medium text-gray-900">
              {district?.created_at ? new Date(district.created_at).toLocaleDateString() : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Subscription</dt>
            <dd className="font-medium text-gray-900">
              {district?.stripe_subscription_id ? 'Active' : 'Not connected'}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Members Tab
// ---------------------------------------------------------------------------

function MembersTab({
  members,
  inviteEmail,
  setInviteEmail,
  onInvite,
  onRemove,
  actionLoading,
  seatsUsed,
  seatTotal,
}: {
  members: Member[]
  inviteEmail: string
  setInviteEmail: (v: string) => void
  onInvite: () => void
  onRemove: (userId: string) => void
  actionLoading: string | null
  seatsUsed: number
  seatTotal: number
}) {
  return (
    <div className="space-y-6">
      {/* Invite form */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-3">Invite a Teacher</h3>
        <p className="text-sm text-gray-500 mb-4">
          {seatsUsed} of {seatTotal} seats used
        </p>
        <div className="flex gap-3">
          <input
            type="email"
            value={inviteEmail}
            onChange={e => setInviteEmail(e.target.value)}
            placeholder="teacher@school.edu"
            className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            onKeyDown={e => e.key === 'Enter' && onInvite()}
          />
          <button
            onClick={onInvite}
            disabled={actionLoading === 'invite' || !inviteEmail.trim() || seatsUsed >= seatTotal}
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {actionLoading === 'invite' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            Invite
          </button>
        </div>
      </div>

      {/* Members table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Teacher Roster</h3>
          <span className="text-sm text-gray-500">{members.length} members</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
              <tr>
                <th className="px-6 py-3 text-left font-medium">Name</th>
                <th className="px-6 py-3 text-left font-medium hidden sm:table-cell">Email</th>
                <th className="px-6 py-3 text-left font-medium hidden md:table-cell">Joined</th>
                <th className="px-6 py-3 text-left font-medium">Role</th>
                <th className="px-6 py-3 text-left font-medium hidden md:table-cell">Plans (Month)</th>
                <th className="px-6 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {members.map(member => (
                <tr key={member.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-3 font-medium text-gray-900">{member.name}</td>
                  <td className="px-6 py-3 text-gray-500 hidden sm:table-cell">{member.email}</td>
                  <td className="px-6 py-3 text-gray-500 hidden md:table-cell">
                    {member.joined_at ? new Date(member.joined_at).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-6 py-3">
                    <span
                      className={`text-xs font-medium px-2 py-1 rounded-full ${
                        member.role === 'district_admin'
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {member.role === 'district_admin' ? 'Admin' : 'Teacher'}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-gray-600 hidden md:table-cell">
                    {member.plans_used_this_month}
                  </td>
                  <td className="px-6 py-3 text-right">
                    {member.role !== 'district_admin' && (
                      <button
                        onClick={() => onRemove(member.user_id)}
                        disabled={actionLoading === member.user_id}
                        className="text-red-500 hover:text-red-700 transition-colors disabled:opacity-50"
                        title="Remove member"
                      >
                        {actionLoading === member.user_id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {members.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-400">
                    No members yet. Invite teachers to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Invites Tab
// ---------------------------------------------------------------------------

function InvitesTab({
  invites,
  onResend,
  onCancel,
  actionLoading,
}: {
  invites: Invite[]
  onResend: (id: string) => void
  onCancel: (id: string) => void
  actionLoading: string | null
}) {
  const pending = invites.filter(i => i.status === 'pending')
  const others = invites.filter(i => i.status !== 'pending')

  return (
    <div className="space-y-6">
      {/* Pending */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900">Pending Invites</h3>
        </div>
        {pending.length === 0 ? (
          <div className="px-6 py-8 text-center text-gray-400">No pending invites</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {pending.map(invite => (
              <div key={invite.id} className="px-6 py-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">{invite.email}</p>
                  <p className="text-xs text-gray-500">
                    Sent {new Date(invite.created_at).toLocaleDateString()} — Expires{' '}
                    {new Date(invite.expires_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onResend(invite.id)}
                    disabled={actionLoading === invite.id}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors disabled:opacity-50"
                  >
                    {actionLoading === invite.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    Resend
                  </button>
                  <button
                    onClick={() => onCancel(invite.id)}
                    disabled={actionLoading === invite.id}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors disabled:opacity-50"
                  >
                    <XCircle className="w-3 h-3" />
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Past invites */}
      {others.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Past Invites</h3>
          </div>
          <div className="divide-y divide-gray-100">
            {others.map(invite => (
              <div key={invite.id} className="px-6 py-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">{invite.email}</p>
                  <p className="text-xs text-gray-500">
                    {new Date(invite.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium px-2 py-1 rounded-full ${
                    invite.status === 'accepted'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {invite.status === 'accepted' ? (
                    <span className="flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> Accepted
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Expired
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Analytics Tab
// ---------------------------------------------------------------------------

function AnalyticsTab({ stats }: { stats: UsageStats | null }) {
  if (!stats) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
      </div>
    )
  }

  const maxTeacherPlans = Math.max(...stats.by_teacher.map(t => t.plans_count), 1)
  const maxSubjectCount = Math.max(...stats.by_subject.map(s => s.count), 1)
  const maxGradeCount = Math.max(...stats.by_grade.map(g => g.count), 1)

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard icon={Users} label="Total Members" value={stats.total_members} color="indigo" />
        <StatCard
          icon={BarChart3}
          label="Total Plans Generated"
          value={stats.total_plans_generated}
          color="green"
        />
      </div>

      {/* Plans per teacher */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Plans by Teacher</h3>
        {stats.by_teacher.length === 0 ? (
          <p className="text-gray-400 text-sm">No data yet</p>
        ) : (
          <div className="space-y-3">
            {stats.by_teacher.map(t => (
              <div key={t.user_id}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-700 font-medium">{t.name}</span>
                  <span className="text-gray-500">{t.plans_count} plans</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className="bg-indigo-500 rounded-full h-2 transition-all"
                    style={{ width: `${(t.plans_count / maxTeacherPlans) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* By subject */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Popular Subjects</h3>
        {stats.by_subject.length === 0 ? (
          <p className="text-gray-400 text-sm">No data yet</p>
        ) : (
          <div className="space-y-3">
            {stats.by_subject.map(s => (
              <div key={s.subject}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-700 font-medium">{s.subject}</span>
                  <span className="text-gray-500">{s.count}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className="bg-emerald-500 rounded-full h-2 transition-all"
                    style={{ width: `${(s.count / maxSubjectCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* By grade */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Plans by Grade Level</h3>
        {stats.by_grade.length === 0 ? (
          <p className="text-gray-400 text-sm">No data yet</p>
        ) : (
          <div className="space-y-3">
            {stats.by_grade.map(g => (
              <div key={g.grade}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-700 font-medium">{g.grade}</span>
                  <span className="text-gray-500">{g.count}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className="bg-amber-500 rounded-full h-2 transition-all"
                    style={{ width: `${(g.count / maxGradeCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Shared components
// ---------------------------------------------------------------------------

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof Building2
  label: string
  value: string | number
  color: 'indigo' | 'green' | 'amber'
}) {
  const colorMap = {
    indigo: { bg: 'bg-indigo-100', text: 'text-indigo-600' },
    green: { bg: 'bg-green-100', text: 'text-green-600' },
    amber: { bg: 'bg-amber-100', text: 'text-amber-600' },
  }
  const c = colorMap[color]

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className={`w-10 h-10 ${c.bg} rounded-xl flex items-center justify-center mb-3`}>
        <Icon className={`w-5 h-5 ${c.text}`} />
      </div>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
      <div className="text-sm text-gray-500 mt-0.5">{label}</div>
    </div>
  )
}
