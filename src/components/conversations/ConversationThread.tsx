'use client'

import { useState, useCallback } from 'react'
import { MessageThread } from '@/components/inbox/message-thread'
import AssigneeDropdown from './AssigneeDropdown'
import AISuggestButton from './AISuggestButton'
import type { Conversation, Contact, Message, ConversationStatus } from '@/types'

interface Props {
  conversation: Conversation
  onStatusChange?: (id: string, status: ConversationStatus) => void
  onBack?: () => void
}

export default function ConversationThread({ conversation, onStatusChange, onBack }: Props) {
  const [messages, setMessages] = useState<Message[]>([])
  const [assignedTo, setAssignedTo] = useState<string | null>(conversation.assigned_to ?? null)
  const [aiSuggestion, setAiSuggestion] = useState('')

  const contact = (conversation as any).contacts as Contact | null

  const handleMessagesLoaded = useCallback((msgs: Message[]) => setMessages(msgs), [])
  const handleNewMessage = useCallback((msg: Message) => setMessages(p => [...p, msg]), [])
  const handleUpdateMessage = useCallback((id: string, updates: Partial<Message>) => {
    setMessages(p => p.map(m => m.id === id ? { ...m, ...updates } : m))
  }, [])

  return (
    <div className="flex flex-col h-full relative">
      {/* Assignee bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100 bg-white z-10">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400">Assigned to</span>
          <AssigneeDropdown
            conversationId={conversation.id}
            assignedTo={assignedTo}
            onAssigned={setAssignedTo}
          />
        </div>
        <AISuggestButton
          conversationId={conversation.id}
          onSuggestion={setAiSuggestion}
        />
      </div>

      <div className="flex-1 min-h-0">
        <MessageThread
          conversation={conversation}
          contact={contact}
          messages={messages}
          onMessagesLoaded={handleMessagesLoaded}
          onNewMessage={handleNewMessage}
          onUpdateMessage={handleUpdateMessage}
          onStatusChange={onStatusChange ?? (() => {})}
          onAssignChange={() => {}}
          onBack={onBack}
          aiDraftText={aiSuggestion || undefined}
          onAiDraftUsed={() => setAiSuggestion('')}
        />
      </div>
    </div>
  )
}
