import { NextResponse } from 'next/server'
import { requireRole, isNextResponse } from '@/lib/auth/org'
import { createClient } from '@/lib/supabase/server'

// PATCH /api/org/members/[id] — update member role
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole('settings:team')
  if (isNextResponse(auth)) return auth

  const { id } = await params
  const { role } = await req.json()
  if (!['admin', 'agent', 'viewer'].includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
  }

  const supabase = await createClient()

  // Can't change owner's role
  const { data: target } = await supabase
    .from('organization_members')
    .select('role, user_id')
    .eq('id', id)
    .eq('organization_id', auth.member.organization_id)
    .single()

  if (!target) return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  if (target.role === 'owner') return NextResponse.json({ error: 'Cannot change owner role' }, { status: 403 })
  if (target.user_id === auth.member.user_id) return NextResponse.json({ error: 'Cannot change your own role' }, { status: 403 })

  const { error } = await supabase
    .from('organization_members')
    .update({ role })
    .eq('id', id)
    .eq('organization_id', auth.member.organization_id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}

// DELETE /api/org/members/[id] — remove member from org
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole('settings:team')
  if (isNextResponse(auth)) return auth

  const { id } = await params
  const supabase = await createClient()

  const { data: target } = await supabase
    .from('organization_members')
    .select('role, user_id')
    .eq('id', id)
    .eq('organization_id', auth.member.organization_id)
    .single()

  if (!target) return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  if (target.role === 'owner') return NextResponse.json({ error: 'Cannot remove owner' }, { status: 403 })
  if (target.user_id === auth.member.user_id) return NextResponse.json({ error: 'Cannot remove yourself' }, { status: 403 })

  const { error } = await supabase
    .from('organization_members')
    .delete()
    .eq('id', id)
    .eq('organization_id', auth.member.organization_id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}
