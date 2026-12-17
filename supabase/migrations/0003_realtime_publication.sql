-- 0003_realtime_publication.sql
-- Enables Supabase Realtime (postgres_changes) for live multi-tab synchronization.

ALTER TABLE public.profiles REPLICA IDENTITY FULL;
ALTER TABLE public.territories REPLICA IDENTITY FULL;
ALTER TABLE public.territory_influences REPLICA IDENTITY FULL;
ALTER TABLE public.activity_events REPLICA IDENTITY FULL;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;

DO $$
DECLARE
  target_table text;
  target_tables text[] := ARRAY[
    'profiles',
    'territories',
    'territory_influences',
    'activity_events',
    'notifications'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH target_table IN ARRAY target_tables LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = target_table
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', target_table);
      END IF;
    END LOOP;
  END IF;
END
$$;
