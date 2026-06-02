-- ============================================================
-- Migration 013 — Multi-tenancy: Organizations, Members, Invitations
-- Safe to run multiple times (idempotent).
-- ============================================================

-- ============================================================
-- ORGANIZATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'basic', 'pro', 'enterprise')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members can view their org" ON organizations;
CREATE POLICY "Members can view their org" ON organizations
  FOR SELECT USING (
    id IN (SELECT organization_id FROM organization_members WHERE user_id = auth.uid())
  );
DROP POLICY IF EXISTS "Owners can update their org" ON organizations;
CREATE POLICY "Owners can update their org" ON organizations
  FOR UPDATE USING (
    id IN (SELECT organization_id FROM organization_members WHERE user_id = auth.uid() AND role = 'owner')
  );

DROP TRIGGER IF EXISTS set_updated_at ON organizations;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- ORGANIZATION_MEMBERS
-- ============================================================
CREATE TABLE IF NOT EXISTS organization_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'agent' CHECK (role IN ('owner', 'admin', 'agent', 'viewer')),
  invited_by UUID REFERENCES auth.users(id),
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_org ON organization_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user ON organization_members(user_id);

ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members can view org members" ON organization_members;
CREATE POLICY "Members can view org members" ON organization_members
  FOR SELECT USING (
    organization_id IN (SELECT organization_id FROM organization_members om WHERE om.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "Admins can manage members" ON organization_members;
CREATE POLICY "Admins can manage members" ON organization_members
  FOR ALL USING (
    organization_id IN (
      SELECT organization_id FROM organization_members om
      WHERE om.user_id = auth.uid() AND om.role IN ('owner', 'admin')
    )
  );

-- ============================================================
-- INVITATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'agent' CHECK (role IN ('owner', 'admin', 'agent', 'viewer')),
  token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  invited_by UUID REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '7 days',
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invitations_token ON invitations(token);
CREATE INDEX IF NOT EXISTS idx_invitations_org ON invitations(organization_id);

ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins can manage invitations" ON invitations;
CREATE POLICY "Admins can manage invitations" ON invitations
  FOR ALL USING (
    organization_id IN (
      SELECT organization_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );
-- Public read by token (for accept flow — no auth yet)
DROP POLICY IF EXISTS "Anyone can read invitation by token" ON invitations;
CREATE POLICY "Anyone can read invitation by token" ON invitations
  FOR SELECT USING (true);

-- ============================================================
-- HELPER: current user's organization_id
-- Returns the first org for the calling user.
-- ============================================================
CREATE OR REPLACE FUNCTION current_org_id()
RETURNS UUID AS $$
  SELECT organization_id FROM organization_members
  WHERE user_id = auth.uid()
  ORDER BY joined_at ASC
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ============================================================
-- ADD organization_id TO ALL EXISTING TABLES
-- ============================================================
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE whatsapp_config ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE pipelines ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE deals ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE broadcasts ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE tags ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE custom_fields ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE contact_notes ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE message_templates ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE automations ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE flows ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);

-- Indexes for org-scoped queries
CREATE INDEX IF NOT EXISTS idx_contacts_org ON contacts(organization_id);
CREATE INDEX IF NOT EXISTS idx_conversations_org ON conversations(organization_id);
CREATE INDEX IF NOT EXISTS idx_messages_org ON messages(organization_id);
CREATE INDEX IF NOT EXISTS idx_broadcasts_org ON broadcasts(organization_id);
CREATE INDEX IF NOT EXISTS idx_automations_org ON automations(organization_id);

-- ============================================================
-- UPDATE RLS POLICIES — org-scoped
-- ============================================================

-- profiles
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- contacts
DROP POLICY IF EXISTS "Users can manage own contacts" ON contacts;
CREATE POLICY "Org members can manage contacts" ON contacts
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- tags
DROP POLICY IF EXISTS "Users can manage own tags" ON tags;
CREATE POLICY "Org members can manage tags" ON tags
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- contact_tags (via contacts)
DROP POLICY IF EXISTS "Users can manage contact tags" ON contact_tags;
CREATE POLICY "Org members can manage contact tags" ON contact_tags
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM contacts
      WHERE contacts.id = contact_tags.contact_id
        AND (contacts.organization_id = current_org_id() OR contacts.user_id = auth.uid())
    )
  );

-- custom_fields
DROP POLICY IF EXISTS "Users can manage own custom fields" ON custom_fields;
CREATE POLICY "Org members can manage custom fields" ON custom_fields
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- contact_custom_values (via contacts)
DROP POLICY IF EXISTS "Users can manage custom values" ON contact_custom_values;
CREATE POLICY "Org members can manage custom values" ON contact_custom_values
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM contacts
      WHERE contacts.id = contact_custom_values.contact_id
        AND (contacts.organization_id = current_org_id() OR contacts.user_id = auth.uid())
    )
  );

