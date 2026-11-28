/*
  # Project website scrape cache

  1. New Tables
    - `project_scrapes`
      - `mint` (text, primary key) - token mint address
      - `url` (text) - website that was scraped
      - `title` (text) - page title
      - `summary` (text) - cleaned excerpt of the page content
      - `og_image` (text) - social preview image URL
      - `scraped_at` (timestamptz) - when the scrape ran
  2. Security
    - RLS enabled with NO client policies: only the edge function
      (service role) reads and writes this table. Browsers never touch it directly.
*/

CREATE TABLE IF NOT EXISTS project_scrapes (
  mint text PRIMARY KEY,
  url text NOT NULL DEFAULT '',
  title text,
  summary text,
  og_image text,
  scraped_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_tables
    WHERE schemaname = 'public' AND tablename = 'project_scrapes' AND rowsecurity = true
  ) THEN
    ALTER TABLE project_scrapes ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;