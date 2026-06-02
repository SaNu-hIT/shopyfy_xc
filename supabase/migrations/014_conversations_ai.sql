-- ============================================================
-- Migration 014 — Conversation assignment + AI suggestions table
-- ============================================================

-- assigned_to on conversations (agent who owns this conversation)
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES auth.users(id);
CREATE INDEX IF NOT EXISTS idx_conversations_assigned ON conversations(assigned_to) WHERE assigned_to IS NOT NULL;

-- ============================================================
-- AI_SUGGESTIONS — audit log for AI reply suggestions
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  prompt_messages JSONB NOT NULL DEFAULT '[]',
  suggestion TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'professional',
  was_used BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_suggestions_conv ON ai_suggestions(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_suggestions_org ON ai_suggestions(organization_id);

ALTER TABLE ai_suggestions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Org members can manage ai suggestions" ON ai_suggestions;
CREATE POLICY "Org members can manage ai suggestions" ON ai_suggestions
  FOR ALL USING (organization_id = current_org_id());
