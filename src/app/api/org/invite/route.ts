import { NextResponse } from 'next/server'
import { requireRole, isNextResponse } from '@/lib/auth/org'
import { createClient } from '@/lib/supabase/server'
import type { OrgRole } from '@/types'

// POST /api/org/invite — send an invitation
export async function POST(req: Request) {
  const auth = await requireRole('settings:team')
  if (isNextResponse(auth)) return auth

  const { email, role = 'agent' }: { email: string; role: OrgRole } = await req.json()
  if (!email) return NextResponse.json({ error: 'Email is required' }, { status: 400 })
  if (!['admin', 'agent', 'viewer'].includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
  }

  const supabase = await createClient()

  // Check if already a member
  const { data: existing } = await supabase
    .from('organization_members')
    .select('id')
    .eq('organization_id', auth.member.organization_id)
    .in('user_id', [
      supabase.from('profiles').select('user_id').eq('email', email)
    ])

  // Upsert invitation (resend if pending)
  const { data: invitation, error } = await supabase
    .from('invitations')
    .upsert(
      {
        organization_id: auth.member.organization_id,
        email: email.toLowerCase().trim(),
        role,
        invited_by: auth.member.user_id,
        accepted_at: null,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      },
      { onConflict: 'organization_id,email', ignoreDuplicates: false }
    )
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const { data: org } = await supabase
    .from('organizations')
    .select('name')
    .eq('id', auth.member.organization_id)
    .single()

  const inviteUrl = `${process.env.NEXT_PUBLIC_CANONICAL_URL || 'http://localhost:3000'}/invite/${invitation.token}`

  // Send email if Resend key is configured
  if (process.env.RESEND_API_KEY) {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'noreply@wacrm.app',
        to: email,
        subject: `You've been invited to ${org?.name || 'a workspace'} on WaCRM`,
        html: `
          <p>You've been invited to join <strong>${org?.name || 'a workspace'}</strong> on WaCRM as ${role}.</p>
          <p><a href="${inviteUrl}" style="background:#16a34a;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;display:inline-block;">Accept invitation</a></p>
          <p style="color:#888;font-size:12px;">This link expires in 7 days.</p>
        `,
      }),
    })
  }

  return NextResponse.json({ invitation, inviteUrl })
}

// GET /api/org/invite — list pending invitations
export async function GET() {
  const auth = await requireRole('settings:team')
  if (isNextResponse(auth)) return auth

  const supabase = await createClient()
  const { data } = await supabase
    .from('invitations')
    .select('*')
    .eq('organization_id', auth.member.organization_id)
    .is('accepted_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })

  return NextResponse.json({ invitations: data ?? [] })
}
