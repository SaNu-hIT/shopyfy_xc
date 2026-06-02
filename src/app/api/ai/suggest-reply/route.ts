import { NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { getCurrentMembership } from '@/lib/auth/org'
import { can } from '@/lib/auth/roles'
import type { OrgRole } from '@/types'

const client = new Anthropic()

export async function POST(req: Request) {
  const membership = await getCurrentMembership()
  if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!can(membership.role as OrgRole, 'ai:suggest')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { conversationId, tone = 'professional' } = await req.json()
  if (!conversationId) return NextResponse.json({ error: 'conversationId required' }, { status: 400 })

  const supabase = await createClient()

  // Fetch conversation + contact
  const { data: conversation } = await supabase
    .from('conversations')
    .select('id, contacts(name, phone)')
    .eq('id', conversationId)
    .single()

  if (!conversation) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })

  // Fetch last 20 messages
  const { data: messages } = await supabase
    .from('messages')
    .select('content_text, sender_type, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(20)

  if (!messages?.length) {
    return NextResponse.json({ error: 'No messages to base suggestion on' }, { status: 400 })
  }

  const reversed = [...messages].reverse()
  const contact = (conversation as any).contacts
  const contactName = contact?.name || contact?.phone || 'the customer'

  const transcript = reversed
    .filter(m => m.content_text)
    .map(m => `${m.sender_type === 'customer' ? 'Customer' : 'Agent'}: ${m.content_text}`)
    .join('\n')

  const promptMessages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: `Conversation with ${contactName}:\n\n${transcript}\n\nWrite the next agent reply only. No preamble, no quotes, no label.`,
    },
  ]

  const toneGuide: Record<string, string> = {
    professional: 'formal, clear, and respectful',
    friendly:     'warm, conversational, and approachable',
    concise:      'brief and to the point — maximum 2 sentences',
    empathetic:   'understanding and caring, acknowledging the customer\'s feelings',
  }

  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 300,
    system: `You are a helpful customer support agent. Write WhatsApp reply messages.
Rules: no markdown, no bullet points, no emojis unless the customer used them, plain text only.
Tone: ${toneGuide[tone] || toneGuide.professional}.
Reply in the same language as the customer's last message.
Keep it under 3 sentences.`,
    messages: promptMessages,
  })

  const suggestion = response.content[0].type === 'text' ? response.content[0].text.trim() : ''

  // Log for quality tracking
  await supabase.from('ai_suggestions').insert({
    organization_id: membership.organization_id,
    conversation_id: conversationId,
    user_id: membership.user_id,
    prompt_messages: promptMessages,
    suggestion,
    tone,
    was_used: false,
  })

  return NextResponse.json({ suggestion })
}

// PATCH /api/ai/suggest-reply — mark a suggestion as used
export async function PATCH(req: Request) {
  const membership = await getCurrentMembership()
  if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { suggestion_id } = await req.json()
  const supabase = await createClient()
  await supabase
    .from('ai_suggestions')
    .update({ was_used: true })
    .eq('id', suggestion_id)
    .eq('organization_id', membership.organization_id)

  return NextResponse.json({ success: true })
}
