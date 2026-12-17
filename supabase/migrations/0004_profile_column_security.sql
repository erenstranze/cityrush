-- Keep the public profile fields readable for maps, activity and rankings,
-- while withholding the Supabase auth user identifier from browser clients.
REVOKE SELECT ON TABLE public.profiles FROM anon, authenticated;
GRANT SELECT (
  id, username, display_name, avatar_color, bio, xp, level, is_demo,
  created_at, updated_at
) ON TABLE public.profiles TO anon, authenticated;
REVOKE UPDATE ON TABLE public.profiles FROM anon, authenticated;
REVOKE UPDATE (
  id, auth_user_id, username, display_name, avatar_color, bio, xp, level,
  is_demo, created_at, updated_at
) ON TABLE public.profiles FROM anon, authenticated;

-- Keep the auth link out of raw WAL row payloads. Profile XP changes that
-- affect rankings are accompanied by activity events, which drive invalidation.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.profiles;
  END IF;
END
$$;

-- Explicitly retain recipient-only visibility for private notifications.
CREATE OR REPLACE FUNCTION public.cityrush_is_profile_owner(profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE public.profiles.id = profile_id
      AND public.profiles.auth_user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.cityrush_is_profile_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cityrush_is_profile_owner(uuid) TO authenticated;

GRANT UPDATE (display_name, bio, avatar_color)
  ON TABLE public.profiles TO authenticated;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.cityrush_is_profile_owner(id))
  WITH CHECK (public.cityrush_is_profile_owner(id));

-- RLS policies constrain which rows these browser roles can read; grants
-- enable the existing public map/feed subscriptions and private inbox reads.
REVOKE ALL ON TABLE public.mission_completions, public.notifications FROM anon;
GRANT SELECT ON TABLE
  public.territories,
  public.territory_influences,
  public.missions,
  public.activity_events
TO anon, authenticated;
GRANT SELECT ON TABLE
  public.mission_completions,
  public.notifications
TO authenticated;

DROP POLICY IF EXISTS "mission_completions_select_own" ON public.mission_completions;
CREATE POLICY "mission_completions_select_own"
  ON public.mission_completions
  FOR SELECT
  TO authenticated
  USING (public.cityrush_is_profile_owner(user_id));

DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (public.cityrush_is_profile_owner(user_id));
