-- Districts/Organizations
CREATE TABLE public.districts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  admin_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  seat_count INTEGER NOT NULL DEFAULT 50,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'trial')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- District memberships
CREATE TABLE public.district_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'teacher' CHECK (role IN ('teacher', 'district_admin')),
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  joined_at TIMESTAMPTZ,
  UNIQUE(district_id, user_id)
);

-- District invites
CREATE TABLE public.district_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  invited_by UUID NOT NULL REFERENCES public.profiles(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  UNIQUE(district_id, email)
);

-- Indexes
CREATE INDEX idx_district_members_district ON public.district_members(district_id);
CREATE INDEX idx_district_members_user ON public.district_members(user_id);
CREATE INDEX idx_district_invites_email ON public.district_invites(email);

-- RLS
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.district_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.district_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "District admins manage their district" ON public.districts
  FOR ALL USING (admin_user_id = auth.uid());
CREATE POLICY "Members read own district" ON public.districts
  FOR SELECT USING (id IN (SELECT district_id FROM public.district_members WHERE user_id = auth.uid()));
CREATE POLICY "District admins manage members" ON public.district_members
  FOR ALL USING (district_id IN (SELECT id FROM public.districts WHERE admin_user_id = auth.uid()));
CREATE POLICY "Members read own membership" ON public.district_members
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "District admins manage invites" ON public.district_invites
  FOR ALL USING (district_id IN (SELECT id FROM public.districts WHERE admin_user_id = auth.uid()));
