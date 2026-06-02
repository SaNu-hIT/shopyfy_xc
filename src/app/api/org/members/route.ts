import { NextResponse } from 'next/server'
import { requireRole, isNextResponse, getCurrentMembership } from '@/lib/auth/org'
import { createClient } from '@/lib/supabase/server'

// GET /api/org/members — list all members in the current org
export async function GET() {
  const auth = await requireRole('settings:team')
  if (isNextResponse(auth)) return auth

  const supabase = await createClient()
  const { data } = await supabase
    .from('organization_members')
    .select('*, profiles(id, full_name, email, avatar_url)')
    .eq('organization_id', auth.member.organization_id)
    .order('joined_at', { ascending: true })

  return NextResponse.json({ members: data ?? [] })
}
