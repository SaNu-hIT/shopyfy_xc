import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// POST /api/org — create a new organization (used by onboarding page)
export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { name } = await req.json()
  if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 })

  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').slice(0, 48)
    + '-' + user.id.slice(0, 8)

  const { data: org, error: orgErr } = await supabase
    .from('organizations')
    .insert({ name: name.trim(), slug })
    .select()
    .single()

  if (orgErr) return NextResponse.json({ error: orgErr.message }, { status: 500 })

  const { error: memErr } = await supabase
    .from('organization_members')
    .insert({ organization_id: org.id, user_id: user.id, role: 'owner' })

  if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })

  await supabase.from('profiles').update({ organization_id: org.id }).eq('user_id', user.id)

  return NextResponse.json({ organization: org })
}

// GET /api/org — get current user's organization
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: membership } = await supabase
    .from('organization_members')
    .select('*, organizations(*)')
    .eq('user_id', user.id)
    .order('joined_at', { ascending: true })
    .limit(1)
    .single()

  if (!membership) return NextResponse.json({ organization: null, role: null })

  return NextResponse.json({
    organization: membership.organizations,
    role: membership.role,
  })
}
