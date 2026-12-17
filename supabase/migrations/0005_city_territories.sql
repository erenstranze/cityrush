-- Mark existing Ankara rows as historic and use Eskişehir for future territory rows.
-- No territory, owner, mission completion, profile, or activity rows are deleted.
ALTER TABLE public.territories
  ADD COLUMN IF NOT EXISTS city_key text;

UPDATE public.territories
SET city_key = 'ankara'
WHERE city_key IS NULL;

ALTER TABLE public.territories
  ALTER COLUMN city_key SET DEFAULT 'eskisehir',
  ALTER COLUMN city_key SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'territories_city_key_check'
      AND conrelid = 'public.territories'::regclass
  ) THEN
    ALTER TABLE public.territories
      ADD CONSTRAINT territories_city_key_check
      CHECK (city_key IN ('ankara', 'eskisehir'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS territories_city_key_idx
  ON public.territories (city_key);
