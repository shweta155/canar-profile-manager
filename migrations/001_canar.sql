BEGIN;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS cancel_at_end boolean NOT NULL DEFAULT false;
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS linkedin text,
  ADD COLUMN IF NOT EXISTS github text,
  ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE education
  ADD COLUMN IF NOT EXISTS specialization text,
  ADD COLUMN IF NOT EXISTS start_year integer,
  ADD COLUMN IF NOT EXISTS end_year integer,
  ADD COLUMN IF NOT EXISTS pursuing boolean DEFAULT false;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false;
-- Never prefer an expired plan over an unexpired one during initial reconciliation.
-- Ambiguous current balances require review rather than automatic deactivation.
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM subscriptions WHERE active AND (end_date IS NULL OR end_date>now())
            GROUP BY user_id HAVING count(*)>1) THEN
   RAISE EXCEPTION 'Multiple current subscriptions require review before migration';
 END IF;
END $$;
WITH ranked AS (
 SELECT id,row_number() OVER (PARTITION BY user_id ORDER BY (end_date IS NULL OR end_date>now()) DESC, created_at DESC, id DESC) AS position
 FROM subscriptions WHERE active
)
UPDATE subscriptions SET active=false WHERE id IN (SELECT id FROM ranked WHERE position>1);
CREATE UNIQUE INDEX IF NOT EXISTS one_active ON subscriptions(user_id) WHERE active;
ALTER TABLE skills ADD COLUMN IF NOT EXISTS fingerprint text;
CREATE UNIQUE INDEX IF NOT EXISTS unique_skills ON skills(user_id,fingerprint);
ALTER TABLE education ADD COLUMN IF NOT EXISTS fingerprint text;
CREATE UNIQUE INDEX IF NOT EXISTS unique_education ON education(user_id,fingerprint);
ALTER TABLE projects ADD COLUMN IF NOT EXISTS fingerprint text;
CREATE UNIQUE INDEX IF NOT EXISTS unique_projects ON projects(user_id,fingerprint);
ALTER TABLE experiences ADD COLUMN IF NOT EXISTS fingerprint text;
CREATE UNIQUE INDEX IF NOT EXISTS unique_experiences ON experiences(user_id,fingerprint);
CREATE TABLE IF NOT EXISTS checkouts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 product text NOT NULL, amount integer NOT NULL, currency text NOT NULL DEFAULT 'INR',
 credits integer NOT NULL, status text NOT NULL DEFAULT 'pending',
 previous_id uuid, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS pending_order ON checkouts(user_id,product) WHERE status='pending';
CREATE TABLE IF NOT EXISTS save_requests (
 user_id uuid NOT NULL REFERENCES users(id), request_id uuid NOT NULL, digest text NOT NULL,
 PRIMARY KEY(user_id,request_id)
);
CREATE TABLE IF NOT EXISTS uploaded_files (url text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), kind text NOT NULL);
COMMIT;
