import { createClient } from '@/lib/supabase/server'
import { type OrgRole, type Permission, can } from './roles'
import { NextResponse } from 'next/server'

export interface OrgMember {
  organization_id: string
  user_id: string
  role: OrgRole
}

export interface Organization {
  id: string
  name: string
  slug: string
  plan: 'free' | 'basic' | 'pro' | 'enterprise'
  created_at: string
}

export async function getCurrentMembership(): Promise<OrgMember | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data } = await supabase
    .from('organization_members')
    .select('organization_id, user_id, role')
    .eq('user_id', user.id)
    .order('joined_at', { ascending: true })
    .limit(1)
    .single()

  return data as OrgMember | null
}

export async function getCurrentOrg(): Promise<Organization | null> {
  const supabase = await createClient()
  const membership = await getCurrentMembership()
  if (!membership) return null

  const { data } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', membership.organization_id)
    .single()

  return data as Organization | null
}

export async function requireRole(
  permission: Permission
): Promise<{ member: OrgMember } | NextResponse> {
  const member = await getCurrentMembership()

  if (!member) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!can(member.role as OrgRole, permission)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  return { member }
}

export function isNextResponse(v: unknown): v is NextResponse {
  return v instanceof NextResponse
}
