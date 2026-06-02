import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// GET /api/org/invite/[token] — look up invitation (public — used before auth)
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const supabase = await createClient()

  const { data: invitation } = await supabase
    .from('invitations')
    .select('*, organizations(id, name, plan)')
    .eq('token', token)
    .single()

  if (!invitation) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (invitation.accepted_at) return NextResponse.json({ error: 'Already accepted' }, { status: 410 })
  if (new Date(invitation.expires_at) < new Date()) return NextResponse.json({ error: 'Expired' }, { status: 410 })

  return NextResponse.json({ invitation })
}

// DELETE /api/org/invite/[token] — revoke invitation
export async function DELETE(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { error } = await supabase
    .from('invitations')
    .delete()
    .eq('token', token)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
