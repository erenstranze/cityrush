-- 0001_auth_profile_trigger.sql
-- Idempotent link between Supabase `auth.users` and Drizzle-managed `public.profiles`.
-- Does NOT modify `auth.users` table structure; attaches an after-insert trigger only.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_auth_user_id_fkey'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_auth_user_id_fkey
      FOREIGN KEY (auth_user_id)
      REFERENCES auth.users(id)
      ON DELETE CASCADE;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  raw_username text;
  base_username text;
  candidate_username text;
  display_name_val text;
BEGIN
  raw_username := COALESCE(
    NEW.raw_user_meta_data ->> 'username',
    split_part(COALESCE(NEW.email, 'player'), '@', 1)
  );

  base_username := lower(regexp_replace(raw_username, '[^a-zA-Z0-9_]', '_', 'g'));
  base_username := trim(both '_' from base_username);
  IF length(base_username) < 3 THEN
    base_username := 'runner';
  END IF;
  base_username := left(base_username, 20);

  candidate_username := base_username;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = candidate_username) THEN
    candidate_username := left(base_username, 15) || '_' || substr(replace(NEW.id::text, '-', ''), 1, 4);
  END IF;

  display_name_val := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    candidate_username
  );

  INSERT INTO public.profiles (
    id,
    auth_user_id,
    username,
    display_name,
    avatar_color,
    is_demo
  )
  VALUES (
    NEW.id,
    NEW.id,
    candidate_username,
    display_name_val,
    '#F59E0B',
    false
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS territories_set_updated_at ON public.territories;
CREATE TRIGGER territories_set_updated_at
  BEFORE UPDATE ON public.territories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS territory_influences_set_updated_at ON public.territory_influences;
CREATE TRIGGER territory_influences_set_updated_at
  BEFORE UPDATE ON public.territory_influences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
