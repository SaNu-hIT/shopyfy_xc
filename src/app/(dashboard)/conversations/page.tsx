'use client'

import { useState } from 'react'
import ConversationList from '@/components/conversations/ConversationList'
import ConversationThread from '@/components/conversations/ConversationThread'
import type { Conversation, ConversationStatus } from '@/types'

export default function ConversationsPage() {
  const [selected, setSelected] = useState<Conversation | null>(null)

  function handleStatusChange(id: string, status: ConversationStatus) {
    if (selected?.id === id) setSelected(s => s ? { ...s, status } : s)
  }

  return (
    <div className="flex h-[calc(100vh-56px)] overflow-hidden">
      {/* Left panel — conversation list */}
      <div className={`w-full md:w-80 lg:w-96 shrink-0 flex flex-col ${selected ? 'hidden md:flex' : 'flex'}`}>
        <div className="px-4 py-3 border-b border-gray-100">
          <h1 className="text-base font-semibold text-gray-900">Conversations</h1>
        </div>
        <div className="flex-1 min-h-0">
          <ConversationList
            selectedId={selected?.id}
            onSelect={setSelected}
          />
        </div>
      </div>

      {/* Right panel — thread */}
      <div className={`flex-1 min-w-0 ${!selected ? 'hidden md:flex' : 'flex'} flex-col`}>
        {selected ? (
          <ConversationThread
            key={selected.id}
            conversation={selected}
            onStatusChange={handleStatusChange}
            onBack={() => setSelected(null)}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-400">
            Select a conversation to start
          </div>
        )}
      </div>
    </div>
  )
}
