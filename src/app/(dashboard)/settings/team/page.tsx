import { createClient } from '@/lib/supabase/server'
import { getCurrentMembership } from '@/lib/auth/org'
import TeamSettings from '@/components/settings/TeamSettings'
import { redirect } from 'next/navigation'
import type { OrgRole } from '@/types'

export default async function TeamSettingsPage() {
  const membership = await getCurrentMembership()
  if (!membership) redirect('/login')

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-gray-900">Team</h2>
        <p className="text-sm text-gray-500 mt-1">
          Manage team members and their access levels.
        </p>
      </div>
      <TeamSettings currentRole={membership.role as OrgRole} />
    </div>
  )
}
