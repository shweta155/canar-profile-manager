BEGIN;
ALTER TABLE education
  ADD COLUMN IF NOT EXISTS cgpa varchar(10),
  ADD COLUMN IF NOT EXISTS cgpa_scale varchar(10),
  ADD COLUMN IF NOT EXISTS percentage varchar(10);
ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS role varchar(100),
  ADD COLUMN IF NOT EXISTS technologies text,
  ADD COLUMN IF NOT EXISTS github_url text,
  ADD COLUMN IF NOT EXISTS start_date varchar(20),
  ADD COLUMN IF NOT EXISTS end_date varchar(20);
ALTER TABLE experiences
  ADD COLUMN IF NOT EXISTS employment_type varchar(50),
  ADD COLUMN IF NOT EXISTS location varchar(150),
  ADD COLUMN IF NOT EXISTS start_date varchar(20),
  ADD COLUMN IF NOT EXISTS end_date varchar(20),
  ADD COLUMN IF NOT EXISTS currently_working boolean DEFAULT false;
COMMIT;
