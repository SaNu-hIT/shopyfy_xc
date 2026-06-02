'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Mail, Trash2, ChevronDown, UserPlus, Clock } from 'lucide-react'
import { ROLE_OPTIONS, roleLabel, type OrgRole } from '@/lib/auth/roles'
import type { OrganizationMember, Invitation } from '@/types'

export default function TeamSettings({ currentRole }: { currentRole: OrgRole }) {
  const [members, setMembers] = useState<OrganizationMember[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<OrgRole>('agent')
  const [inviting, setInviting] = useState(false)

  const canManage = ['owner', 'admin'].includes(currentRole)

  useEffect(() => {
    loadTeam()
  }, [])

  async function loadTeam() {
    const [membersRes, invitesRes] = await Promise.all([
      fetch('/api/org/members'),
      fetch('/api/org/invite'),
    ])
    if (membersRes.ok) setMembers((await membersRes.json()).members)
    if (invitesRes.ok) setInvitations((await invitesRes.json()).invitations)
    setLoading(false)
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    setInviting(true)
    const res = await fetch('/api/org/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    })
    const data = await res.json()
    if (!res.ok) {
      toast.error(data.error || 'Failed to send invite')
    } else {
      toast.success(`Invitation sent to ${inviteEmail}`)
      setInviteEmail('')
      loadTeam()
    }
    setInviting(false)
  }

  async function updateRole(memberId: string, role: string) {
    const res = await fetch(`/api/org/members/${memberId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    })
    if (!res.ok) {
      toast.error('Failed to update role')
    } else {
      toast.success('Role updated')
      loadTeam()
    }
  }

  async function removeMember(memberId: string) {
    if (!confirm('Remove this member from the workspace?')) return
    const res = await fetch(`/api/org/members/${memberId}`, { method: 'DELETE' })
    if (!res.ok) toast.error('Failed to remove member')
    else { toast.success('Member removed'); loadTeam() }
  }

  async function revokeInvite(token: string) {
    const res = await fetch(`/api/org/invite/${token}`, { method: 'DELETE' })
    if (!res.ok) toast.error('Failed to revoke invitation')
    else { toast.success('Invitation revoked'); loadTeam() }
  }

  if (loading) return <div className="p-6 text-sm text-gray-400">Loading team…</div>

  return (
    <div className="max-w-2xl space-y-8">
      {/* Invite form */}
      {canManage && (
        <section>
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Invite a team member</h3>
          <form onSubmit={handleInvite} className="flex gap-2">
            <input
              type="email"
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              placeholder="colleague@example.com"
              required
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <select
              value={inviteRole}
              onChange={e => setInviteRole(e.target.value as OrgRole)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              {ROLE_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={inviting}
              className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
            >
              <UserPlus size={14} />
              {inviting ? 'Sending…' : 'Invite'}
            </button>
          </form>
        </section>
      )}

      {/* Members table */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Members ({members.length})</h3>
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          {members.map((m, i) => {
            const profile = (m as any).profiles
            return (
              <div
                key={m.id}
                className={`flex items-center justify-between px-4 py-3 ${i < members.length - 1 ? 'border-b border-gray-100' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-xs font-semibold text-green-700">
                    {profile?.full_name?.[0]?.toUpperCase() || profile?.email?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-800">{profile?.full_name || '—'}</p>
                    <p className="text-xs text-gray-400">{profile?.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {canManage && m.role !== 'owner' ? (
                    <select
                      value={m.role}
                      onChange={e => updateRole(m.id, e.target.value)}
                      className="text-xs border border-gray-200 rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-green-500"
                    >
                      {ROLE_OPTIONS.map(o => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-md capitalize">
                      {roleLabel(m.role)}
                    </span>
                  )}
                  {canManage && m.role !== 'owner' && (
                    <button
                      onClick={() => removeMember(m.id)}
                      className="text-gray-300 hover:text-red-500 transition-colors"
                      title="Remove member"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Pending invitations */}
      {canManage && invitations.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
            <Clock size={13} />
            Pending invitations ({invitations.length})
          </h3>
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            {invitations.map((inv, i) => (
              <div
                key={inv.id}
                className={`flex items-center justify-between px-4 py-3 ${i < invitations.length - 1 ? 'border-b border-gray-100' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                    <Mail size={13} className="text-gray-400" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-700">{inv.email}</p>
                    <p className="text-xs text-gray-400">
                      Expires {new Date(inv.expires_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400 capitalize">{inv.role}</span>
                  <button
                    onClick={() => revokeInvite(inv.token)}
                    className="text-gray-300 hover:text-red-500 transition-colors"
                    title="Revoke invitation"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
