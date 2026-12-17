-- 0002_rls_policies.sql
-- Idempotent Row Level Security policies for CityRush.
-- Design principle:
--   - Clients can READ public game state and subscribe via Supabase Realtime.
--   - All game state mutations (XP, influence, territory ownership, completions)
--     must go through verified Next.js server routes using Drizzle transactions,
--     preventing client-side tampering via DevTools.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.territories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.territory_influences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- profiles: public read (contains no PII/email), server-only writes
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
CREATE POLICY "profiles_select_public"
  ON public.profiles
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- territories: public read, server-only writes
DROP POLICY IF EXISTS "territories_select_public" ON public.territories;
CREATE POLICY "territories_select_public"
  ON public.territories
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- territory_influences: public read for territory competition & realtime, server-only writes
DROP POLICY IF EXISTS "territory_influences_select_public" ON public.territory_influences;
CREATE POLICY "territory_influences_select_public"
  ON public.territory_influences
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- missions: public read for active missions
DROP POLICY IF EXISTS "missions_select_active" ON public.missions;
CREATE POLICY "missions_select_active"
  ON public.missions
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- mission_completions: authenticated user can read only their own completion history
DROP POLICY IF EXISTS "mission_completions_select_own" ON public.mission_completions;
CREATE POLICY "mission_completions_select_own"
  ON public.mission_completions
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- activity_events: public read for live city activity feed & realtime
DROP POLICY IF EXISTS "activity_events_select_public" ON public.activity_events;
CREATE POLICY "activity_events_select_public"
  ON public.activity_events
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- notifications: strictly scoped to the recipient player
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);
