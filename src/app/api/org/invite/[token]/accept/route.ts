import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// POST /api/org/invite/[token]/accept — accept invitation (user must be authenticated)
export async function POST(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: invitation } = await supabase
    .from('invitations')
    .select('*')
    .eq('token', token)
    .single()

  if (!invitation) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (invitation.accepted_at) return NextResponse.json({ error: 'Already accepted' }, { status: 410 })
  if (new Date(invitation.expires_at) < new Date()) return NextResponse.json({ error: 'Expired' }, { status: 410 })

  // Add to org (ignore if already member)
  const { error: memErr } = await supabase
    .from('organization_members')
    .upsert(
      {
        organization_id: invitation.organization_id,
        user_id: user.id,
        role: invitation.role,
        invited_by: invitation.invited_by,
      },
      { onConflict: 'organization_id,user_id', ignoreDuplicates: true }
    )

  if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })

  // Mark invitation accepted
  await supabase
    .from('invitations')
    .update({ accepted_at: new Date().toISOString() })
    .eq('token', token)

  return NextResponse.json({ success: true, organization_id: invitation.organization_id })
}