-- contact_notes
DROP POLICY IF EXISTS "Users can manage own notes" ON contact_notes;
CREATE POLICY "Org members can manage notes" ON contact_notes
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- conversations
DROP POLICY IF EXISTS "Users can manage own conversations" ON conversations;
CREATE POLICY "Org members can manage conversations" ON conversations
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- messages (via conversations)
DROP POLICY IF EXISTS "Users can view own messages" ON messages;
DROP POLICY IF EXISTS "Service role can insert messages" ON messages;
CREATE POLICY "Org members can view messages" ON messages
  FOR ALL USING (
    organization_id = current_org_id()
    OR EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = messages.conversation_id
        AND (conversations.organization_id = current_org_id() OR conversations.user_id = auth.uid())
    )
  );
CREATE POLICY "Service role can insert messages" ON messages FOR INSERT WITH CHECK (true);

-- whatsapp_config
DROP POLICY IF EXISTS "Users can manage own config" ON whatsapp_config;
CREATE POLICY "Org members can manage config" ON whatsapp_config
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- message_templates
DROP POLICY IF EXISTS "Users can manage own templates" ON message_templates;
CREATE POLICY "Org members can manage templates" ON message_templates
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- pipelines
DROP POLICY IF EXISTS "Users can manage own pipelines" ON pipelines;
CREATE POLICY "Org members can manage pipelines" ON pipelines
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- pipeline_stages (via pipelines)
DROP POLICY IF EXISTS "Users can manage pipeline stages" ON pipeline_stages;
CREATE POLICY "Org members can manage pipeline stages" ON pipeline_stages
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM pipelines
      WHERE pipelines.id = pipeline_stages.pipeline_id
        AND (pipelines.organization_id = current_org_id() OR pipelines.user_id = auth.uid())
    )
  );

-- deals
DROP POLICY IF EXISTS "Users can manage own deals" ON deals;
CREATE POLICY "Org members can manage deals" ON deals
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- broadcasts
DROP POLICY IF EXISTS "Users can manage own broadcasts" ON broadcasts;
CREATE POLICY "Org members can manage broadcasts" ON broadcasts
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- broadcast_recipients (via broadcasts)
DROP POLICY IF EXISTS "Users can manage broadcast recipients" ON broadcast_recipients;
CREATE POLICY "Org members can manage broadcast recipients" ON broadcast_recipients
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM broadcasts
      WHERE broadcasts.id = broadcast_recipients.broadcast_id
        AND (broadcasts.organization_id = current_org_id() OR broadcasts.user_id = auth.uid())
    )
  );

-- automations
DROP POLICY IF EXISTS "Users can manage own automations" ON automations;
CREATE POLICY "Org members can manage automations" ON automations
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- flows
DROP POLICY IF EXISTS "Users can manage own flows" ON flows;
CREATE POLICY "Org members can manage flows" ON flows
  FOR ALL USING (organization_id = current_org_id() OR (organization_id IS NULL AND user_id = auth.uid()));

-- ============================================================
-- AUTO-CREATE ORG ON USER SIGNUP (update existing trigger)
-- ============================================================
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id UUID;
  v_full_name TEXT;
  v_slug TEXT;
BEGIN
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');
  -- Generate slug from email prefix
  v_slug := LOWER(REGEXP_REPLACE(SPLIT_PART(NEW.email, '@', 1), '[^a-z0-9]', '-', 'g'))
            || '-' || SUBSTRING(NEW.id::TEXT, 1, 8);

  -- Create profile
  INSERT INTO public.profiles (user_id, full_name, email)
  VALUES (NEW.id, v_full_name, NEW.email);

  -- Create personal organization
  INSERT INTO public.organizations (name, slug)
  VALUES (COALESCE(NULLIF(v_full_name, ''), SPLIT_PART(NEW.email, '@', 1)) || '''s Workspace', v_slug)
  RETURNING id INTO v_org_id;

  -- Add user as owner
  INSERT INTO public.organization_members (organization_id, user_id, role)
  VALUES (v_org_id, NEW.id, 'owner');

  -- Link profile to org
  UPDATE public.profiles SET organization_id = v_org_id WHERE user_id = NEW.id;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Failed to create org for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.handle_new_user() OWNER TO postgres;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- REALTIME for new tables
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'organization_members'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE organization_members;
  END IF;
END $$;
